package com.olla.resume.config;

import java.time.Duration;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.memory.MessageWindowChatMemory;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.ollama.api.OllamaApi;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class OllamaConfig {

	@Value("${spring.ai.ollama.base-url}")
	private String baseUrl;

	// ── Shared OllamaApi with generous timeouts ────────────────────────────
	// Chat: up to 10 min for slow models on CPU
	private OllamaApi chatApi() {
		SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
		factory.setConnectTimeout(Duration.ofSeconds(30));
		factory.setReadTimeout(Duration.ofMinutes(10));
		return OllamaApi.builder().baseUrl(baseUrl).restClientBuilder(RestClient.builder().requestFactory(factory))
				.build();
	}

	// ── Chat model — general purpose ──────────────────────────────────────
	@Bean
	@Qualifier("chatModel")
	public OllamaChatModel chatModel() {
		return OllamaChatModel.builder().ollamaApi(chatApi())
				.defaultOptions(OllamaOptions.builder().model("llama3.2:latest").temperature(0.7).numCtx(8192).build())
				.build();
	}

	// ── Vision model ──────────────────────────────────────────────────────
	@Bean
	@Qualifier("visionModel")
	public OllamaChatModel visionModel() {
		return OllamaChatModel.builder().ollamaApi(chatApi())
				.defaultOptions(OllamaOptions.builder().model("gemma4:e4b").temperature(0.5).numCtx(4096).build())
				.build();
	}

	// ── General chat client — used by ChatService ─────────────────────────
	@Bean
	@Qualifier("chatClient")
	public ChatClient chatClient(@Qualifier("chatModel") OllamaChatModel chatModel, ChatMemory chatMemory) {
		return ChatClient.builder(chatModel)
				.defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build(), new SimpleLoggerAdvisor())
				.build();
	}

	// ── Vision chat client ─────────────────────────────────────────────────
	@Bean
	@Qualifier("visionClient")
	public ChatClient visionClient(@Qualifier("visionModel") OllamaChatModel visionModel) {
		return ChatClient.builder(visionModel).build();
	}

	// ── Chat memory — 20-message sliding window ────────────────────────────
	@Bean
	public ChatMemory chatMemory() {
		return MessageWindowChatMemory.builder().maxMessages(20).build();
	}

}
