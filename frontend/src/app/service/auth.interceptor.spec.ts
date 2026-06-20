import { TestBed } from '@angular/core/testing';

import { AuthInterceptor } from './auth.interceptor';
import { HttpRequest, HttpHandler, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';

describe('AuthInterceptor', () => {
  let interceptor: AuthInterceptor;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthInterceptor
      ]
    });
    interceptor = TestBed.inject(AuthInterceptor);
  });

  afterEach(() => {
    localStorage.removeItem('token'); // Clean up after each test
  });

  it('should be created', () => {
    const interceptor: AuthInterceptor = TestBed.inject(AuthInterceptor);
    expect(interceptor).toBeTruthy();
  });

  it('should add Authorization header when token is present', () => {
    localStorage.setItem('token', 'test-token');

    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: (req: HttpRequest<any>): Observable<HttpEvent<any>> => {
        // Check if the Authorization header is set correctly
        expect(req.headers.has('Authorization')).toBeTrue();
        expect(req.headers.get('Authorization')).toBe('Bearer test-token');
        return of(new HttpResponse({ status: 200 }));
      }
    };

    interceptor.intercept(request, next).subscribe();
  });

  it('should not add Authorization header when token is absent', () => {
    const request = new HttpRequest('GET', '/test-url');
    const next: HttpHandler = {
      handle: (req: HttpRequest<any>): Observable<HttpEvent<any>> => {
        // Check that the Authorization header is not set
        expect(req.headers.has('Authorization')).toBeFalse();
        return of(new HttpResponse({ status: 200 }));
      }
    };

    interceptor.intercept(request, next).subscribe();
  });
});
