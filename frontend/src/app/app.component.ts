import { HttpClient } from '@angular/common/http';
import { Router, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { debounceTime, fromEvent, Subject, takeUntil } from 'rxjs';
import { DemoMaterialModule } from './materialimports/demo-material-module';
import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ToasterComponent } from './shared/toaster/toaster.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, DemoMaterialModule, ToasterComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'OllaConnect';
  static API_URL: string;
  windowWidth: number | undefined;
  destroy$ = new Subject<void>();
  connectionStatusMessage = '';
  connectionStatus: string = navigator.onLine ? 'online' : 'offline';

  usermodel: any = {};

  constructor(
    private router: Router,
    private http: HttpClient,
    private dialog: MatDialog,
  ) {
    if (environment.isDocker == false) {
      this.http.get('./assets/config.json').subscribe((urls: any) => {
        environment.apiUrl = urls.apiUrl;
      });
    }

    fromEvent(window, 'resize')
      .pipe(debounceTime(5000))
      .subscribe(() => {
        this.windowWidth = window.innerWidth;
      });

    fromEvent(window, 'online')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.connectionStatusMessage = 'Back to online (LAN connection)';
        this.connectionStatus = 'online';
      });

    fromEvent(window, 'offline')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.connectionStatusMessage =
          'Connection lost! You are not connected to the internet';
        this.connectionStatus = 'offline';
      });
  }

  ngOnInit() {
    window.addEventListener('storage', this.onStorageChange.bind(this));
    this.resetIdleTimeout();
  }

  ngOnDestroy() {
    window.removeEventListener('storage', this.onStorageChange.bind(this));
  }

  onStorageChange(event: StorageEvent) {
    if (event.key === 'logout-event') {
      this.router.navigate(['/auth/login']);
    }
  }

  @HostListener('window:message', ['$event'])
  onMesaage(e: any) {
    localStorage.setItem('loginData', JSON.stringify(e.data));
  }

  idleTimeout: any;
  idleDuration = 6000000;

  @HostListener('window:mousemove')
  @HostListener('window:keyup')
  resetIdleTimeout() {
    clearTimeout(this.idleTimeout);
    this.idleTimeout = setTimeout(() => {
      const currentUser = localStorage.getItem('currentuser');
      if (!currentUser) {
        console.log('No current user found, skipping idle timeout reset.');
        return;
      }
      let usermodel: any = null;
      try {
        usermodel = currentUser ? JSON.parse(currentUser) : null;
      } catch (e) {
        console.error('Invalid JSON in currentuser:', e);
      }

      Object.keys(localStorage).forEach((key) => {
        localStorage.removeItem(key);
      });

      this.dialog.closeAll();
      this.router.navigate(['/auth/login']);
    }, this.idleDuration);
  }

  logout() {}
}
