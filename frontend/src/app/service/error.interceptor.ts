import { Injectable } from "@angular/core";
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse,
} from "@angular/common/http";
import { catchError, Observable, throwError } from "rxjs";
import { Router } from "@angular/router";

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  constructor(private router: Router) {}

  intercept(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        const statusCodeData = [
          { code: 400, msg: "Bad Request" },
          { code: 403, msg: "Forbidden" },
          { code: 401, msg: "Unauthorized" },
          { code: 404, msg: "Not Found" },
          { code: 415, msg: "Unsupported Media Type" },
          { code: 500, msg: "Internal Server Error" },
          { code: 504, msg: "Gateway Timeout" },
        ];

        // Handle network error
        if (error.status === 0) {
          return throwError(() => ({
            code: error.status,
            msg: "Network Error",
          }));
        }

        if (error.status === 401) {
          const errorObj: any = error;
          errorObj["code"] = error.status;
          return throwError(() => errorObj);
        }
        if (error.status === 403 || error.status === 401) {
          this.router.navigate(["/auth/login"]);
        }

        // Find the error message based on the status code
        const errorResponse = statusCodeData.find(
          (status) => status.code === error.status
        );
        if (errorResponse) {
          return throwError(() => ({
            code: errorResponse.code,
            msg: errorResponse.msg,
          }));
        }

        // Fallback for unexpected errors
        return throwError(() => ({
          code: error.status,
          msg: error.message || "An unexpected error occurred",
        }));
      })
    );
  }
}
