package com.olla.resume.util;

public class JsonRepairUtil {

	/**
	 * Attempts to repair common LLM JSON mistakes before parsing: 1. Strip markdown
	 * code fences 2. Extract the outermost { } block 3. Fix mismatched brackets: }
	 * where ] expected and vice versa 4. Remove trailing commas before } or ]
	 */
	public static String repair(String raw) {
		if (raw == null || raw.isBlank())
			return "{}";

		String s = raw.strip();

		// 1. Strip markdown fences
		if (s.startsWith("```")) {
			s = s.replaceFirst("```[a-zA-Z]*\\n?", "").replaceAll("(?m)^```\\s*$", "").strip();
		}

		// 2. Extract outermost JSON object
		int start = s.indexOf('{');
		int end = s.lastIndexOf('}');
		if (start >= 0 && end > start) {
			s = s.substring(start, end + 1);
		}

		// 3. Fix mismatched closing brackets using a stack-based approach
		s = fixBrackets(s);

		// 4. Remove trailing commas ,} or ,]
		s = s.replaceAll(",\\s*([}\\]])", "$1");

		return s;
	}

	private static String fixBrackets(String json) {
		StringBuilder out = new StringBuilder();
		java.util.Deque<Character> stack = new java.util.ArrayDeque<>();
		boolean inString = false;
		char prev = 0;

		for (int i = 0; i < json.length(); i++) {
			char c = json.charAt(i);

			// Track string boundaries (skip escaped quotes)
			if (c == '"' && prev != '\\')
				inString = !inString;

			if (!inString) {
				if (c == '{' || c == '[') {
					stack.push(c);
				} else if (c == '}' || c == ']') {
					if (!stack.isEmpty()) {
						char open = stack.peek();
						char expected = (open == '{') ? '}' : ']';
						if (c != expected) {
							// Replace wrong closer with the correct one
							c = expected;
						}
						stack.pop();
					}
					// If stack is empty and we hit a closer, skip orphan closers
				}
			}

			out.append(c);
			prev = c;
		}

		// Close any unclosed brackets
		while (!stack.isEmpty()) {
			char open = stack.pop();
			out.append(open == '{' ? '}' : ']');
		}

		return out.toString();
	}
}
