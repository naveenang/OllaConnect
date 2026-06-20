package com.olla.chatbot.controller;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.olla.chatbot.model.ChatRequest;
import com.olla.chatbot.model.ChatResponse;
import com.olla.chatbot.model.StreamEvent;
import com.olla.chatbot.model.UploadResponse;
import com.olla.chatbot.service.ChatService;
import com.olla.chatbot.service.ConversationStore;
import com.olla.chatbot.service.FileExtractorService;
import com.olla.chatbot.service.FileStoreService;

import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

	private final ChatService chatService;
	private final ChatMemory chatMemory;
	private final ConversationStore conversationStore;
	private final FileExtractorService fileExtractorService;
	private final FileStoreService fileStoreService;

	public ChatController(ChatService chatService, 
			ChatMemory chatMemory, 
			ConversationStore conversationStore,
			FileExtractorService fileExtractorService, 
			FileStoreService fileStoreService) {
		this.chatService = chatService;
		this.chatMemory = chatMemory;
		this.conversationStore = conversationStore;
		this.fileExtractorService = fileExtractorService;
		this.fileStoreService = fileStoreService;
	}

	@PostMapping
	public ResponseEntity<ChatResponse> chat(@RequestBody ChatRequest request) {
		
		return ResponseEntity.ok(new ChatResponse(chatService.chat(request), request.getConversationId()));
	}

	@GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
	public Flux<ServerSentEvent<StreamEvent>> chatStream(@RequestParam String message,
			@RequestParam String conversationId, @RequestParam(required = false) String model) {
		
		ChatRequest request = new ChatRequest();
		request.setMessage(message);
		request.setConversationId(conversationId);
		request.setModel(model);

		conversationStore.register(request.getConversationId(),
				request.getMessage().length() > 40 ? request.getMessage().substring(0, 40) + "…"
						: request.getMessage());

		return chatService.chatStream(request)
				.map(token -> ServerSentEvent.<StreamEvent>builder().event("TOKEN")
						.data(new StreamEvent("TOKEN", token, System.currentTimeMillis())).build())
				.concatWith(Flux.just(ServerSentEvent.<StreamEvent>builder().event("COMPLETE")
						.data(new StreamEvent("COMPLETE", "", System.currentTimeMillis())).build()));
	}

	@GetMapping("/history/{conversationId}")
	public ResponseEntity<List<Map<String, String>>> getHistory(@PathVariable String conversationId) {
		
		List<Map<String, String>> history = chatMemory.get(conversationId).stream().map(msg -> {
			String role = (msg instanceof UserMessage) ? "user" : "assistant";
			String content = (msg instanceof UserMessage um) ? um.getText() : ((AssistantMessage) msg).getText();
			return Map.of("role", role, "content", content);
		}).toList();
		
		return ResponseEntity.ok(history);
	}

	@DeleteMapping("/history/{conversationId}")
	public ResponseEntity<Void> clearHistory(@PathVariable String conversationId) {
		
		chatMemory.clear(conversationId);
		conversationStore.remove(conversationId);
		
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/conversations")
	public ResponseEntity<List<ConversationStore.ConversationMeta>> getConversations() {
		
		return ResponseEntity.ok(conversationStore.getAll());
	}

	@PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public ResponseEntity<UploadResponse> upload(@RequestParam("file") MultipartFile file,
			@RequestParam("conversationId") String conversationId) throws IOException {

		String fileId = UUID.randomUUID().toString();
		String extractedText = fileExtractorService.extract(file);

		fileStoreService.put(fileId, extractedText);

		return ResponseEntity.ok(new UploadResponse(fileId, file.getOriginalFilename(), extractedText));
	}

}
