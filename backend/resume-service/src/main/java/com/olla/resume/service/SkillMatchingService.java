package com.olla.resume.service;

import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.api.OllamaOptions;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.olla.resume.model.CareerSuggestions;
import com.olla.resume.model.ResumeData;
import com.olla.resume.model.SkillMatchResult;
import com.olla.resume.repository.ResumeRepository;
import com.olla.resume.util.JsonRepairUtil;

@Service
public class SkillMatchingService {

	private static final Logger log = LoggerFactory.getLogger(SkillMatchingService.class);

	private final ChatClient chatClient;
	private final ResumeRepository resumeRepository;
	private final ObjectMapper objectMapper = new ObjectMapper();

	private static final String MATCH_PROMPT = """
			You are an expert technical recruiter. Compare the candidate profile with the job description.
			Return ONLY a valid JSON object — no markdown, no extra text.

			JSON Schema:
			{
			  "matchScore": number (0-100),
			  "fitLevel": "Strong Fit" | "Partial Fit" | "Low Fit",
			  "matchedSkills": ["string"],
			  "missingSkills": ["string"],
			  "recommendation": "string (2-3 sentences)"
			}

			Candidate Name: %s
			Candidate Skills: %s
			Experience: %s
			Summary: %s

			Job Description:
			%s
			""";

	private static final String SUGGEST_PROMPT = """
			You are a career coach. Based on the candidate profile below, suggest career improvements.
			Return ONLY a valid JSON object — no markdown, no extra text.

			JSON Schema:
			{
			  "suggestedSkills": ["string"],
			  "suggestedRoles": ["string"],
			  "careerPath": "string (2-3 sentences)",
			  "certifications": ["string"]
			}

			Candidate Name: %s
			Current Skills: %s
			Experience: %s
			Summary: %s
			""";

	public SkillMatchingService(@Qualifier("chatClient") ChatClient chatClient, ResumeRepository resumeRepository) {
		this.chatClient = chatClient;
		this.resumeRepository = resumeRepository;
	}

	public SkillMatchResult matchJobRequirements(Long resumeId, String jobDescription) {
		ResumeData resume = resumeRepository.findById(resumeId)
				.orElseThrow(() -> new RuntimeException("Resume not found: " + resumeId));

		String prompt = MATCH_PROMPT.formatted(resume.getName(), resume.getSkills(), resume.getTotalExperience(),
				resume.getSummary(), jobDescription);

		try {
			String response = chatClient.prompt().user(prompt)
					.options(OllamaOptions.builder().temperature(0.2).numCtx(8192).build()).call().content();

			String json = JsonRepairUtil.repair(response);
			JsonNode root = objectMapper.readTree(json);

			return new SkillMatchResult(resumeId, resume.getName(), root.path("matchScore").asDouble(0),
					toList(root, "matchedSkills"), toList(root, "missingSkills"),
					root.path("recommendation").asText(""), root.path("fitLevel").asText("Partial Fit"));
		} catch (Exception e) {
			log.error("Skill matching failed for resume {}: {}", resumeId, e.getMessage());
			return new SkillMatchResult(resumeId, resume.getName(), 0, List.of(), List.of(), "Unable to process match.",
					"Low Fit");
		}
	}

	public CareerSuggestions suggestSkillImprovements(Long resumeId) {
		ResumeData resume = resumeRepository.findById(resumeId)
				.orElseThrow(() -> new RuntimeException("Resume not found: " + resumeId));

		String prompt = SUGGEST_PROMPT.formatted(resume.getName(), resume.getSkills(), resume.getTotalExperience(),
				resume.getSummary());

		try {
			String response = chatClient.prompt().user(prompt)
					.options(OllamaOptions.builder().temperature(0.5).numCtx(8192).build()).call().content();

			String json = JsonRepairUtil.repair(response);
			JsonNode root = objectMapper.readTree(json);

			return new CareerSuggestions(resumeId, resume.getName(), toList(root, "suggestedSkills"),
					toList(root, "suggestedRoles"), root.path("careerPath").asText(""), toList(root, "certifications"));
		} catch (Exception e) {
			log.error("Career suggestion failed for resume {}: {}", resumeId, e.getMessage());
			return new CareerSuggestions(resumeId, resume.getName(), List.of(), List.of(),
					"Unable to generate suggestions.", List.of());
		}
	}

	private List<String> toList(JsonNode root, String field) {
		List<String> result = new ArrayList<>();
		if (root.has(field) && root.get(field).isArray())
			root.get(field).forEach(n -> result.add(n.asText()));
		return result;
	}

}
