package com.olla.resume.service;

import java.util.List;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.content.Media;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.multipart.MultipartFile;

@Service
public class VisionService {

	private final ChatClient visionClient;
	private final FileExtractorService fileExtractorService;

	public VisionService(@Qualifier("visionClient") ChatClient visionClient,
			FileExtractorService fileExtractorService) {
		this.visionClient = visionClient;
		this.fileExtractorService = fileExtractorService;
	}

	public String analyzeResume(MultipartFile file) throws Exception {
		String contentType = file.getContentType();

		// For image-based resumes — use vision model
		if (contentType != null && contentType.startsWith("image/")) {
			byte[] bytes = file.getBytes();
			Media media = new Media(MimeTypeUtils.parseMimeType(contentType),
					new org.springframework.core.io.ByteArrayResource(bytes));
			UserMessage message = UserMessage.builder().text("""
					This is a resume image. Provide a concise professional summary including:
					- Candidate name and contact details
					- Key skills (top 5)
					- Years of experience
					- Most recent role
					- Education highlights
					Keep the summary under 200 words.
					""").media(List.of(media)).build();

			return visionClient.prompt().messages(message)
					.options(OllamaOptions.builder().temperature(0.3).numCtx(4096).build()).call().content();
		}

		// For PDF/DOCX/TXT — extract text then summarise with chat model
		String extractedText = fileExtractorService.extract(file);
		String truncated = extractedText.length() > 3000 ? extractedText.substring(0, 3000) : extractedText;

		return visionClient.prompt()
				.user("Summarize this resume in under 200 words, highlighting: name, "
						+ "top skills, years of experience, recent role, education.\n\n" + truncated)
				.options(OllamaOptions.builder().temperature(0.3).numCtx(8192).build()).call().content();
	}
}
