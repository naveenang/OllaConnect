package com.olla.document.model;

public record UploadResponse(
        String fileId,
        String fileName,
        String extractedText,
        RagDocument document
) {}
