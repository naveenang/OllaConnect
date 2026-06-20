package com.olla.document.model;

import java.time.Instant;
import java.util.List;

public record RagDocument(
        String id,
        String title,
        String category,
        String version,
        Instant createdAt,
        int totalSections,
        List<RagSection> sections
) {}
