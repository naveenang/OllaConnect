package com.olla.resume.service;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.olla.resume.model.ResumeData;
import com.olla.resume.repository.ResumeRepository;
import com.olla.resume.util.JsonRepairUtil;

@Service
public class ResumeParserService {

	private static final Logger log = LoggerFactory.getLogger(ResumeParserService.class);

	private final ChatClient chatClient;
	private final FileExtractorService fileExtractorService;
	private final ResumeRepository resumeRepository;
	private final ObjectMapper objectMapper = new ObjectMapper();

	private static final String PARSE_PROMPT = """
			You are an expert resume parser. Extract structured data from the resume text below.
			Return ONLY a valid JSON object — no markdown, no explanation, no extra text.

			JSON Schema:
			{
			  "name": "string",
			  "email": "string",
			  "phone": "string",
			  "location": "string",
			  "summary": "string (2-3 sentences)",
			  "totalExperience": "string e.g. '5 years'",
			  "skills": ["string"],
			  "experience": [
			    {"title":"string","company":"string","duration":"string","description":"string"}
			  ],
			  "education": [
			    {"degree":"string","institution":"string","year":"string"}
			  ]
			}

			Resume Text:
			%s
			""";

	public ResumeParserService(@Qualifier("chatClient") ChatClient chatClient,
			FileExtractorService fileExtractorService, ResumeRepository resumeRepository) {
		this.chatClient = chatClient;
		this.fileExtractorService = fileExtractorService;
		this.resumeRepository = resumeRepository;
	}

	public ResumeData parseResume(MultipartFile file) throws Exception {
		String rawText = fileExtractorService.extract(file);
		String text = rawText.length() > 6000 ? rawText.substring(0, 6000) : rawText;

		String response = chatClient.prompt().user(PARSE_PROMPT.formatted(text))
				.options(OllamaOptions.builder().temperature(0.1).numCtx(8192).build()).call().content();

		String json = JsonRepairUtil.repair(response);

		ResumeData resume = new ResumeData();
		resume.setFileName(file.getOriginalFilename());
		resume.setRawText(rawText);

		try {
			JsonNode root = objectMapper.readTree(json);
			resume.setName(text(root, "name"));
			resume.setEmail(text(root, "email"));
			resume.setPhone(text(root, "phone"));
			resume.setLocation(text(root, "location"));
			resume.setSummary(text(root, "summary"));
			resume.setTotalExperience(text(root, "totalExperience"));

			// Skills — join list → comma-separated for storage
			if (root.has("skills") && root.get("skills").isArray()) {
				StringBuilder sb = new StringBuilder();
				root.get("skills").forEach(s -> {
					if (!sb.isEmpty())
						sb.append(", ");
					sb.append(s.asText());
				});
				resume.setSkills(sb.toString());
			}

			// Keep experience & education as JSON strings
			if (root.has("experience"))
				resume.setExperienceJson(objectMapper.writeValueAsString(root.get("experience")));
			if (root.has("education"))
				resume.setEducationJson(objectMapper.writeValueAsString(root.get("education")));

		} catch (Exception e) {
			log.warn("JSON parse failed, saving with raw text only: {}", e.getMessage());
			resume.setName("Unknown");
			resume.setSummary(rawText.length() > 300 ? rawText.substring(0, 300) : rawText);
		}

		return resumeRepository.save(resume);
	}

	public List<ResumeData> getAllResumes() {
		return resumeRepository.findAllByOrderByCreatedAtDesc();
	}

	public ResumeData getResumeById(Long id) {
		return resumeRepository.findById(id).orElseThrow(() -> new RuntimeException("Resume not found: " + id));
	}

	public void deleteResume(Long id) {
		resumeRepository.deleteById(id);
	}

	private String text(JsonNode root, String field) {
		return root.has(field) && !root.get(field).isNull() ? root.get(field).asText() : null;
	}

}
