package com.olla.resume.service;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.olla.resume.model.ResumeData;
import com.olla.resume.repository.ResumeRepository;

@Service
public class CandidateSearchService {

	private final ResumeRepository resumeRepository;

	public CandidateSearchService(ResumeRepository resumeRepository) {
		this.resumeRepository = resumeRepository;
	}

	// Find candidates who have at least `minimumMatches` of the requested skills
	public List<ResumeData> searchBySkills(List<String> skills, int minimumMatches) {
		Map<Long, Long> matchCount = new HashMap<>();

		for (String skill : skills) {
			resumeRepository.findBySkillContaining(skill.trim())
					.forEach(r -> matchCount.merge(r.getId(), 1L, Long::sum));
		}

		Set<Long> qualifyingIds = matchCount.entrySet().stream().filter(e -> e.getValue() >= minimumMatches)
				.map(Map.Entry::getKey).collect(Collectors.toSet());

		return resumeRepository.findAll().stream().filter(r -> qualifyingIds.contains(r.getId()))
				.sorted(Comparator.comparingLong(r -> -matchCount.getOrDefault(r.getId(), 0L))).toList();
	}

	// Filter by experience keyword and optional role keyword
	public List<ResumeData> searchByExperienceAndRole(String minExperience, String role) {
		List<ResumeData> all = role != null && !role.isBlank() ? resumeRepository.findByRoleKeyword(role)
				: resumeRepository.findAllByOrderByCreatedAtDesc();

		// Filter by totalExperience containing numeric value >= minExperience years
		int minYears = extractYears(minExperience);
		if (minYears <= 0)
			return all;

		return all.stream().filter(r -> extractYears(r.getTotalExperience()) >= minYears).toList();
	}

	private int extractYears(String experience) {
		if (experience == null || experience.isBlank())
			return 0;
		try {
			// handles "5 years", "5+", "5.5 years" etc.
			String digits = experience.replaceAll("[^0-9.]", "").trim();
			if (digits.isEmpty())
				return 0;
			return (int) Double.parseDouble(digits);
		} catch (NumberFormatException e) {
			return 0;
		}
	}
}
