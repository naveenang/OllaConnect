package com.olla.resume.model;

public record StreamEvent(
		String type,
		String content,
		Long timestamp
) {}
