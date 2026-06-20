package com.olla.resume.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.olla.resume.model.ResumeData;

@Repository
public interface ResumeRepository extends JpaRepository<ResumeData, Long> {

	// Search by skill — checks comma-separated skills column
	@Query("SELECT r FROM ResumeData r WHERE " + "LOWER(r.skills) LIKE LOWER(CONCAT('%', :skill, '%'))")
	List<ResumeData> findBySkillContaining(@Param("skill") String skill);

	// Search by role keyword in experienceJson
	@Query("SELECT r FROM ResumeData r WHERE " + "LOWER(r.experienceJson) LIKE LOWER(CONCAT('%', :role, '%'))")
	List<ResumeData> findByRoleKeyword(@Param("role") String role);

	// All resumes ordered by latest
	List<ResumeData> findAllByOrderByCreatedAtDesc();
}
