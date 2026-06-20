package com.olla.resume.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.olla.resume.exception.ImageValidationException;
import com.olla.resume.model.CareerSuggestions;
import com.olla.resume.model.JobDescriptionRequest;
import com.olla.resume.model.ResumeData;
import com.olla.resume.model.SkillMatchResult;
import com.olla.resume.service.CandidateSearchService;
import com.olla.resume.service.ContentModerationService;
import com.olla.resume.service.ImageValidationService;
import com.olla.resume.service.ResumeParserService;
import com.olla.resume.service.SkillMatchingService;
import com.olla.resume.service.VisionService;

@RestController
@RequestMapping("/api/resume")
public class ResumeController {

	private static final Logger log = LoggerFactory.getLogger(ResumeController.class);

	private final VisionService visionService;
	private final ResumeParserService resumeParserService;
	private final SkillMatchingService skillMatchingService;
	private final CandidateSearchService candidateSearchService;
	private final ImageValidationService imageValidationService;
	private final ContentModerationService contentModerationService;

	public ResumeController(VisionService visionService, ResumeParserService resumeParserService,
			SkillMatchingService skillMatchingService, CandidateSearchService candidateSearchService,
			ImageValidationService imageValidationService, ContentModerationService contentModerationService) {
		this.visionService = visionService;
		this.resumeParserService = resumeParserService;
		this.skillMatchingService = skillMatchingService;
		this.candidateSearchService = candidateSearchService;
		this.imageValidationService = imageValidationService;
		this.contentModerationService = contentModerationService;
	}

	@PostMapping("/analyze")
	public ResponseEntity<?> analyzeResume(@RequestParam("file") MultipartFile file) {
		try {
			log.info("Analyzing resume: {}", file.getOriginalFilename());
			imageValidationService.validateImage(file);

			ContentModerationService.ModerationResult mod = contentModerationService.moderateImage(file);
			if (!mod.isSafe())
				return moderationError(file.getOriginalFilename(), mod);

			String summary = visionService.analyzeResume(file);
			Map<String, Object> response = new HashMap<>();
			response.put("fileName", file.getOriginalFilename());
			response.put("summary", summary);
			response.put("message", "Resume analyzed successfully");
			return ResponseEntity.ok(response);

		} catch (ImageValidationException e) {
			return validationError(e.getMessage());
		} catch (Exception e) {
			log.error("Error analyzing resume", e);
			return processingError("Failed to analyze resume: " + e.getMessage());
		}
	}

	@PostMapping("/parse")
	public ResponseEntity<?> parseResume(@RequestParam("file") MultipartFile file) {
		try {
			log.info("Parsing resume: {}", file.getOriginalFilename());
			imageValidationService.validateImage(file);

			ContentModerationService.ModerationResult mod = contentModerationService.moderateImage(file);
			if (!mod.isSafe())
				return moderationError(file.getOriginalFilename(), mod);

			ResumeData resumeData = resumeParserService.parseResume(file);
			log.info("Resume parsed and saved with ID: {}", resumeData.getId());
			return ResponseEntity.ok(resumeData);

		} catch (ImageValidationException e) {
			return validationError(e.getMessage());
		} catch (Exception e) {
			log.error("Error parsing resume", e);
			return processingError("Failed to parse resume: " + e.getMessage());
		}
	}

	@PostMapping("/{id}/match-job")
	public ResponseEntity<?> matchJob(@PathVariable Long id, @RequestBody JobDescriptionRequest request) {
		try {
			log.info("Matching resume {} with job", id);
			SkillMatchResult result = skillMatchingService.matchJobRequirements(id, request.getJobDescription());
			return ResponseEntity.ok(result);
		} catch (Exception e) {
			log.error("Error matching job", e);
			return processingError("Failed to match job: " + e.getMessage());
		}
	}

	@GetMapping("/{id}/suggest-skills")
	public ResponseEntity<?> suggestSkills(@PathVariable Long id) {
		try {
			log.info("Getting skill suggestions for resume {}", id);
			CareerSuggestions suggestions = skillMatchingService.suggestSkillImprovements(id);
			return ResponseEntity.ok(suggestions);
		} catch (Exception e) {
			log.error("Error suggesting skills", e);
			return processingError("Failed to suggest skills: " + e.getMessage());
		}
	}

	@GetMapping("/search/skills")
	public ResponseEntity<?> searchBySkills(@RequestParam List<String> skills,
			@RequestParam(defaultValue = "1") int minimumMatches) {
		try {
			log.info("Searching by skills: {}, min matches: {}", skills, minimumMatches);
			List<ResumeData> candidates = candidateSearchService.searchBySkills(skills, minimumMatches);
			return ResponseEntity.ok(candidates);
		} catch (Exception e) {
			log.error("Error searching by skills", e);
			return processingError("Failed to search by skills: " + e.getMessage());
		}
	}

	@GetMapping("/search/experience")
	public ResponseEntity<?> searchByExperience(@RequestParam String minExperience,
			@RequestParam(required = false) String role) {
		try {
			log.info("Searching by experience: {}, role: {}", minExperience, role);
			List<ResumeData> candidates = candidateSearchService.searchByExperienceAndRole(minExperience, role);
			return ResponseEntity.ok(candidates);
		} catch (Exception e) {
			log.error("Error searching by experience", e);
			return processingError("Failed to search by experience: " + e.getMessage());
		}
	}

	@GetMapping
	public ResponseEntity<?> getAllResumes() {
		try {
			log.info("Fetching all resumes");
			return ResponseEntity.ok(resumeParserService.getAllResumes());
		} catch (Exception e) {
			log.error("Error fetching resumes", e);
			return processingError("Failed to fetch resumes: " + e.getMessage());
		}
	}

	@GetMapping("/{id}")
	public ResponseEntity<?> getResumeById(@PathVariable Long id) {
		try {
			log.info("Fetching resume ID: {}", id);
			return ResponseEntity.ok(resumeParserService.getResumeById(id));
		} catch (Exception e) {
			log.error("Error fetching resume", e);
			return processingError("Resume not found with ID: " + id);
		}
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<?> deleteResume(@PathVariable Long id) {
		try {
			log.info("Deleting resume ID: {}", id);
			resumeParserService.deleteResume(id);
			Map<String, String> response = new HashMap<>();
			response.put("message", "Resume deleted successfully");
			response.put("id", String.valueOf(id));
			return ResponseEntity.ok(response);
		} catch (Exception e) {
			log.error("Error deleting resume", e);
			return processingError("Failed to delete resume: " + e.getMessage());
		}
	}

	@GetMapping("/health")
	public ResponseEntity<?> health() {
		Map<String, String> response = new HashMap<>();
		response.put("status", "UP");
		response.put("service", "Resume Parser API");
		return ResponseEntity.ok(response);
	}

	// ── Error helpers ──────────────────────────────────────────────────────
	private ResponseEntity<?> moderationError(String fileName, ContentModerationService.ModerationResult mod) {
		log.warn("Content moderation FAILED for: {} - {}: {}", fileName, mod.getCategory(), mod.getReason());
		Map<String, Object> error = new HashMap<>();
		error.put("error", "Inappropriate content detected");
		error.put("type", "CONTENT_VIOLATION");
		error.put("category", mod.getCategory());
		error.put("message", "This file contains inappropriate content and cannot be processed");
		return ResponseEntity.status(451).body(error);
	}

	private ResponseEntity<?> validationError(String message) {
		Map<String, String> error = new HashMap<>();
		error.put("error", "Invalid file: " + message);
		error.put("type", "VALIDATION_ERROR");
		return ResponseEntity.badRequest().body(error);
	}

	private ResponseEntity<?> processingError(String message) {
		Map<String, String> error = new HashMap<>();
		error.put("error", message);
		error.put("type", "PROCESSING_ERROR");
		return ResponseEntity.badRequest().body(error);
	}
}
