import { TestBed } from '@angular/core/testing';

import { ErrorInterceptor } from './error.interceptor';
import { HttpErrorResponse, HttpHandler, HttpRequest } from '@angular/common/http';
import { throwError } from 'rxjs';

describe('ErrorInterceptor', () => {
  let interceptor: ErrorInterceptor
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ErrorInterceptor
      ]
    });
    interceptor = TestBed.inject(ErrorInterceptor)
  });

  it('should be created', () => {
    expect(interceptor).toBeTruthy();
  });

  it('should handle 400 Bad Request error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 400 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 400 error'),
      error: (error) => {
        expect(error.code).toBe(400);
        expect(error.msg).toBe('Bad Request');
      }
    });
  });

  it('should handle 403 Forbidden error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 403 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 403 error'),
      error: (error) => {
        expect(error.code).toBe(403);
        expect(error.msg).toBe('Forbidden');
      }
    });
  });

  it('should handle 404 Not Found error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 404 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 404 error'),
      error: (error) => {
        expect(error.code).toBe(404);
        expect(error.msg).toBe('Not Found');
      }
    });
  });

  it('should handle 415 Unsupported Media Type error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 415 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 415 error'),
      error: (error) => {
        expect(error.code).toBe(415);
        expect(error.msg).toBe('Unsupported Media Type');
      }
    });
  });

  it('should handle 500 Internal Server Error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 500 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 500 error'),
      error: (error) => {
        expect(error.code).toBe(500);
        expect(error.msg).toBe('Internal Server Error');
      }
    });
  });

  it('should handle 504 Gateway Timeout error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 504 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a 504 error'),
      error: (error) => {
        expect(error.code).toBe(504);
        expect(error.msg).toBe('Gateway Timedout');
      }
    });
  });

  it('should handle network error', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: () => throwError(() => new HttpErrorResponse({ status: 0 }))
    };

    interceptor.intercept(request, next).subscribe({
      next: () => fail('should have failed with a network error'),
      error: (error) => {
        expect(error.code).toBe(0);
        expect(error.msg).toBe('Network Error');
      }
    });
  });
});
