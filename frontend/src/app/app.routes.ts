import { Routes } from '@angular/router';
import { AuthService } from './auth/auth.service';

export const routes: Routes = [
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
    title: 'Login - OllaConnect',
  },
  {
    path: '',
    loadComponent: () =>
      import('./layout/base/base.component').then((m) => m.BaseComponent),
    canActivate: [AuthService],
    children: [
      {
        path: '',
        redirectTo: localStorage.getItem('landingpage') || '/auth/login',
        pathMatch: 'full',
      },
      {
        path: 'streaming-chat/new',
        loadComponent: () =>
          import('./features/chatbot/chatbot.component').then(
            (m) => m.ChatbotComponent,
          ),
        title: 'Chat - AI Assistant',
      },
      {
        path: 'document-assistant',
        loadComponent: () =>
          import('./features/document/document.component').then(
            (m) => m.DocumentComponent,
          ),
        title: 'Document Assistant - AI Document',
      },
      {
        path: 'resume-parser',
        loadComponent: () =>
          import('./features/resume/resume.component').then(
            (m) => m.ResumeComponent,
          ),
        title: 'Resume Parser - AI Recruiter',
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/page-not-found/page-not-found.component').then(
            (m) => m.PageNotFoundComponent,
          ),
        title: 'Page Not Found',
      },
    ],
  },
  {
    path: '',
    redirectTo: 'auth/login',
    pathMatch: 'full',
  },
];
