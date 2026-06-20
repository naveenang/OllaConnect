package com.olla.document.service;

import java.util.concurrent.TimeUnit;

import org.springframework.stereotype.Component;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.olla.document.model.RagDocument;

@Component
public class DocumentStore {

    private final Cache<String, RagDocument> cache = Caffeine.newBuilder()
            .expireAfterAccess(4, TimeUnit.HOURS)
            .maximumSize(200)
            .build();

    public void put(String conversationId, RagDocument doc) {
        cache.put(conversationId, doc);
    }

    public RagDocument get(String conversationId) {
        return cache.getIfPresent(conversationId);
    }

    public void remove(String conversationId) {
        cache.invalidate(conversationId);
    }
}

