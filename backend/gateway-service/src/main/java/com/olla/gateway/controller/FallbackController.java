package com.olla.gateway.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/fallback")
public class FallbackController {

	@GetMapping("/chatbot")
	public String chatbotFallback() {
		return "Chatbot Service is temporarily unavailable. Please try again later.";
	}

	@GetMapping("/document")
	public String documentFallback() {
		return "Document Service is temporarily unavailable. Please try again later.";
	}

	@GetMapping("/resume")
	public String resumeFallback() {
		return "Resume Service is temporarily unavailable. Please try again later.";
	}

	@GetMapping("/auth")
	public String authFallback() {
		return "Authentication Service is temporarily unavailable. Please try again later.";
	}
}
