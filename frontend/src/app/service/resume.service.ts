import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

// ── Matches ResumeData entity ─────────────────────────────────────────────────
export interface ResumeData {
  id: number;
  fileName: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  totalExperience: string;
  summary: string;
  rawText: string;
  skills: string; // comma-separated string from DB
  skillList: string[]; // @Transient helper
  experienceJson: string;
  educationJson: string;
  createdAt: string;
}

// ── POST /parse response = ResumeData ─────────────────────────────────────────
export type ParseResumeResponse = ResumeData;

// ── POST /analyze ─────────────────────────────────────────────────────────────
export interface AnalyzeResumeResponse {
  fileName: string;
  summary: string;
  message: string;
}

// ── POST /{id}/match-job ──────────────────────────────────────────────────────
export interface JobDescriptionRequest {
  jobDescription: string;
}

export interface SkillMatchResult {
  resumeId: number;
  candidateName: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendation: string;
  fitLevel: 'Strong Fit' | 'Partial Fit' | 'Low Fit';
}

// ── GET /{id}/suggest-skills ──────────────────────────────────────────────────
export interface CareerSuggestions {
  resumeId: number;
  candidateName: string;
  suggestedSkills: string[];
  suggestedRoles: string[];
  careerPath: string;
  certifications: string[];
}

@Injectable({ providedIn: 'root' })
export class ResumeService {
  private readonly base = `${environment.apiUrl}resume`;

  constructor(private http: HttpClient) {}

  // POST /analyze — quick summary (vision)
  analyzeResume(file: File): Observable<AnalyzeResumeResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<AnalyzeResumeResponse>(`${this.base}/analyze`, form);
  }

  // POST /parse — full structured parse + save to DB
  parseResume(file: File): Observable<ParseResumeResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ParseResumeResponse>(`${this.base}/parse`, form);
  }

  // POST /{id}/match-job
  matchJob(id: number, jobDescription: string): Observable<SkillMatchResult> {
    return this.http.post<SkillMatchResult>(`${this.base}/${id}/match-job`, {
      jobDescription,
    } as JobDescriptionRequest);
  }

  // GET /{id}/suggest-skills
  suggestSkills(id: number): Observable<CareerSuggestions> {
    return this.http.get<CareerSuggestions>(
      `${this.base}/${id}/suggest-skills`,
    );
  }

  // GET /search/skills?skills=Java,Python&minimumMatches=2
  searchBySkills(
    skills: string[],
    minimumMatches: number = 1,
  ): Observable<ResumeData[]> {
    const params = new HttpParams()
      .set('skills', skills.join(','))
      .set('minimumMatches', minimumMatches.toString());
    return this.http.get<ResumeData[]>(`${this.base}/search/skills`, {
      params,
    });
  }

  // GET /search/experience?minExperience=3&role=Java
  searchByExperience(
    minExperience: string,
    role?: string,
  ): Observable<ResumeData[]> {
    let params = new HttpParams().set('minExperience', minExperience);
    if (role) params = params.set('role', role);
    return this.http.get<ResumeData[]>(`${this.base}/search/experience`, {
      params,
    });
  }

  // GET /
  getAllResumes(): Observable<ResumeData[]> {
    return this.http.get<ResumeData[]>(this.base);
  }

  // GET /{id}
  getResumeById(id: number): Observable<ResumeData> {
    return this.http.get<ResumeData>(`${this.base}/${id}`);
  }

  // DELETE /{id}
  deleteResume(id: number): Observable<{ message: string; id: string }> {
    return this.http.delete<{ message: string; id: string }>(
      `${this.base}/${id}`,
    );
  }

  // GET /health
  health(): Observable<{ status: string; service: string }> {
    return this.http.get<{ status: string; service: string }>(
      `${this.base}/health`,
    );
  }
}
