import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

@Injectable({
  providedIn: 'root'
})


export class ToasterService {

  private toasts: Toast[] = [];
  private toastSubject = new BehaviorSubject<Toast[]>([]);

  toasts$ = this.toastSubject.asObservable();

  private idCounter = 0;

  show(message: string, type: 'success' | 'error' | 'info' = 'info') {
    const toast: Toast = {
      id: ++this.idCounter,
      message,
      type
    };

    this.toasts.push(toast);
    this.toastSubject.next([...this.toasts]);

    // auto remove after 3s
    setTimeout(() => this.remove(toast.id), 3000);
  }

  success(msg: string) {
    this.show(msg, 'success');
  }

  error(msg: string) {
    this.show(msg, 'error');
  }

  info(msg: string) {
    this.show(msg, 'info');
  }

  remove(id: number) {
    this.toasts = this.toasts.filter(t => t.id !== id);
    this.toastSubject.next([...this.toasts]);
  }
}
