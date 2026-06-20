package com.olla.resume.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.olla.resume.exception.ImageValidationException;

@Service
public class ImageValidationService {

	private static final long MAX_SIZE = 10 * 1024 * 1024; // 10 MB
	private static final List<String> ALLOWED_TYPES = List.of("application/pdf", "application/msword",
			"application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "image/png",
			"image/jpeg", "image/jpg");
	private static final List<String> ALLOWED_EXTENSIONS = List.of("pdf", "doc", "docx", "txt", "png", "jpg", "jpeg");

	public void validateImage(MultipartFile file) {
		if (file == null || file.isEmpty())
			throw new ImageValidationException("File is empty or missing");

		if (file.getSize() > MAX_SIZE)
			throw new ImageValidationException("File exceeds 10 MB limit");

		String contentType = file.getContentType();
		if (contentType == null || !ALLOWED_TYPES.contains(contentType))
			throw new ImageValidationException("Unsupported file type: " + contentType);

		String originalName = file.getOriginalFilename();
		if (originalName != null) {
			String ext = originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase();
			if (!ALLOWED_EXTENSIONS.contains(ext))
				throw new ImageValidationException("Unsupported extension: " + ext);
		}
	}

}
