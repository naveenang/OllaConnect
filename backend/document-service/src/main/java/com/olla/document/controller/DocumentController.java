package com.olla.document.controller;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.olla.document.model.ChatRequest;
import com.olla.document.model.RagDocument;
import com.olla.document.model.UploadResponse;
import com.olla.document.model.StreamEvent;
import com.olla.document.service.ChatService;
import com.olla.document.service.ConversationStore;
import com.olla.document.service.FileExtractorService;
import com.olla.document.service.FileStoreService;
import com.olla.document.service.DocumentEmbeddingService;
import com.olla.document.service.DocumentParserService;
import com.olla.document.service.DocumentStore;

import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/api/document")
public class DocumentController {

	private final FileExtractorService fileExtractorService;
	private final FileStoreService fileStoreService;
	private final DocumentParserService documentParser;
	private final DocumentStore documentStore;
	private final ConversationStore conversationStore;
	private final ChatService chatService;
	private final DocumentEmbeddingService documentEmbeddingService;

	public DocumentController(FileExtractorService fileExtractorService, FileStoreService fileStoreService,
			DocumentParserService documentParser, DocumentStore documentStore, ConversationStore conversationStore,
			ChatService chatService, DocumentEmbeddingService documentEmbeddingService) {
		this.fileExtractorService = fileExtractorService;
		this.fileStoreService = fileStoreService;
		this.documentParser = documentParser;
		this.documentStore = documentStore;
		this.conversationStore = conversationStore;
		this.chatService = chatService;
		this.documentEmbeddingService = documentEmbeddingService;
	}

	// ── Upload + parse a policy document ──────────────────────────────────
	// POST /api/document/upload
	// Body: multipart — file + conversationId
	@PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public ResponseEntity<UploadResponse> upload(@RequestParam("file") MultipartFile file,
			@RequestParam("conversationId") String conversationId) throws IOException {

		String fileId = UUID.randomUUID().toString();
		String extracted = fileExtractorService.extract(file);

		fileStoreService.put(fileId, extracted);

		RagDocument doc = documentParser.parse(fileId, file.getOriginalFilename(), extracted);

		// Replace existing doc vectors if re-uploading to same conversation
		RagDocument existing = documentStore.get(conversationId);
		if (existing != null) {
			CompletableFuture.runAsync(() -> documentEmbeddingService.deleteDocument(existing.id()));
		}

		documentStore.put(conversationId, doc);

		String title = doc.title().length() > 40 ? doc.title().substring(0, 40) + "…" : doc.title();
		conversationStore.register(conversationId, title);
        
		// Embed async — client gets response immediately, embedding runs in background
		CompletableFuture.runAsync(() -> documentEmbeddingService.embedDocument(doc));

		return ResponseEntity.ok(new UploadResponse(fileId, file.getOriginalFilename(), extracted, doc));
	}

	// ── Document-aware SSE chat stream ───────────────────────────────────────
	// GET /api/document/stream?message=&conversationId=&model=
	@GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
	public Flux<ServerSentEvent<StreamEvent>> stream(@RequestParam String message, @RequestParam String conversationId,
			@RequestParam(required = false) String model) {

		ChatRequest request = new ChatRequest();
		request.setMessage(message);
		request.setConversationId(conversationId);
		request.setModel(model);

		return chatService.chatStreamWithDocument(request)
				.map(token -> ServerSentEvent.<StreamEvent>builder().event("TOKEN")
						.data(new StreamEvent("TOKEN", token, System.currentTimeMillis())).build())
				.concatWith(Flux.just(ServerSentEvent.<StreamEvent>builder().event("COMPLETE")
						.data(new StreamEvent("COMPLETE", "", System.currentTimeMillis())).build()));
	}

	// ── Get currently loaded document for a conversation ──────────────────
	// GET /api/document/history/{conversationId}
	@GetMapping("/history/{conversationId}")
	public ResponseEntity<RagDocument> getDocument(@PathVariable String conversationId) {

		RagDocument doc = documentStore.get(conversationId);
		if (doc == null)
			return ResponseEntity.notFound().build();
		return ResponseEntity.ok(doc);
	}

	// ── Clear document for a conversation ───────────────────────────────────
	// DELETE /api/document/history/{conversationId}
	@DeleteMapping("/history/{conversationId}")
	public ResponseEntity<Void> clearDocument(@PathVariable String conversationId) {
		RagDocument doc = documentStore.get(conversationId);
		if (doc != null) {
			CompletableFuture.runAsync(() -> documentEmbeddingService.deleteDocument(doc.id()));
		}
		documentStore.remove(conversationId);
		return ResponseEntity.noContent().build();
	}
}
