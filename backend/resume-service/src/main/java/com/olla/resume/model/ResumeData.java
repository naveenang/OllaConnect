package com.olla.resume.model;

import java.time.LocalDateTime;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

@Entity
@Table(name = "resume_data")
public class ResumeData {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String fileName;
	private String name;
	private String email;
	private String phone;
	private String location;
	private String totalExperience;

	@Column(columnDefinition = "TEXT")
	private String summary;

	@Column(columnDefinition = "TEXT")
	private String rawText;

	// Stored as comma-separated — simple, no extra table
	@Column(columnDefinition = "TEXT")
	private String skills;

	// JSON string of experience/education — parsed by service layer
	@Column(columnDefinition = "TEXT")
	private String experienceJson;

	@Column(columnDefinition = "TEXT")
	private String educationJson;

	@Column(updatable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	// Getters & Setters
	public Long getId() {
		return id;
	}

	public String getFileName() {
		return fileName;
	}

	public void setFileName(String fileName) {
		this.fileName = fileName;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getEmail() {
		return email;
	}

	public void setEmail(String email) {
		this.email = email;
	}

	public String getPhone() {
		return phone;
	}

	public void setPhone(String phone) {
		this.phone = phone;
	}

	public String getLocation() {
		return location;
	}

	public void setLocation(String location) {
		this.location = location;
	}

	public String getTotalExperience() {
		return totalExperience;
	}

	public void setTotalExperience(String totalExperience) {
		this.totalExperience = totalExperience;
	}

	public String getSummary() {
		return summary;
	}

	public void setSummary(String summary) {
		this.summary = summary;
	}

	public String getRawText() {
		return rawText;
	}

	public void setRawText(String rawText) {
		this.rawText = rawText;
	}

	public String getSkills() {
		return skills;
	}

	public void setSkills(String skills) {
		this.skills = skills;
	}

	public String getExperienceJson() {
		return experienceJson;
	}

	public void setExperienceJson(String experienceJson) {
		this.experienceJson = experienceJson;
	}

	public String getEducationJson() {
		return educationJson;
	}

	public void setEducationJson(String educationJson) {
		this.educationJson = educationJson;
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}

	// Helper — returns skills as List for API responses
	@Transient
	public List<String> getSkillList() {
		if (skills == null || skills.isBlank())
			return List.of();
		return List.of(skills.split(",")).stream().map(String::trim).toList();
	}
}
