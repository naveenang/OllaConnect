package com.olla.chatbot.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.stream.Collectors;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xslf.usermodel.XMLSlideShow;
import org.apache.poi.xslf.usermodel.XSLFTextShape;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileExtractorService {

	private static final int MAX_CHARS = 50_000;

	private static final String TEXT_EXTENSIONS = "ts|js|jsx|tsx|html|htm|css|scss|sass|less|"
			+ "java|py|go|rs|kt|swift|cpp|c|h|cs|php|rb|sh|bash|zsh|"
			+ "sql|json|yaml|yml|xml|toml|ini|cfg|conf|env|properties|"
			+ "md|rst|txt|csv|log|gitignore|dockerfile|tf|hcl|r|scala|lua";

	public String extract(MultipartFile file) throws IOException {
		String name = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
		String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1) : "";

		String content = switch (ext) {
		// ── Plain text / code — read as UTF-8 ──────────────────────────
		case String e when TEXT_EXTENSIONS.contains(e) -> new String(file.getBytes(), StandardCharsets.UTF_8);

		// ── PDF ────────────────────────────────────────────────────────
		case "pdf" -> extractPdf(file.getInputStream());

		// ── Word ───────────────────────────────────────────────────────
		case "docx" -> extractDocx(file.getInputStream());
		case "doc" -> extractDoc(file.getInputStream());

		// ── Excel ──────────────────────────────────────────────────────
		case "xlsx" -> extractXlsx(file.getInputStream());
		case "xls" -> extractXls(file.getInputStream());

		// ── PowerPoint ─────────────────────────────────────────────────
		case "pptx" -> extractPptx(file.getInputStream());

		// ── Images — encode as Base64 data URI for vision models ───────
		case "png", "jpg", "jpeg", "gif", "webp", "bmp", "tiff", "tif", "svg" -> encodeImage(file);

		// ── Fallback: attempt UTF-8, else binary placeholder ───────────
		default -> fallback(file);
		};

		return truncate(content, name);
	}

	// ── PDF ────────────────────────────────────────────────────────────────
	private String extractPdf(InputStream is) throws IOException {
		byte[] bytes = is.readAllBytes();
		try (PDDocument doc = Loader.loadPDF(bytes)) {
			return new PDFTextStripper().getText(doc);
		}
	}

	// ── DOCX ───────────────────────────────────────────────────────────────
	private String extractDocx(InputStream is) throws IOException {
		try (XWPFDocument doc = new XWPFDocument(is)) {
			return doc.getParagraphs().stream().map(XWPFParagraph::getText).collect(Collectors.joining("\n"));
		}
	}

	// ── DOC (legacy) ───────────────────────────────────────────────────────
	private String extractDoc(InputStream is) throws IOException {
		try (HWPFDocument doc = new HWPFDocument(is)) {
			return doc.getDocumentText();
		}
	}

	// ── XLSX ───────────────────────────────────────────────────────────────
	private String extractXlsx(InputStream is) throws IOException {
		StringBuilder sb = new StringBuilder();
		try (XSSFWorkbook wb = new XSSFWorkbook(is)) {
			appendSheets(wb, sb);
		}
		return sb.toString();
	}

	// ── XLS (legacy) ───────────────────────────────────────────────────────
	private String extractXls(InputStream is) throws IOException {
		StringBuilder sb = new StringBuilder();
		try (HSSFWorkbook wb = new HSSFWorkbook(is)) {
			appendSheets(wb, sb);
		}
		return sb.toString();
	}

	private void appendSheets(Workbook wb, StringBuilder sb) {
		for (int i = 0; i < wb.getNumberOfSheets(); i++) {
			sb.append("Sheet: ").append(wb.getSheetName(i)).append("\n");
			for (Row row : wb.getSheetAt(i)) {
				for (Cell cell : row) {
					sb.append(cellValue(cell)).append("\t");
				}
				sb.append("\n");
			}
			sb.append("\n");
		}
	}

	private String cellValue(Cell cell) {
		return switch (cell.getCellType()) {
		case STRING -> cell.getStringCellValue();
		case NUMERIC -> DateUtil.isCellDateFormatted(cell) ? cell.getDateCellValue().toString()
				: String.valueOf(cell.getNumericCellValue());
		case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
		case FORMULA -> cell.getCellFormula();
		default -> "";
		};
	}

	// ── PPTX ───────────────────────────────────────────────────────────────
	private String extractPptx(InputStream is) throws IOException {
		try (XMLSlideShow ppt = new XMLSlideShow(is)) {
			return ppt.getSlides().stream().flatMap(s -> s.getShapes().stream()).filter(s -> s instanceof XSLFTextShape)
					.map(s -> ((XSLFTextShape) s).getText()).collect(Collectors.joining("\n"));
		}
	}

	// ── Image — Base64 data URI for vision models ──────────────────────────
	private String encodeImage(MultipartFile file) throws IOException {
		String mime = file.getContentType() != null ? file.getContentType() : "image/jpeg";
		String b64 = Base64.getEncoder().encodeToString(file.getBytes());
		return "data:" + mime + ";base64," + b64;
	}

	// ── Fallback ───────────────────────────────────────────────────────────
	private String fallback(MultipartFile file) throws IOException {
		try {
			String text = new String(file.getBytes(), StandardCharsets.UTF_8);
			if (!text.contains("\u0000"))
				return text;
		} catch (Exception ignored) {
		}
		return "[Binary file: " + file.getOriginalFilename() + " — content not readable as text]";
	}

	// ── Truncate ───────────────────────────────────────────────────────────
	private String truncate(String content, String name) {
		// Don't truncate Base64 image data URIs
		if (content.startsWith("data:image/"))
			return content;
		if (content.length() > MAX_CHARS) {
			return content.substring(0, MAX_CHARS) + "\n\n[... content truncated at 50,000 characters — file: " + name
					+ "]";
		}
		return content;
	}
}
