package com.olla.chatbot.model;

public record StreamEvent(
		String type,
		String content,
		Long timestamp
) {}
