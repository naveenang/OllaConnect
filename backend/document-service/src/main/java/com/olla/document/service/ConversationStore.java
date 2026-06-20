package com.olla.document.service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.stereotype.Component;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

@Component
public class ConversationStore {

	private final Cache<String, ConversationMeta> cache = Caffeine.newBuilder()
			.expireAfterAccess(24, TimeUnit.HOURS)
			.maximumSize(1000).build();

	public void register(String id, String title) {
		cache.get(id, k -> new ConversationMeta(k, title, Instant.now()));
	}

	public void remove(String id) {
		cache.invalidate(id);
	}

	public List<ConversationMeta> getAll() {
		return cache.asMap().values().stream()
				.sorted(Comparator.comparing(ConversationMeta::createdAt).reversed())
				.toList();
	}

	public record ConversationMeta(String id, String title, Instant createdAt) {
	}

}
