package com.olla.chatbot.model;

public record UploadResponse(
		String fileId, 
		String fileName, 
		String extractedText) 
{}
