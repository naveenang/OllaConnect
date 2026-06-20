import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ChatRequest {
  message: string;
  conversationId: string;
  model?: string;
}

export interface ChatResponse {
  message: string;
  conversationId: string;
}

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConversationMeta {
  id: string;
  title: string;
  createdAt: string;
}

export interface UploadedFile {
  fileId: string;
  fileName: string;
  extractedText: string;
}

@Injectable({ providedIn: 'root' })
export class ChatbotService {
  private readonly base = `${environment.apiUrl}chat`;

  constructor(private http: HttpClient) {}

  chat(request: ChatRequest): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(this.base, request);
  }

  getHistory(conversationId: string): Observable<ChatHistoryMessage[]> {
    return this.http.get<ChatHistoryMessage[]>(
      `${this.base}/history/${conversationId}`,
    );
  }

  getConversations(): Observable<ConversationMeta[]> {
    return this.http.get<ConversationMeta[]>(`${this.base}/conversations`);
  }

  clearHistory(conversationId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/history/${conversationId}`);
  }

  uploadFile(file: File, conversationId: string): Observable<UploadedFile> {
    const form = new FormData();
    form.append('file', file);
    form.append('conversationId', conversationId);
    return this.http.post<UploadedFile>(`${this.base}/upload`, form);
  }

  streamChat(request: ChatRequest): EventSource {
    const params = new URLSearchParams({
      message: request.message,
      conversationId: request.conversationId,
      ...(request.model && { model: request.model }),
    });
    return new EventSource(`${this.base}/stream?${params}`);
  }
}
