package com.olla.document.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;

@Service
public class FileStoreService {

    private final Cache<String, String> cache = Caffeine.newBuilder()
            .expireAfterWrite(1, TimeUnit.HOURS)
            .maximumSize(500)
            .build();

    public void put(String fileId, String content) {
        cache.put(fileId, content);
    }

    public String get(String fileId) {
        return cache.getIfPresent(fileId);
    }
}

