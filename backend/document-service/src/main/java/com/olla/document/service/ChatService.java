package com.olla.document.service;


import java.util.List;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import com.olla.document.model.ChatRequest;
import com.olla.document.model.RagDocument;

import reactor.core.publisher.Flux;

@Service
public class ChatService {

	private final ChatClient documentChatClient;
	private final DocumentStore documentStore;
	private final DocumentParserService documentParser;
	private final DocumentEmbeddingService documentEmbeddingService;

	public ChatService(@Qualifier("documentChatClient") ChatClient documentChatClient,
			DocumentStore documentStore,
            DocumentParserService documentParser,
            DocumentEmbeddingService documentEmbeddingService) {
		this.documentChatClient = documentChatClient;
		this.documentStore      = documentStore;
	    this.documentParser     = documentParser;
	    this.documentEmbeddingService = documentEmbeddingService;
	}

	// ── Options for document RAG — needs more context for system prompt + chunks ─
	private OllamaOptions buildDocumentOptions(String model) {
	    OllamaOptions.Builder builder = OllamaOptions.builder()
	            .temperature(0.3)   // lower temp = more factual, less hallucination
	            .numCtx(16384);     // RAG prompt + 5 chunks + answer headroom
	    if (model != null && !model.isBlank()) builder.model(model);
	    return builder.build();
	}
	
	// ── Document RAG uses documentChatClient with higher context ──────────────────
	public Flux<String> chatStreamWithDocument(ChatRequest request) {
	    RagDocument doc = documentStore.get(request.getConversationId());

	    if (doc == null) {
	        return Flux.just("No document is currently loaded. Please upload a document first.");
	    }

	    List<org.springframework.ai.document.Document> chunks =
	            documentEmbeddingService.retrieveRelevantChunks(request.getMessage(), doc.id());

	    String systemPrompt = documentParser.buildRagPrompt(doc, chunks);

	    return documentChatClient.prompt()
	            .system(systemPrompt)
	            .user(request.getMessage())
	            .options(buildDocumentOptions(request.getModel()))  // higher numCtx
	            .advisors(a -> a.param("chat_memory_conversation_id", request.getConversationId()))
	            .stream()
	            .content();
	}
}
