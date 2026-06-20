package com.olla.document.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.stereotype.Service;

import com.olla.document.model.RagDocument;
import com.olla.document.model.RagSection;

@Service
public class DocumentEmbeddingService {

    private static final Logger log = LoggerFactory.getLogger(DocumentEmbeddingService.class);

    // Chunk size in characters — keep well under model context window
    private static final int CHUNK_SIZE    = 800;
    // Overlap so context is not lost at chunk boundaries
    private static final int CHUNK_OVERLAP = 150;
    // How many similar chunks to retrieve per query
    private static final int TOP_K         = 5;

    private final VectorStore vectorStore;

    public DocumentEmbeddingService(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
    }

    // ── Embed all sections of a document ─────────────────────────────────────
    public void embedDocument(RagDocument doc) {
        log.info("Embedding document '{}' ({} sections)", doc.title(), doc.sections().size());

        List<Document> documents = new ArrayList<>();

        for (RagSection section : doc.sections()) {
            List<String> chunks = chunkText(section.content());

            for (int i = 0; i < chunks.size(); i++) {
                // Prefix chunk with section heading for richer embedding context
            	String content = "search_document: [" + section.ref() + "] "
            	        + section.heading() + "\n\n" + chunks.get(i);
            	 log.info("content storing '{}'", chunks.get(i));

                Document springDoc = new Document(
                        content,
                        Map.of(
                            "documentId",      doc.id(),
                            "sectionId",       section.id(),
                            "sectionRef",      section.ref(),
                            "sectionHeading",  section.heading(),
                            "chunkIndex",      String.valueOf(i)
                        )
                );
                documents.add(springDoc);
            }
        }
        log.info("complete content storing");
        try {
            // 1. Double check the batch size before executing
            log.info("Sending {} documents to Ollama for embedding generation...", documents.size());
            vectorStore.add(documents);
            log.info("Stored {} chunks for document '{}'", documents.size(), doc.title());
        } catch (Exception e) {
            log.error("CRITICAL FAILURE during VectorStore addition: ", e);
        }

    }

    // ── Retrieve top-K relevant chunks for a user query ──────────────────────
    public List<Document> retrieveRelevantChunks(String query, String documentId) {
        // Prefix query for nomic-embed-text:v1.5 task-aware embedding
        String prefixedQuery = "search_query: " + query;

        FilterExpressionBuilder filter = new FilterExpressionBuilder();

        SearchRequest request = SearchRequest.builder()
                .query(prefixedQuery)
                .topK(TOP_K)
                .similarityThreshold(0.45)
                .filterExpression(
                    filter.eq("documentId", documentId).build()
                )
                .build();

        List<Document> results = vectorStore.similaritySearch(request);
        log.debug("Retrieved {} chunks for query '{}'", results.size(), query);
        return results;
    }

    // ── Delete all vectors for a document (on clear/replace) ──────────────────
    public void deleteDocument(String documentId) {
        FilterExpressionBuilder filter = new FilterExpressionBuilder();
        vectorStore.delete(
            vectorStore.similaritySearch(
                SearchRequest.builder()
                    .query("*")
                    .topK(10_000)
                    .filterExpression(filter.eq("documentId", documentId).build())
                    .build()
            ).stream()
             .map(Document::getId)
             .toList()
        );
        log.info("Deleted all vectors for documentId '{}'", documentId);
    }

    // ── Fixed-size sliding window chunker ─────────────────────────────────────
    private List<String> chunkText(String text) {
        List<String> chunks = new ArrayList<>();
        if (text == null || text.isBlank()) return chunks;

        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + CHUNK_SIZE, text.length());
            chunks.add(text.substring(start, end).trim());
            if (end == text.length()) break;
            start += CHUNK_SIZE - CHUNK_OVERLAP; // slide with overlap
        }
        return chunks;
    }
}

