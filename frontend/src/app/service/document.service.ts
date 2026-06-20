import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ChatRequest {
  message: string;
  conversationId: string;
  model?: string;
}

export interface PolicyUploadResponse {
  fileId: string;
  fileName: string;
  extractedText: string;
  document: {
    id: string;
    title: string;
    category: string;
    version: string;
    createdAt: string;
    totalSections: number;
    sections: Array<{
      id: string;
      ref: string;
      heading: string;
      content: string;
    }>;
  };
}

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly policyBase = `${environment.apiUrl}document`;
  constructor(private http: HttpClient) {}

  uploadPolicyDocument(
    file: File,
    conversationId: string,
  ): Observable<PolicyUploadResponse> {
    const form = new FormData();
    form.append('file', file);
    form.append('conversationId', conversationId);
    return this.http.post<PolicyUploadResponse>(
      `${this.policyBase}/upload`,
      form,
    );
  }

  streamPolicyChat(request: ChatRequest): EventSource {
    const params = new URLSearchParams({
      message: request.message,
      conversationId: request.conversationId,
      ...(request.model && { model: request.model }),
    });
    return new EventSource(`${this.policyBase}/stream?${params}`);
  }
}
