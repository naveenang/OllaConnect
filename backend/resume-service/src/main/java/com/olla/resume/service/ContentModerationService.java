package com.olla.resume.service;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.content.Media;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ContentModerationService {

	private static final Logger log = LoggerFactory.getLogger(ContentModerationService.class);

	private final ChatClient visionClient;

	public ContentModerationService(@Qualifier("visionClient") ChatClient visionClient) {
		this.visionClient = visionClient;
	}

	public ModerationResult moderateImage(MultipartFile file) {
		// Only image files need vision moderation — docs are always safe
		String contentType = file.getContentType();
		if (contentType == null || !contentType.startsWith("image/")) {
			return ModerationResult.safe();
		}

		try {
			byte[] bytes = file.getBytes();
			Media media = new Media(MimeTypeUtils.parseMimeType(contentType),
					new org.springframework.core.io.ByteArrayResource(bytes));

			UserMessage message = UserMessage.builder().text("""
					Is this image appropriate for a professional resume context?
					Reply with ONLY: SAFE or UNSAFE:<category>:<reason>
					Categories: NUDITY, VIOLENCE, HATE, SPAM, OTHER
					Example unsafe: UNSAFE:NUDITY:Contains explicit content
					""").media(List.of(media)).build();

			String response = visionClient.prompt().messages(message)
					.options(OllamaOptions.builder().temperature(0.0).numCtx(2048).build()).call().content();

			return parseModeration(response);

		} catch (Exception e) {
			// Vision model unavailable — default to safe to not block workflow
			log.warn("Content moderation skipped (vision model unavailable): {}", e.getMessage());
			return ModerationResult.safe();
		}
	}

	private ModerationResult parseModeration(String response) {
		if (response == null)
			return ModerationResult.safe();
		String upper = response.strip().toUpperCase();
		if (upper.startsWith("SAFE"))
			return ModerationResult.safe();
		if (upper.startsWith("UNSAFE")) {
			String[] parts = response.strip().split(":", 3);
			String category = parts.length > 1 ? parts[1] : "OTHER";
			String reason = parts.length > 2 ? parts[2] : "Inappropriate content";
			return ModerationResult.unsafe(category, reason);
		}
		return ModerationResult.safe(); // unrecognised response → safe
	}

	// ── Result record ──────────────────────────────────────────────────────
	public static class ModerationResult {
		private final boolean safe;
		private final String category;
		private final String reason;

		private ModerationResult(boolean safe, String category, String reason) {
			this.safe = safe;
			this.category = category;
			this.reason = reason;
		}

		public static ModerationResult safe() {
			return new ModerationResult(true, null, null);
		}

		public static ModerationResult unsafe(String category, String reason) {
			return new ModerationResult(false, category, reason);
		}

		public boolean isSafe() {
			return safe;
		}

		public String getCategory() {
			return category;
		}

		public String getReason() {
			return reason;
		}
	}
}
