import { Injectable } from "@angular/core";
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpClient,
} from "@angular/common/http";
import { catchError, Observable, throwError } from "rxjs";
import { Router } from "@angular/router";
import { SnackbarService } from "./snackbar.service";

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  token: string | null = null;
  refreshToken: string | null = null;
  constructor(private http: HttpClient, private route: Router,
    private snackBar:SnackbarService
  ) {}
  intercept(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    this.token = localStorage.getItem("token");
    this.refreshToken = localStorage.getItem("refreshToken");

    if (this.token) {
      let authReq = request;

      authReq = authReq.clone({
        headers: request.headers.set("Authorization", "Bearer " + this.token),
      });

      return next.handle(authReq).pipe(
        catchError((error: any) => {
          if (error.status === 403) {
            this.logout(); // perform logout logic
            return throwError(() => error); // make sure an Observable is always returned
          } else {
            return throwError(() => error);
          }
        })
      );
    }

    // If no token, proceed with the original request
    return next.handle(request);
  }
  logout(): void {
    //   const userId = JSON.parse(
    //     localStorage.getItem("currentuser") || "{}"
    //   )?.userId;
    //   localStorage.removeItem("isLoggedin");
    //   localStorage.removeItem("user");
    //   this.http
    //     .post(environment.usermanagementservice + "adminService/logout", userId)
    //     .subscribe((result: any) => {
    //       const loginResponse = result;
    //       if (loginResponse.message === "success") {
    //         localStorage.clear();
    //         localStorage.setItem("logout-event", Math.random().toString());
    //         this.route.navigate(["/auth/login"]);
    //       }
    //     });
    // }
    this.snackBar.info("Token Expired");
    this.route.navigate(["/auth/login"]);
    localStorage.clear();
  }
}
