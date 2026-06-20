package com.olla.resume.model;

import java.util.List;

public class SkillMatchResult {
	private Long resumeId;
	private String candidateName;
	private double matchScore; // 0–100
	private List<String> matchedSkills;
	private List<String> missingSkills;
	private String recommendation; // AI narrative
	private String fitLevel; // "Strong Fit" / "Partial Fit" / "Low Fit"

	public SkillMatchResult(Long resumeId, String candidateName, double matchScore, List<String> matchedSkills,
			List<String> missingSkills, String recommendation, String fitLevel) {
		this.resumeId = resumeId;
		this.candidateName = candidateName;
		this.matchScore = matchScore;
		this.matchedSkills = matchedSkills;
		this.missingSkills = missingSkills;
		this.recommendation = recommendation;
		this.fitLevel = fitLevel;
	}

	public Long getResumeId() {
		return resumeId;
	}

	public String getCandidateName() {
		return candidateName;
	}

	public double getMatchScore() {
		return matchScore;
	}

	public List<String> getMatchedSkills() {
		return matchedSkills;
	}

	public List<String> getMissingSkills() {
		return missingSkills;
	}

	public String getRecommendation() {
		return recommendation;
	}

	public String getFitLevel() {
		return fitLevel;
	}
}
