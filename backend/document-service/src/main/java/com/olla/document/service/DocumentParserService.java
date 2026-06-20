package com.olla.document.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.ai.document.Document;
import org.springframework.stereotype.Service;

import com.olla.document.model.RagDocument;
import com.olla.document.model.RagSection;

@Service
public class DocumentParserService {

	private static final int MAX_SECTION_CHARS = 4000;

	// ── Parse extracted text into sections ────────────────────────────────
	public RagDocument parse(String fileId, String fileName, String text) {
		String title = fileName.replaceAll("\\.[^.]+$", "");
		String category = inferCategory(fileName);
		List<RagSection> sections = splitIntoSections(text, fileName);

		return new RagDocument(fileId, title, category, "1.0", Instant.now(), sections.size(), sections);
	}

	private List<RagSection> splitIntoSections(String text, String fileName) {
		if (text == null || text.isBlank() || text.startsWith("[Binary") || text.startsWith("data:image")) {
			return List.of(new RagSection("sec-1", "Sec. 1", fileName, text));
		}

		String[] lines = text.split("\n");
		List<RagSection> sections = new ArrayList<>();
		StringBuilder buf = new StringBuilder();
		String curHead = "Introduction";
		int secNum = 0;

		for (String line : lines) {
			if (isHeading(line)) {
				if (buf.length() > 0 || secNum == 0) {
					secNum++;
					sections.add(buildSection(secNum, curHead, buf.toString()));
					buf.setLength(0);
				}
				curHead = line.replaceAll("^#{1,4}\\s*", "").trim();
			} else {
				buf.append(line).append("\n");
				// Flush oversized buffers to avoid context overload
				if (buf.length() > MAX_SECTION_CHARS) {
					secNum++;
					sections.add(buildSection(secNum, curHead + " (cont.)", buf.toString()));
					buf.setLength(0);
				}
			}
		}
		// Last section
		if (buf.length() > 0) {
			secNum++;
			sections.add(buildSection(secNum, curHead, buf.toString()));
		}
		return sections.isEmpty() ? List.of(new RagSection("sec-1", "Sec. 1", fileName, text)) : sections;
	}

	private boolean isHeading(String line) {
		String t = line.trim();
		if (t.length() < 3)
			return false;
		return t.matches("^#{1,4}\\s.+") // Markdown heading
				|| t.matches("^\\d+(\\.\\d+)*[\\s.)].+") // Numbered: 1. / 1.1 /
				|| (t.equals(t.toUpperCase()) && t.length() < 80); // ALL CAPS line
	}

	private RagSection buildSection(int num, String heading, String content) {
		String id = "sec-" + num;
		String ref = "Sec. " + num;
		return new RagSection(id, ref, heading.trim(), content.trim());
	}

	private String inferCategory(String filename) {
		String f = filename.toLowerCase();
		if (f.contains("health") || f.contains("medical"))
			return "Health Policy";
		if (f.contains("privacy") || f.contains("gdpr"))
			return "Privacy Policy";
		if (f.contains("hr") || f.contains("employ"))
			return "HR Policy";
		if (f.contains("security") || f.contains("cyber"))
			return "Security Policy";
		if (f.contains("finance") || f.contains("financial"))
			return "Finance Policy";
		return "Policy Document";
	}

	public String buildRagPrompt(RagDocument doc, List<Document> relevantChunks) {
		StringBuilder sb = new StringBuilder();
		sb.append("You are a policy expert assistant for \"").append(doc.title()).append("\".\n\n").append("RULES:\n")
				.append("- Answer ONLY using the retrieved context sections below.\n")
				.append("- Always cite the section using [Sec. X] notation in your answer.\n")
				.append("- If the context does not contain the answer, respond: ")
				.append("\"This information is not covered in the loaded document.\"\n")
				.append("- Be concise and professional.\n\n").append("--- RETRIEVED CONTEXT ---\n\n");

		if (relevantChunks.isEmpty()) {
			sb.append("No relevant sections found for this query.\n");
		} else {
			for (Document chunk : relevantChunks) {
				// Content already has [Sec. X] prefix from embedding step
				sb.append(chunk.getFormattedContent()).append("\n\n---\n\n");
			}
		}

		sb.append("--- END CONTEXT ---");
		return sb.toString();
	}

}
