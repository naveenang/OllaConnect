import {
  Component,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  NgZone,
  Renderer2,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { DemoMaterialModule } from '../../materialimports/demo-material-module';
import { ChatbotService } from '../../service/chatbot.service';
import { AudioService } from '../../service/audio.service';
import { SnackbarService } from '../../service/snackbar.service';
import { v4 as uuidv4 } from 'uuid';
import { Lexer, Parser, marked } from 'marked';
import { DocumentService } from '../../service/document.service';

marked.use({ breaks: true, gfm: true } as any);

// ── Types ──────────────────────────────────────────────────────────────────────
export interface PolicyDocument {
  id: string;
  title: string;
  category: string;
  version: string;
  lastUpdated: string;
  pages: number;
  fileId?: string;
  sections: PolicySection[];
}

export interface PolicySection {
  id: string; // e.g. "sec-2-1"  used as anchor
  ref: string; // e.g. "Sec. 2.1"  shown in citation badge
  heading: string;
  content: string;
}

export interface Citation {
  ref: string; // matches PolicySection.ref
  sectionId: string; // matches PolicySection.id
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  html?: SafeHtml;
  streaming?: boolean;
  citations?: Citation[];
}

export interface AttachedFile {
  fileId: string;
  fileName: string;
  size: number;
  isImage?: boolean;
  previewUrl?: string;
}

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

// ── Citation regex: matches [Sec. X.Y] or [Art. X] patterns ──────────────────
const CITATION_RE = /\[((?:Sec\.|Art\.|Clause|Section|Para\.?)\s[\d.]+)\]/g;

@Component({
  selector: 'app-document',
  standalone: true,
  imports: [CommonModule, FormsModule, DemoMaterialModule],
  templateUrl: './document.component.html',
  styleUrl: './document.component.scss',
})
export class DocumentComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('docViewer') docViewer!: ElementRef<HTMLElement>;
  @ViewChild('chatEnd') chatEnd!: ElementRef<HTMLElement>;
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('docFileInput') docFileInput!: ElementRef<HTMLInputElement>;

  // ── Document state ───────────────────────────────────────────────────────
  activeDocument = signal<PolicyDocument | null>(null);
  isDocLoading = signal(false);
  activeSectionId = signal<string | null>(null);

  // ── Chat state ───────────────────────────────────────────────────────────
  messages = signal<ChatMessage[]>([]);
  input = signal('');
  isStreaming = signal(false);
  conversationId = signal(uuidv4());
  copiedIndex = signal<number | null>(null);
  isFocused = false;

  // ── Audio ────────────────────────────────────────────────────────────────
  isRecording = signal(false);

  // ── File attachments ─────────────────────────────────────────────────────
  attachedFiles = signal<AttachedFile[]>([]);
  isDragOver = signal(false);
  isUploading = signal(false);

  // ── Model ────────────────────────────────────────────────────────────────
  readonly selectedModel = signal('llama3.2:latest');
  readonly models = [
    { label: 'Llama 3.2', value: 'llama3.2:latest' },
    { label: 'Qwen 2.5 7B', value: 'qwen2.5:7b' },
    { label: 'Qwen 3', value: 'qwen3:latest' },
    { label: 'Mistral', value: 'mistral:latest' },
    { label: 'Mistral Nemo', value: 'mistral-nemo:latest' },
    { label: 'Gemma 2', value: 'gemma2:latest' },
    { label: 'Llama 3.1 8B', value: 'llama3.1:8b' },
    { label: 'Nomic Embed Text', value: 'nomic-embed-text:v1.5' },
  ];

  private eventSource: EventSource | null = null;
  private pendingTokens = '';
  private rafHandle: number | null = null;
  private shouldScrollChat = false;
  private codeButtonsInjected = new WeakSet<Element>();

  // ── SVGs for code-copy buttons ───────────────────────────────────────────
  private readonly svgCopy = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  private readonly svgCheck = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  constructor(
    private documentService: DocumentService,
    private audioService: AudioService,
    private sanitizer: DomSanitizer,
    private snackbar: SnackbarService,
    private ngZone: NgZone,
    private renderer: Renderer2,
  ) {}

  ngOnInit(): void {}

  // ── Document upload ───────────────────────────────────────────────────────
  onDocFileSelect(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    this.loadDocument(file);
  }

  private loadDocument(file: File): void {
    this.isDocLoading.set(true);
    this.activeSectionId.set(null);
    sessionStorage.setItem('lastConversationId', this.conversationId());
    this.documentService
      .uploadPolicyDocument(file, this.conversationId())
      .subscribe({
        next: (res) => {
          // Build a mock PolicyDocument from the uploaded file.
          // In production the backend would return structured sections.
          const doc: PolicyDocument = {
            id: res.fileId,
            title: file.name.replace(/\.[^.]+$/, ''),
            category: this.inferCategory(file.name),
            version: '1.0',
            lastUpdated: new Date().toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
            pages: 1,
            fileId: res.fileId,
            sections: this.parseIntoSections(res.extractedText, file.name),
          };
          this.activeDocument.set(doc);
          this.isDocLoading.set(false);
          // Prime the conversation with document context
          this.conversationId.set(uuidv4());
          this.messages.set([
            {
              role: 'assistant',
              content: `Document **${doc.title}** loaded. I have read all ${doc.sections.length} sections. Ask me anything about this policy.`,
              html: this.toHtml(
                `Document **${doc.title}** loaded. I have read all ${doc.sections.length} sections. Ask me anything about this policy.`,
              ),
            },
          ]);
        },
        error: () => {
          this.snackbar.error('Failed to load document');
          this.isDocLoading.set(false);
        },
      });
  }

  private inferCategory(filename: string): string {
    const f = filename.toLowerCase();
    if (f.includes('health') || f.includes('medical')) return 'Health Policy';
    if (f.includes('privacy') || f.includes('gdpr')) return 'Privacy Policy';
    if (f.includes('hr') || f.includes('employ')) return 'HR Policy';
    if (f.includes('security') || f.includes('cyber')) return 'Security Policy';
    return 'Policy Document';
  }

  private parseIntoSections(text: string, filename: string): PolicySection[] {
    if (!text || text.startsWith('[Binary') || text.startsWith('data:image')) {
      return [{ id: 'sec-1', ref: 'Sec. 1', heading: filename, content: text }];
    }
    // Split on heading-like lines: numbered (1. / 1.1 /) or ALL CAPS lines
    const lines = text.split('\n');
    const sections: PolicySection[] = [];
    let current: PolicySection | null = null;
    let secNum = 0;

    for (const line of lines) {
      const isHeading =
        /^#{1,4}\s/.test(line) ||
        /^\d+(\.\d+)*[\s.)]/.test(line.trim()) ||
        (line.trim().length > 3 &&
          line.trim() === line.trim().toUpperCase() &&
          line.trim().length < 80);

      if (isHeading && line.trim().length > 2) {
        if (current) sections.push(current);
        secNum++;
        const ref = `Sec. ${secNum}`;
        current = {
          id: `sec-${secNum}`,
          ref,
          heading: line.replace(/^#{1,4}\s/, '').trim(),
          content: '',
        };
      } else if (current) {
        current.content += line + '\n';
      } else {
        secNum++;
        current = {
          id: `sec-${secNum}`,
          ref: `Sec. ${secNum}`,
          heading: 'Introduction',
          content: line + '\n',
        };
      }
    }
    if (current) sections.push(current);
    return sections.length
      ? sections
      : [{ id: 'sec-1', ref: 'Sec. 1', heading: filename, content: text }];
  }

  // ── Citation click → scroll to section ────────────────────────────────────
  scrollToSection(sectionId: string): void {
    this.activeSectionId.set(sectionId);
    const el = this.docViewer?.nativeElement?.querySelector(`#${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Flash highlight then settle to passive highlight
      el.classList.add('policy-highlight-flash');
      setTimeout(() => el.classList.remove('policy-highlight-flash'), 1800);
    }
  }

  // ── Send ───────────────────────────────────────────────────────────────────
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
      } as any,
      { role: 'assistant', content: '', streaming: true },
    ]);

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
    this.shouldScrollChat = true;
    this.pendingTokens = '';

    this.ngZone.runOutsideAngular(() => {
      this.eventSource = this.documentService.streamPolicyChat({
        message: messageToSend,
        conversationId:
          sessionStorage.getItem('lastConversationId') || this.conversationId(),
        model: this.selectedModel(),
      });

      if (!this.eventSource) return;

      this.eventSource.addEventListener('TOKEN', (e: MessageEvent) => {
        let token = '';
        try {
          const p = JSON.parse(e.data);
          token = p.data ?? p.token ?? p.content ?? p.message ?? '';
        } catch {
          token = e.data;
        }
        this.pendingTokens += token;
        this.scheduleRender();
      });

      this.eventSource.addEventListener('COMPLETE', () => {
        this.flushPendingTokens();
        this.ngZone.run(() => this.finalizeStream());
      });

      this.eventSource.onerror = () => {
        this.flushPendingTokens();
        this.ngZone.run(() => this.finalizeStream());
      };
    });
  }

  // ── RAF batching ───────────────────────────────────────────────────────────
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
      this.shouldScrollChat = true;
    });
  }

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
        last.citations = this.extractCitations(last.content);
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

  // ── Extract citations from assistant reply ────────────────────────────────
  private extractCitations(content: string): Citation[] {
    const matches = [...content.matchAll(CITATION_RE)];
    const doc = this.activeDocument();
    if (!matches.length || !doc) return [];

    return matches
      .map((m) => {
        const ref = m[1];
        const section = doc.sections.find((s) => s.ref === ref);
        return section ? { ref, sectionId: section.id } : null;
      })
      .filter((c): c is Citation => c !== null)
      .filter(
        (c, i, arr) => arr.findIndex((x) => x.sectionId === c.sectionId) === i,
      );
  }

  // ── Keyboard ──────────────────────────────────────────────────────────────
  onEnter(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.send();
    }
  }

  // ── Audio ─────────────────────────────────────────────────────────────────
  toggleRecording(): void {
    if (!this.audioService.supported) {
      this.snackbar.error('Speech recognition not supported in this browser');
      return;
    }
    if (this.audioService.isRecording()) {
      this.audioService.stop();
      this.isRecording.set(false);
    } else {
      this.audioService.start(
        (t) =>
          this.ngZone.run(() =>
            this.input.update((v) => (v ? v + ' ' + t : t)),
          ),
        () => this.ngZone.run(() => this.isRecording.set(false)),
      );
      this.isRecording.set(true);
    }
  }

  // ── Drag & Drop ───────────────────────────────────────────────────────────
  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(e: DragEvent): void {
    const related = e.relatedTarget as Node | null;
    if (!related || !(e.currentTarget as HTMLElement).contains(related))
      this.isDragOver.set(false);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(false);
    Array.from(e.dataTransfer?.files ?? []).forEach((f) =>
      this.uploadAttachment(f),
    );
  }

  onFileSelect(e: Event): void {
    const input = e.target as HTMLInputElement;
    Array.from(input.files ?? []).forEach((f) => this.uploadAttachment(f));
    input.value = '';
  }

  private uploadAttachment(file: File): void {
    if (file.size > 50 * 1024 * 1024) {
      this.snackbar.error(`File too large: ${file.name}`);
      return;
    }
    const isImage =
      IMAGE_TYPES.includes(file.type) ||
      /\.(png|jpe?g|gif|webp|svg|bmp|tiff?)$/i.test(file.name);
    const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
    this.isUploading.set(true);
    this.documentService
      .uploadPolicyDocument(file, this.conversationId())
      .subscribe({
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
          this.snackbar.error(`Upload failed: ${file.name}`);
          this.isUploading.set(false);
        },
      });
  }

  removeAttachment(fileId: string): void {
    const f = this.attachedFiles().find((x) => x.fileId === fileId);
    if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
    this.attachedFiles.update((list) =>
      list.filter((x) => x.fileId !== fileId),
    );
  }

  // ── Copy message ──────────────────────────────────────────────────────────
  copyMessage(content: string, idx: number): void {
    navigator.clipboard.writeText(content).then(() => {
      this.copiedIndex.set(idx);
      setTimeout(() => this.copiedIndex.set(null), 2000);
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  formatBytes(b: number): string {
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(1)} MB`;
  }

  getFileIcon(name: string): string {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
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
        'md',
      ].includes(ext)
    )
      return 'code';
    if (ext === 'pdf') return 'pdf';
    if (['doc', 'docx'].includes(ext)) return 'word';
    if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
    return 'generic';
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngAfterViewChecked(): void {
    if (this.shouldScrollChat) {
      this.chatEnd?.nativeElement?.scrollIntoView({ behavior: 'smooth' });
      this.shouldScrollChat = false;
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

  private injectCodeCopyButtons(): void {
    const container = this.chatEnd?.nativeElement?.parentElement;
    if (!container) return;
    container.querySelectorAll('pre').forEach((pre: Element) => {
      if (this.codeButtonsInjected.has(pre)) return;
      this.codeButtonsInjected.add(pre);
      const code = pre.querySelector('code');
      const btn = this.renderer.createElement('button') as HTMLButtonElement;
      btn.className = 'code-copy-btn';
      btn.title = 'Copy';
      btn.innerHTML = this.svgCopy;
      btn.addEventListener('click', () => {
        navigator.clipboard
          .writeText(code?.innerText ?? pre.textContent ?? '')
          .then(() => {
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

  private toHtml(text: string): SafeHtml {
    const tokens = Lexer.lex(text, { breaks: true, gfm: true });
    const html = Parser.parse(tokens, { breaks: true, gfm: true } as any);
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
