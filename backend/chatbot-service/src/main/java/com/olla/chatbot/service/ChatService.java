package com.olla.chatbot.service;


import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.content.Media;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeTypeUtils;

import com.olla.chatbot.model.ChatRequest;

import reactor.core.publisher.Flux;

@Service
public class ChatService {

	private final ChatClient chatClient;
	private final FileStoreService fileStoreService;
	
	private static final Pattern FILE_TAG = Pattern
			.compile("\\[Attached files:.*?file IDs:\\s*([\\w\\-,\\s]+?)(?:\\s*—.*?)?\\]", Pattern.DOTALL);

	private static final Pattern IMAGE_FLAG = Pattern.compile("contains-images:\\s*true");

	public ChatService(@Qualifier("chatClient") ChatClient chatClient, FileStoreService fileStoreService) {
		this.chatClient = chatClient;
		this.fileStoreService = fileStoreService;
	}

	// ── Blocking chat ──────────────────────────────────────────────────────
	public String chat(ChatRequest request) {
		String cleanMessage = stripFileTag(request.getMessage());
		String context = buildTextContext(request.getMessage());
		String finalMessage = context.isEmpty() ? cleanMessage : cleanMessage + "\n\n" + context;

		return chatClient.prompt()
				.user(finalMessage)
				.options(buildOptions(request.getModel()))
				.advisors(a -> a.param("chat_memory_conversation_id", request.getConversationId()))
				.call()
				.content();
	}

	// ── Streaming chat ─────────────────────────────────────────────────────
	public Flux<String> chatStream(ChatRequest request) {
		boolean hasImages = IMAGE_FLAG.matcher(request.getMessage()).find();
		String cleanMessage = stripFileTag(request.getMessage());
		String context = buildTextContext(request.getMessage());

		if (hasImages) {
			List<Media> mediaList = buildImageMedia(request.getMessage());
			String textPart = context.isEmpty() ? cleanMessage : cleanMessage + "\n\n" + context;

			UserMessage userMessage = UserMessage.builder().text(textPart).media(mediaList).build();

			return chatClient.prompt()
					.messages(userMessage)
					.options(buildOptions(request.getModel()))
					.advisors(a -> a.param("chat_memory_conversation_id", request.getConversationId()))
					.stream()
					.content();
		}

		String finalMessage = context.isEmpty() ? cleanMessage : cleanMessage + "\n\n" + context;

		return chatClient.prompt()
				.user(finalMessage)
				.options(buildOptions(request.getModel()))
				.advisors(a -> a.param("chat_memory_conversation_id", request.getConversationId()))
				.stream()
				.content();
	}

	private String stripFileTag(String message) {
		return message.replaceAll("\\[Attached files:.*?\\]", "").trim();
	}

	// ── Build text context from non-image file IDs ─────────────────────────
	private String buildTextContext(String message) {
		Matcher m = FILE_TAG.matcher(message);
		if (!m.find())
			return "";

		StringBuilder context = new StringBuilder();
		for (String id : m.group(1).split(",\\s*")) {
			String content = fileStoreService.get(id.trim());
			if (content != null && !content.startsWith("data:image/")) {
				context.append("\n\n--- File Content (").append(id.trim()).append(") ---\n").append(content);
			}
		}
		return context.toString().trim();
	}

	// ── Build Media list from image file IDs ──────────────────────────────
	private List<Media> buildImageMedia(String message) {
		Matcher m = FILE_TAG.matcher(message);
		List<Media> mediaList = new ArrayList<>();
		if (!m.find())
			return mediaList;

		for (String id : m.group(1).split(",\\s*")) {
			String content = fileStoreService.get(id.trim());
			if (content != null && content.startsWith("data:image/")) {
				try {
					// parse data URI: data:<mime>;base64,<data>
					String meta = content.substring(5, content.indexOf(';'));
					String b64Data = content.substring(content.indexOf(',') + 1);
					byte[] bytes = Base64.getDecoder().decode(b64Data);
					mediaList.add(new Media(MimeTypeUtils.parseMimeType(meta),
							new org.springframework.core.io.ByteArrayResource(bytes)));
				} catch (Exception ignored) {
				}
			}
		}
		return mediaList;
	}

	// ── Ollama model options ───────────────────────────────────────────────
	private OllamaOptions buildOptions(String model) {
		return OllamaOptions.builder()
				.model(model != null ? model : "llama3.2:latest")
				.temperature(0.7)
				.numCtx(8192)
				.build();
	}
	
}
