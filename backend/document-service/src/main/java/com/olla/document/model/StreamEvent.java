package com.olla.document.model;

public record StreamEvent(
		String type,
		String content,
		Long timestamp
) {}
