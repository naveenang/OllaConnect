import {
  Component,
  OnInit,
  OnDestroy,
  signal,
  ElementRef,
  ViewChild,
  AfterViewChecked,
  NgZone,
  Renderer2,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { v4 as uuidv4 } from 'uuid';
import { SnackbarService } from '../../service/snackbar.service';
import { DemoMaterialModule } from '../../materialimports/demo-material-module';
import {
  ChatbotService,
  ConversationMeta,
} from '../../service/chatbot.service';
import { AudioService } from '../../service/audio.service';
import { Lexer, Parser } from 'marked';

import { marked } from 'marked';
marked.use({ breaks: true, gfm: true } as any);

// ── Types ──────────────────────────────────────────────────────────────────────
interface AttachedFile {
  fileId: string;
  fileName: string;
  size: number;
  isImage?: boolean;
  previewUrl?: string; // object URL for thumbnail preview
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  html?: SafeHtml;
  streaming?: boolean;
  attachments?: AttachedFile[];
}

interface StreamEvent {
  type: 'TOKEN' | 'COMPLETE';
  data: string;
  timestamp: number;
}

const MODELS = [
  // ── Text models (installed) ────────────────────────────────────────
  { label: 'Qwen 2.5 1.5B', value: 'qwen2.5:1.5b' },
  { label: 'Qwen 2.5 7B', value: 'qwen2.5:7b' },
  { label: 'Qwen 3', value: 'qwen3:latest' },
  { label: 'Llama 3.2', value: 'llama3.2:latest' },
  { label: 'Llama 3.1 8B', value: 'llama3.1:8b' },
  { label: 'Llama 3', value: 'llama3:latest' },
  { label: 'Mistral', value: 'mistral:latest' },
  { label: 'Mistral Nemo', value: 'mistral-nemo:latest' },
  { label: 'Gemma 4 4B', value: 'gemma4:e4b' },
];

const ALLOWED_TYPES: string[] = []; // backend handles all file types

const IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
];

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, DemoMaterialModule],
  templateUrl: './chatbot.component.html',
  styleUrl: './chatbot.component.scss',
})
export class ChatbotComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messagesEnd') messagesEnd!: ElementRef;
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  readonly models = MODELS;

  // ── Core state ────────────────────────────────────────────────────────────
  messages = signal<Message[]>([]);
  input = signal('');
  isStreaming = signal(false);
  selectedModel = signal('llama3.2:latest');
  conversationId = signal(uuidv4());
  conversations = signal<ConversationMeta[]>([]);
  copiedIndex = signal<number | null>(null);

  // ── Focus state for input card border ─────────────────────────────────────
  isFocused = false;

  // ── Audio state ───────────────────────────────────────────────────────────
  isRecording = signal(false);

  // ── File attachment state ──────────────────────────────────────────────────
  attachedFiles = signal<AttachedFile[]>([]);
  isDragOver = signal(false);
  isUploading = signal(false);

  private eventSource: EventSource | null = null;
  private shouldScroll = false;
  private codeButtonsInjected = new WeakSet<Element>();
  private pendingTokens = '';
  private rafHandle: number | null = null;

  constructor(
    private chatService: ChatbotService,
    private audioService: AudioService,
    private sanitizer: DomSanitizer,
    private snackbar: SnackbarService,
    private ngZone: NgZone,
    private renderer: Renderer2,
  ) {}

  ngOnInit(): void {
    this.loadConversations();
  }

  // ── Conversations ─────────────────────────────────────────────────────────
  private loadConversations(): void {
    this.chatService.getConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        if (list.length > 0) this.switchConversation(list[0]);
      },
      error: () => this.snackbar.error('Failed to load conversations'),
    });
  }

  switchConversation(conv: ConversationMeta): void {
    if (this.isStreaming()) return;
    this.stopStream();
    this.messages.set([]);
    this.attachedFiles.set([]);
    this.conversationId.set(conv.id);
    this.loadHistory();
  }

  private loadHistory(): void {
    this.chatService.getHistory(this.conversationId()).subscribe({
      next: (history) => {
        if (history.length === 0) return;
        this.messages.set(
          history.map((m) => ({
            role: m.role,
            content: m.content,
            html: this.toHtml(m.content),
          })),
        );
        this.shouldScroll = true;
      },
      error: () => this.snackbar.error('Failed to load history'),
    });
  }

  // ── Send ──────────────────────────────────────────────────────────────────
  send(): void {
    const text = this.input().trim();
    const files = this.attachedFiles();
    if ((!text && files.length === 0) || this.isStreaming()) return;

    const hasImages = files.some((f) => f.isImage);
    const displayContent =
      text || `[${files.map((f) => f.fileName).join(', ')}]`;
    const messageToSend =
      files.length > 0
        ? `${text}\n\n[Attached files: ${files.map((f) => f.fileName).join(', ')} — file IDs: ${files.map((f) => f.fileId).join(', ')}${hasImages ? ' — contains-images: true' : ''}]`
        : text;

    this.messages.update((m) => [
      ...m,
      {
        role: 'user',
        content: displayContent,
        html: this.toHtml(displayContent),
        attachments: files.length ? [...files] : undefined,
      },
      { role: 'assistant', content: '', streaming: true },
    ]);

    // revoke object URLs after message is pushed so thumbnails render in the bubble
    // use setTimeout to let the view render first
    setTimeout(
      () =>
        files.forEach((f) => {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        }),
      5000,
    );

    this.input.set('');
    this.attachedFiles.set([]);
    this.isStreaming.set(true);
    this.shouldScroll = true;
    this.pendingTokens = '';

    this.ngZone.runOutsideAngular(() => {
      this.eventSource = this.chatService.streamChat({
        message: messageToSend,
        conversationId: this.conversationId(),
        model: this.selectedModel(),
      });

      if (!this.eventSource) return;

      this.eventSource.addEventListener('TOKEN', (e: MessageEvent) => {
        let token = '';
        try {
          const parsed = JSON.parse(e.data);
          token =
            parsed.data ??
            parsed.token ??
            parsed.content ??
            parsed.message ??
            '';
        } catch {
          token = e.data;
        }
        this.pendingTokens += token;
        this.scheduleRender();
      });

      this.eventSource.addEventListener('COMPLETE', () => {
        this.flushPendingTokens();
        this.ngZone.run(() => {
          this.finalizeStream();
          this.loadConversations();
        });
      });

      this.eventSource.onerror = (err) => {
        console.error('SSE error', err);
        this.flushPendingTokens();
        this.ngZone.run(() => this.finalizeStream());
      };
    });
  }

  // ── RAF batching ──────────────────────────────────────────────────────────
  private scheduleRender(): void {
    if (this.rafHandle !== null) return;
    this.rafHandle = requestAnimationFrame(() => {
      this.rafHandle = null;
      this.flushPendingTokens();
    });
  }

  private flushPendingTokens(): void {
    if (!this.pendingTokens) return;
    const batch = this.pendingTokens;
    this.pendingTokens = '';
    this.ngZone.run(() => {
      this.messages.update((msgs) => {
        const updated = [...msgs];
        const last = { ...updated[updated.length - 1] };
        last.content += batch;
        last.html = this.toHtml(last.content);
        updated[updated.length - 1] = last;
        return updated;
      });
      this.shouldScroll = true;
    });
  }

  // ── Finalize ──────────────────────────────────────────────────────────────
  private finalizeStream(): void {
    if (this.rafHandle !== null) {
      cancelAnimationFrame(this.rafHandle);
      this.rafHandle = null;
    }
    this.eventSource?.close();
    this.eventSource = null;
    if (this.messages().length > 0) {
      this.messages.update((msgs) => {
        const updated = [...msgs];
        const last = { ...updated[updated.length - 1] };
        last.streaming = false;
        last.html = this.toHtml(last.content);
        updated[updated.length - 1] = last;
        return updated;
      });
    }
    this.isStreaming.set(false);
  }

  stopStream(): void {
    this.flushPendingTokens();
    this.finalizeStream();
  }

  // ── Session controls ──────────────────────────────────────────────────────
  newChat(): void {
    this.stopStream();
    this.messages.set([]);
    this.attachedFiles.set([]);
    this.conversationId.set(uuidv4());
  }

  clearHistory(): void {
    this.chatService.clearHistory(this.conversationId()).subscribe({
      next: () => {
        this.messages.set([]);
        this.snackbar.success('History cleared');
        this.loadConversations();
      },
      error: () => this.snackbar.error('Failed to clear history'),
    });
  }

  // ── Audio ─────────────────────────────────────────────────────────────────
  toggleRecording(): void {
    if (!this.audioService.supported) {
      this.snackbar.error(
        'Speech recognition is not supported in this browser',
      );
      return;
    }
    if (this.audioService.isRecording()) {
      this.audioService.stop();
      this.isRecording.set(false);
    } else {
      this.audioService.start(
        (transcript) =>
          this.ngZone.run(() =>
            this.input.update((v) => (v ? v + ' ' + transcript : transcript)),
          ),
        () => this.ngZone.run(() => this.isRecording.set(false)),
      );
      this.isRecording.set(true);
    }
  }

  // ── File attachments ──────────────────────────────────────────────────────
  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(e: DragEvent): void {
    // only clear when leaving the chat-main boundary, not child elements
    const related = e.relatedTarget as Node | null;
    const host = e.currentTarget as HTMLElement;
    if (!related || !host.contains(related)) {
      this.isDragOver.set(false);
    }
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(false);
    Array.from(e.dataTransfer?.files ?? []).forEach((f) => this.uploadFile(f));
  }

  onFileSelect(e: Event): void {
    const input = e.target as HTMLInputElement;
    Array.from(input.files ?? []).forEach((f) => this.uploadFile(f));
    input.value = '';
  }

  private uploadFile(file: File): void {
    if (file.size > 50 * 1024 * 1024) {
      this.snackbar.error(`File too large (max 50 MB): ${file.name}`);
      return;
    }
    const isImage =
      IMAGE_TYPES.includes(file.type) ||
      /\.(png|jpe?g|gif|webp|svg|bmp|tiff?)$/i.test(file.name);

    // generate local object URL for image thumbnail — no upload needed yet
    const previewUrl = isImage ? URL.createObjectURL(file) : undefined;

    this.isUploading.set(true);
    this.chatService.uploadFile(file, this.conversationId()).subscribe({
      next: (res) => {
        this.attachedFiles.update((f) => [
          ...f,
          {
            fileId: res.fileId,
            fileName: res.fileName,
            size: file.size,
            isImage,
            previewUrl,
          },
        ]);
        this.isUploading.set(false);
      },
      error: () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        this.snackbar.error(`Failed to upload ${file.name}`);
        this.isUploading.set(false);
      },
    });
  }

  removeAttachment(fileId: string): void {
    const file = this.attachedFiles().find((f) => f.fileId === fileId);
    if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
    this.attachedFiles.update((f) => f.filter((x) => x.fileId !== fileId));
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  getFileIcon(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
    if (
      [
        'ts',
        'js',
        'jsx',
        'tsx',
        'html',
        'css',
        'scss',
        'java',
        'py',
        'go',
        'rs',
        'kt',
        'swift',
        'cpp',
        'c',
        'cs',
        'php',
        'rb',
        'sh',
        'sql',
        'json',
        'yaml',
        'yml',
        'xml',
        'toml',
        'md',
      ].includes(ext)
    )
      return 'code';
    if (['pdf'].includes(ext)) return 'pdf';
    if (['doc', 'docx'].includes(ext)) return 'word';
    if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
    if (['ppt', 'pptx'].includes(ext)) return 'ppt';
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext))
      return 'image';
    return 'generic';
  }

  // ── Copy ──────────────────────────────────────────────────────────────────
  copyMessage(content: string, index: number): void {
    navigator.clipboard.writeText(content).then(() => {
      this.copiedIndex.set(index);
      setTimeout(() => this.copiedIndex.set(null), 2000);
    });
  }

  // ── Keyboard ──────────────────────────────────────────────────────────────
  onEnter(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.send();
    }
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.messagesEnd?.nativeElement?.scrollIntoView({ behavior: 'smooth' });
      this.shouldScroll = false;
    }
    this.injectCodeCopyButtons();
  }

  ngOnDestroy(): void {
    this.stopStream();
    this.audioService.stop();
    this.attachedFiles().forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
  }

  // ── Code block copy injection ─────────────────────────────────────────────
  private readonly svgCopy = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  private readonly svgCheck = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  private injectCodeCopyButtons(): void {
    const container = this.messagesEnd?.nativeElement?.parentElement;
    if (!container) return;
    container.querySelectorAll('pre').forEach((pre: Element) => {
      if (this.codeButtonsInjected.has(pre)) return;
      this.codeButtonsInjected.add(pre);
      const code = pre.querySelector('code');
      const btn = this.renderer.createElement('button') as HTMLButtonElement;
      btn.className = 'code-copy-btn';
      btn.title = 'Copy code';
      btn.innerHTML = this.svgCopy;
      btn.addEventListener('click', () => {
        const text = code?.innerText ?? pre.textContent ?? '';
        navigator.clipboard.writeText(text).then(() => {
          btn.innerHTML = this.svgCheck;
          btn.classList.add('code-copy-btn--copied');
          setTimeout(() => {
            btn.innerHTML = this.svgCopy;
            btn.classList.remove('code-copy-btn--copied');
          }, 2000);
        });
      });
      this.renderer.setStyle(pre, 'position', 'relative');
      this.renderer.appendChild(pre, btn);
    });
  }

  // ── Markdown → SafeHtml ───────────────────────────────────────────────────
  private toHtml(text: string): SafeHtml {
    const tokens = Lexer.lex(text, { breaks: true, gfm: true });
    const html = Parser.parse(tokens, { breaks: true, gfm: true } as any);
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
