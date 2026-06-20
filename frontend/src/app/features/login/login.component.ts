import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  ElementRef,
  ViewChild,
  Renderer2,
  ViewEncapsulation,
  HostListener,
  NgZone,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';

interface ModelEntry {
  name: string;
  cls: 'chip-v' | 'chip-a' | 'chip-g' | 'chip-s';
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  providers: [],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class LoginComponent implements OnInit, AfterViewInit, OnDestroy {
  // ── Form ────────────────────────────────────────────────────
  loginForm: FormGroup;

  // ── UI state ────────────────────────────────────────────────
  hide = true;
  loading = false;
  success = false;

  // ── Data ────────────────────────────────────────────────────
  value = 'Clear me';
  text: string = '';
  loginData: any;
  currentIndex = 0;

  // ── Streams ─────────────────────────────────────────────────
  destroy = new Subject<void>();
  clickSubject = new Subject<void>();
  piiFields: any[] = [];

  // ── Carousel (model name background animation) ────────────────
  @ViewChild('modelCols', { static: false })
  modelColsRef!: ElementRef<HTMLDivElement>;

  @ViewChild('stageHeadline', { static: false })
  stageHeadlineRef?: ElementRef<HTMLDivElement>;

  private readonly MODELS: ModelEntry[] = [
    { name: 'llama3.2',     cls: 'chip-v' },
    { name: 'mistral',      cls: 'chip-s' },
    { name: 'gemma2:9b',    cls: 'chip-g' },
    { name: 'deepseek-r1',  cls: 'chip-v' },
    { name: 'phi4-mini',    cls: 'chip-s' },
    { name: 'qwen2.5',      cls: 'chip-a' },
    { name: 'llama3.1:70b', cls: 'chip-v' },
    { name: 'codellama',    cls: 'chip-g' },
    { name: 'mixtral:8x7b', cls: 'chip-s' },
    { name: 'nomic-embed',  cls: 'chip-a' },
    { name: 'llava:13b',    cls: 'chip-v' },
    { name: 'neural-chat',  cls: 'chip-s' },
    { name: 'dolphin-phi',  cls: 'chip-g' },
    { name: 'starling-lm',  cls: 'chip-a' },
    { name: 'orca-mini',    cls: 'chip-v' },
    { name: 'wizardlm2',    cls: 'chip-s' },
    { name: 'yi:34b',       cls: 'chip-g' },
    { name: 'solar:10.7b',  cls: 'chip-a' },
    { name: 'magicoder',    cls: 'chip-v' },
    { name: 'stablelm2',    cls: 'chip-s' },
    { name: 'gemma:7b',     cls: 'chip-g' },
    { name: 'nous-hermes',  cls: 'chip-a' },
    { name: 'openchat:3.5', cls: 'chip-v' },
    { name: 'tinyllama',    cls: 'chip-s' },
    { name: 'command-r',    cls: 'chip-v' },
    { name: 'dbrx',         cls: 'chip-a' },
    { name: 'vicuna:13b',   cls: 'chip-g' },
    { name: 'falcon:7b',    cls: 'chip-s' },
  ];

  private readonly COL_WIDTH = 130;
  // Enough chips to comfortably exceed the tallest possible stage
  // height, with margin so the loop point is never visible on screen.
  private readonly CHIPS_PER_SET = 20;
  // px/second the column scrolls — same for every column so the
  // *visual rhythm* is consistent; duration per column is then
  // DERIVED from this speed and that column's actual measured
  // content height, never guessed.
  private readonly PX_PER_SECOND = 14;

  private resizeObserver?: ResizeObserver;
  private rebuildTimer: any = null;
  private builtColumns: HTMLDivElement[] = [];

  constructor(
    private route: Router,
    private snackBar: MatSnackBar,
    private renderer: Renderer2,
    private zone: NgZone,
  ) {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required]),
    });
  }

  // ── Lifecycle ────────────────────────────────────────────────
  ngOnInit(): void {
    window.localStorage.clear();
    localStorage.setItem('logout-event', Math.random().toString());
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      const fontsReady = (document as any).fonts?.ready
        ? (document as any).fonts.ready
        : Promise.resolve();

      fontsReady.then(() => {
        this.zone.runOutsideAngular(() => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => this.buildCarousel());
          });
        });
      });
    }, 0);

    if (typeof ResizeObserver !== 'undefined' && this.modelColsRef) {
      this.resizeObserver = new ResizeObserver(() => {
        clearTimeout(this.rebuildTimer);
        this.rebuildTimer = setTimeout(() => this.buildCarousel(), 150);
      });
      const stageEl = this.modelColsRef.nativeElement.parentElement;
      if (stageEl) this.resizeObserver.observe(stageEl);
    }
  }

  ngOnDestroy(): void {
    this.destroy.next();
    this.destroy.complete();
    this.resizeObserver?.disconnect();
    clearTimeout(this.rebuildTimer);
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (!this.resizeObserver) {
      clearTimeout(this.rebuildTimer);
      this.rebuildTimer = setTimeout(() => this.buildCarousel(), 150);
    }
  }

  /**
   * Builds the scrolling Ollama model-name carousel.
   *
   * v3 fixes (this is the version that addresses the "keeps drifting
   * past the loop point and overlaps the bottom headline" bug):
   *
   *  1. MEASURED duration, not guessed. We build ONE pass of chips
   *     first, measure its real rendered height (`setH`), THEN set
   *     `animation-duration = setH / PX_PER_SECOND`. Because the
   *     keyframe always travels exactly `translateY(-setH)` (not a
   *     "-50%" guess), the loop point is now mathematically exact —
   *     it cannot drift, regardless of font metrics or chip count.
   *
   *  2. Uses `transform: translateY(-${setH}px)` as an explicit pixel
   *     value injected per-column (not a generic "-50%" in the
   *     shared CSS), because "-50%" only works if pass 1 and pass 2
   *     are PERFECTLY identical in height — any sub-pixel font
   *     rendering difference between the two passes causes exactly
   *     the slow drift visible in the screenshot.
   *
   *  3. Reserves BOTH a top exclusion zone (behind the brand
   *     watermark) and a bottom exclusion zone (above the
   *     "Run any model" headline), using the real measured height of
   *     the headline element instead of a hardcoded guess.
   */
  private buildCarousel(attempt = 0): void {
    const stageEl = this.modelColsRef?.nativeElement?.parentElement;
    const trackEl = this.modelColsRef?.nativeElement;
    if (!stageEl || !trackEl) {
      return;
    }

    const stageWidth = stageEl.offsetWidth;
    const stageHeight = stageEl.offsetHeight;

    if ((!stageWidth || !stageHeight) && attempt < 6) {
      requestAnimationFrame(() => this.buildCarousel(attempt + 1));
      return;
    }

    const W = stageWidth || 480;
    const H = stageHeight || 560;

    trackEl.innerHTML = '';
    this.builtColumns = [];

    const nCols = Math.max(3, Math.floor(W / this.COL_WIDTH));
    const colWidth = W / nCols;

    // Real measured zones, not guesses:
    const TOP_ZONE = 92;
    const headlineH = this.stageHeadlineRef?.nativeElement?.offsetHeight ?? 110;
    const BOTTOM_ZONE = headlineH + 56; // headline height + breathing room

    const usableHeight = Math.max(120, H - TOP_ZONE - BOTTOM_ZONE);

    // Sync the bottom fade mask to the SAME boundary the chip columns
    // stop at. This is the fix for the visible horizontal seam that
    // was cutting through the headline — previously the fade used a
    // hardcoded 130px guess that didn't match this computed zone.
    stageEl.style.setProperty('--fade-bot-offset', `${BOTTOM_ZONE}px`);

    for (let c = 0; c < nCols; c++) {
      const colWrap = document.createElement('div');
      colWrap.className = 'col-wrap';
      colWrap.style.position = 'absolute';
      colWrap.style.left = `${Math.round(c * colWidth)}px`;
      colWrap.style.width = `${Math.round(colWidth)}px`;
      colWrap.style.top = `${TOP_ZONE}px`;
      colWrap.style.height = `${usableHeight}px`;
      colWrap.style.overflow = 'hidden';

      const colInner = document.createElement('div');
      colInner.className = 'col-inner';
      // No CSS-driven animation yet — set after we measure height below.
      colInner.style.animationName = 'none';

      // Build ONE pass first so we can measure its true height.
      const chipsForCol: { name: string; cls: string }[] = [];
      for (let i = 0; i < this.CHIPS_PER_SET; i++) {
        const idx = (c * 5 + i) % this.MODELS.length;
        chipsForCol.push({
          name: this.MODELS[idx].name,
          cls: this.MODELS[idx].cls,
        });
      }

      chipsForCol.forEach((m) => {
        const chip = document.createElement('span');
        chip.className = `chip ${m.cls}`;
        chip.textContent = m.name;
        colInner.appendChild(chip);
      });

      colWrap.appendChild(colInner);
      trackEl.appendChild(colWrap);

      // Measure the real height of ONE pass now that it's in the DOM.
      const onePassHeight = colInner.scrollHeight;

      // Append a SECOND, byte-for-byte identical pass directly after,
      // by cloning the already-measured nodes — guarantees pass 1 and
      // pass 2 are pixel-identical (avoids the "-50%" drift bug).
      const clone = colInner.cloneNode(true) as HTMLDivElement;
      while (clone.firstChild) {
        colInner.appendChild(clone.firstChild);
      }

      // Now that both passes exist, compute the exact scroll distance
      // and the exact duration for a constant px/second speed.
      const duration = Math.max(8, onePassHeight / this.PX_PER_SECOND);
      const delay = -((duration / nCols) * c); // stagger columns

      colInner.style.setProperty('--scroll-distance', `-${onePassHeight}px`);
      colInner.style.setProperty('--dur', `${duration}s`);
      colInner.style.animationDelay = `${delay}s`;
      colInner.style.animationName = 'oc-scroll-up';
      colInner.style.animationDuration = `${duration}s`;
      colInner.style.animationTimingFunction = 'linear';
      colInner.style.animationIterationCount = 'infinite';

      this.builtColumns.push(colInner);
    }
  }

  // ── Public handlers ──────────────────────────────────────────

  /** Clears both fields and resets UI state (bound to Reset button). */
  clear(): void {
    this.loginForm.reset();
    this.loginForm.markAsPristine();
    this.loginForm.markAsUntouched();
    this.loading = false;
    this.success = false;
  }

  /** Called by (ngSubmit). */
  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.staticLogin();
  }

  // ── Login flow ───────────────────────────────────────────────

  executeLogin(): void {
    // this.model.password = this.loginForm.controls['password'].value;
    // this.model.userName = this.loginForm.controls['email'].value;
  }

  loginUpdate(): void {
    const page = '/' + '';
    localStorage.setItem('status', 'active');
    this.route.navigate([page]);
  }

  openSnackBar(message: string, action: string, className: string): void {
    this.snackBar.open(message, action, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'end',
      panelClass: [className],
    });
  }

  staticLogin(): void {
    if (
      (this.loginForm.controls['email'].value === 'admin@gmail.com' &&
        this.loginForm.controls['password'].value === 'abcd!234') ||
      (this.loginForm.controls['email'].value === 'solutionuser@gmail.com' &&
        this.loginForm.controls['password'].value === 'abcd!234')
    ) {
      this.loading = true;
      setTimeout(() => {
        this.loading = false;
        this.success = true;

        localStorage.setItem(
          'currentuser',
          JSON.stringify(this.loginForm.controls['email'].value),
        );

        setTimeout(() => {
          this.route.navigate(['/streaming-chat/new']);
        }, 900);
      }, 1200);
    } else {
      this.openSnackBar('Invalid UserName and Password', '', 'fail-snackbar');
    }
  }
}