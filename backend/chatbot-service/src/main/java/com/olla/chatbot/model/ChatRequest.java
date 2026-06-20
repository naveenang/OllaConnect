package com.olla.chatbot.model;

import lombok.Data;

@Data
public class ChatRequest {
	
    private String message;
    private String conversationId;
    private String model; 
    
}
