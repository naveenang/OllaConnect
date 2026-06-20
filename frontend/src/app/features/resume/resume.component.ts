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
import {
  ResumeService,
  ResumeData,
  SkillMatchResult,
  CareerSuggestions,
} from '../../service/resume.service';
import { SnackbarService } from '../../service/snackbar.service';
import { Lexer, Parser, marked } from 'marked';

marked.use({ breaks: true, gfm: true } as any);

export type ActiveTab = 'upload' | 'resumes' | 'detail' | 'match' | 'search';

interface Experience {
  title: string;
  company: string;
  duration: string;
  description: string;
}
interface Education {
  degree: string;
  institution: string;
  year: string;
}

@Component({
  selector: 'app-resume',
  standalone: true,
  imports: [CommonModule, FormsModule, DemoMaterialModule],
  templateUrl: './resume.component.html',
  styleUrl: './resume.component.scss',
})
export class ResumeComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  // ── Tabs ──────────────────────────────────────────────────────────────────
  activeTab = signal<ActiveTab>('upload');

  // ── Upload / Analyze tab ──────────────────────────────────────────────────
  isDragOver = signal(false);
  isAnalyzing = signal(false); // POST /analyze
  isParsing = signal(false); // POST /parse
  analyzeResult = signal<{ fileName: string; summary: string } | null>(null);

  // ── All Resumes tab ───────────────────────────────────────────────────────
  allResumes = signal<ResumeData[]>([]);
  isLoadingAll = signal(false);

  // ── Detail tab (single resume) ────────────────────────────────────────────
  selectedResume = signal<ResumeData | null>(null);
  matchResult = signal<SkillMatchResult | null>(null);
  suggestions = signal<CareerSuggestions | null>(null);
  jobDescription = signal('');
  isMatching = signal(false);
  isSuggesting = signal(false);
  detailTab = signal<'info' | 'match' | 'suggest'>('info');

  // ── Search tab ────────────────────────────────────────────────────────────
  searchSkills = signal(''); // comma-separated input
  minMatches = signal(1);
  minExperience = signal('');
  searchRole = signal('');
  searchResults = signal<ResumeData[]>([]);
  isSearching = signal(false);
  searchMode = signal<'skills' | 'experience'>('skills');

  // ── Streaming match chat (Match tab) ─────────────────────────────────────
  // kept for future: SSE streaming on the match tab
  private rafHandle: number | null = null;
  private shouldScroll = false;
  private codeButtonsInjected = new WeakSet<Element>();
  private readonly svgCopy = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  private readonly svgCheck = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  constructor(
    private resumeService: ResumeService,
    private snackbar: SnackbarService,
    private sanitizer: DomSanitizer,
    private ngZone: NgZone,
    private renderer: Renderer2,
  ) {}

  ngOnInit(): void {
    this.loadAllResumes();
  }

  // ── Tab navigation ────────────────────────────────────────────────────────
  setTab(tab: ActiveTab): void {
    this.activeTab.set(tab);
    if (tab === 'resumes') this.loadAllResumes();
  }

  // ═══════════════════ UPLOAD TAB ══════════════════════════════════════════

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
    const file = e.dataTransfer?.files?.[0];
    if (file) this.handleFile(file);
  }
  onFileSelect(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) this.handleFile(file);
    (e.target as HTMLInputElement).value = '';
  }

  private handleFile(file: File): void {
    const allowed = ['pdf', 'doc', 'docx', 'txt', 'png', 'jpg', 'jpeg'];
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!allowed.includes(ext)) {
      this.snackbar.error(`Unsupported file type: ${file.name}`);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.snackbar.error(`File too large (max 10 MB): ${file.name}`);
      return;
    }
    this.analyzeResult.set(null);
    // Step 1: quick analyze
    this.isAnalyzing.set(true);
    this.resumeService.analyzeResume(file).subscribe({
      next: (res) => {
        this.analyzeResult.set({
          fileName: res.fileName,
          summary: res.summary,
        });
        this.isAnalyzing.set(false);
        // Step 2: auto full parse + save
        this.isParsing.set(true);
        this.resumeService.parseResume(file).subscribe({
          next: (parsed) => {
            this.isParsing.set(false);
            this.snackbar.success(
              `${parsed.name || file.name} saved (ID: ${parsed.id})`,
            );
            this.loadAllResumes();
          },
          error: (err) => {
            this.isParsing.set(false);
            const msg =
              err?.error?.message || err?.error?.error || 'Parse failed';
            this.snackbar.error(msg);
          },
        });
      },
      error: (err) => {
        this.isAnalyzing.set(false);
        const msg =
          err?.error?.message || err?.error?.error || 'Analysis failed';
        this.snackbar.error(msg);
      },
    });
  }

  // ═══════════════════ ALL RESUMES TAB ════════════════════════════════════

  loadAllResumes(): void {
    this.isLoadingAll.set(true);
    this.resumeService.getAllResumes().subscribe({
      next: (list) => {
        this.allResumes.set(list);
        this.isLoadingAll.set(false);
      },
      error: () => {
        this.snackbar.error('Failed to load resumes');
        this.isLoadingAll.set(false);
      },
    });
  }

  openDetail(resume: ResumeData): void {
    this.selectedResume.set(resume);
    this.matchResult.set(null);
    this.suggestions.set(null);
    this.jobDescription.set('');
    this.detailTab.set('info');
    this.activeTab.set('detail');
  }

  deleteResume(id: number, event: Event): void {
    event.stopPropagation();
    this.resumeService.deleteResume(id).subscribe({
      next: () => {
        this.snackbar.success('Resume deleted');
        this.loadAllResumes();
      },
      error: () => this.snackbar.error('Failed to delete resume'),
    });
  }

  // ═══════════════════ DETAIL TAB ══════════════════════════════════════════

  // POST /{id}/match-job
  matchJob(): void {
    const resume = this.selectedResume();
    const jd = this.jobDescription().trim();
    if (!resume || !jd) {
      this.snackbar.error('Enter a job description first');
      return;
    }
    this.isMatching.set(true);
    this.matchResult.set(null);
    this.resumeService.matchJob(resume.id, jd).subscribe({
      next: (res) => {
        this.matchResult.set(res);
        this.isMatching.set(false);
        this.detailTab.set('match');
      },
      error: () => {
        this.snackbar.error('Match failed');
        this.isMatching.set(false);
      },
    });
  }

  // GET /{id}/suggest-skills
  suggestSkills(): void {
    const resume = this.selectedResume();
    if (!resume) return;
    this.isSuggesting.set(true);
    this.suggestions.set(null);
    this.resumeService.suggestSkills(resume.id).subscribe({
      next: (res) => {
        this.suggestions.set(res);
        this.isSuggesting.set(false);
        this.detailTab.set('suggest');
      },
      error: () => {
        this.snackbar.error('Suggestions failed');
        this.isSuggesting.set(false);
      },
    });
  }

  // ═══════════════════ SEARCH TAB ══════════════════════════════════════════

  runSearch(): void {
    this.isSearching.set(true);
    this.searchResults.set([]);

    if (this.searchMode() === 'skills') {
      const skills = this.searchSkills()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!skills.length) {
        this.snackbar.error('Enter at least one skill');
        this.isSearching.set(false);
        return;
      }
      this.resumeService.searchBySkills(skills, this.minMatches()).subscribe({
        next: (res) => {
          this.searchResults.set(res);
          this.isSearching.set(false);
        },
        error: () => {
          this.snackbar.error('Search failed');
          this.isSearching.set(false);
        },
      });
    } else {
      const exp = this.minExperience().trim();
      if (!exp) {
        this.snackbar.error('Enter minimum experience');
        this.isSearching.set(false);
        return;
      }
      this.resumeService
        .searchByExperience(exp, this.searchRole() || undefined)
        .subscribe({
          next: (res) => {
            this.searchResults.set(res);
            this.isSearching.set(false);
          },
          error: () => {
            this.snackbar.error('Search failed');
            this.isSearching.set(false);
          },
        });
    }
  }

  // ═══════════════════ HELPERS ═════════════════════════════════════════════

  initials(name: string): string {
    if (!name) return '?';
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  skillList(resume: ResumeData): string[] {
    if (resume.skillList?.length) return resume.skillList;
    if (!resume.skills) return [];
    return resume.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  parseExperience(json: string): Experience[] {
    try {
      return json ? JSON.parse(json) : [];
    } catch {
      return [];
    }
  }

  parseEducation(json: string): Education[] {
    try {
      return json ? JSON.parse(json) : [];
    } catch {
      return [];
    }
  }

  fitBadge(level: string): string {
    if (level === 'Strong Fit') return 'badge-success';
    if (level === 'Partial Fit') return 'badge-warning';
    return 'badge-error';
  }

  scoreBadge(score: number): string {
    if (score >= 80) return 'badge-success';
    if (score >= 60) return 'badge-warning';
    return 'badge-error';
  }

  toHtml(text: string): SafeHtml {
    const tokens = Lexer.lex(text, { breaks: true, gfm: true });
    const html = Parser.parse(tokens, { breaks: true, gfm: true } as any);
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  ngAfterViewChecked(): void {}
  ngOnDestroy(): void {}
}
