package com.olla.resume.model;

import java.util.List;

public class CareerSuggestions {
	private Long resumeId;
	private String candidateName;
	private List<String> suggestedSkills;
	private List<String> suggestedRoles;
	private String careerPath; // AI narrative
	private List<String> certifications;

	public CareerSuggestions(Long resumeId, String candidateName, List<String> suggestedSkills,
			List<String> suggestedRoles, String careerPath, List<String> certifications) {
		this.resumeId = resumeId;
		this.candidateName = candidateName;
		this.suggestedSkills = suggestedSkills;
		this.suggestedRoles = suggestedRoles;
		this.careerPath = careerPath;
		this.certifications = certifications;
	}

	public Long getResumeId() {
		return resumeId;
	}

	public String getCandidateName() {
		return candidateName;
	}

	public List<String> getSuggestedSkills() {
		return suggestedSkills;
	}

	public List<String> getSuggestedRoles() {
		return suggestedRoles;
	}

	public String getCareerPath() {
		return careerPath;
	}

	public List<String> getCertifications() {
		return certifications;
	}
}
