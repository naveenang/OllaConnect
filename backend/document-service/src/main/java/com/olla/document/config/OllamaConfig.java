package com.olla.document.config;

import java.time.Duration;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.memory.MessageWindowChatMemory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.ollama.OllamaEmbeddingModel;
import org.springframework.ai.ollama.api.OllamaApi;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.pgvector.PgVectorStore;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestClient;

@Configuration
public class OllamaConfig {

    @Value("${spring.ai.ollama.base-url}")
    private String baseUrl;

    // ── Shared OllamaApi with generous timeouts ────────────────────────────
    private OllamaApi chatApi() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(30));
        factory.setReadTimeout(Duration.ofMinutes(10)); // Chat: up to 10 min for slow models on CPU
        return OllamaApi.builder()
                .baseUrl(baseUrl)
                .restClientBuilder(RestClient.builder().requestFactory(factory))
                .build();
    }

    // Embedding: up to 5 min — large docs with many chunks take time
    private OllamaApi embeddingApi() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(30));
        factory.setReadTimeout(Duration.ofMinutes(5));
        return OllamaApi.builder()
                .baseUrl(baseUrl)
                .restClientBuilder(RestClient.builder().requestFactory(factory))
                .build();
    }

    // ── Chat model — general purpose ──────────────────────────────────────
    @Bean
    @Qualifier("chatModel")
    public OllamaChatModel chatModel() {
        return OllamaChatModel.builder()
                .ollamaApi(chatApi())
                .defaultOptions(OllamaOptions.builder()
                        .model("llama3.2:latest")
                        .temperature(0.7)
                        .numCtx(8192)   // increased from 512 — needed for RAG prompts
                        .build())
                .build();
    }

    // ── Embedding model — nomic-embed-text:v1.5 ───────────────────────────
    @Bean
    @Primary
    @Qualifier("embeddingModel")
    public OllamaEmbeddingModel embeddingModel() {
        return OllamaEmbeddingModel.builder()
                .ollamaApi(embeddingApi())  // separate api instance with own timeout
                .defaultOptions(OllamaOptions.builder()
                        .model("nomic-embed-text:v1.5")  // was: nomic-embed-text (missing :v1.5)
                        .numCtx(8192)
                        .build())
                .build();
    }

    // ── Document chat client — higher numCtx for RAG system prompts ─────────
    // Uses same chatModel but overrides options per-request in ChatService
    @Bean
    @Qualifier("documentChatClient")
    public ChatClient policyChatClient(
            @Qualifier("chatModel") OllamaChatModel chatModel,
            ChatMemory chatMemory) {
        return ChatClient.builder(chatModel)
                .defaultAdvisors(
                        MessageChatMemoryAdvisor.builder(chatMemory).build(),
                        new SimpleLoggerAdvisor()
                )
                .build();
    }
    
    // ── Chat memory — 20-message sliding window ────────────────────────────
    @Bean
    public ChatMemory chatMemory() {
        return MessageWindowChatMemory.builder()
                .maxMessages(20)
                .build();
    }

    // ── PGVector store ─────────────────────────────────────────────────────
    @Bean(name = "ollamaVectorStore")
    public VectorStore vectorStore(
            JdbcTemplate jdbcTemplate,
            @Qualifier("embeddingModel") EmbeddingModel embeddingModel) {
        return PgVectorStore.builder(jdbcTemplate, embeddingModel)
                .indexType(PgVectorStore.PgIndexType.HNSW)
                .distanceType(PgVectorStore.PgDistanceType.COSINE_DISTANCE)
                .dimensions(768)          // nomic-embed-text:v1.5 = 768 dims
                .initializeSchema(true)
                .build();
    }
}
