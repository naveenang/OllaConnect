import { effect, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SubmenuToggleService {

  hideIngestionSubmenus = signal<boolean>(false);

  constructor() {
    const storedValue = localStorage.getItem('isSubmenuHide');
    if (storedValue) {
      this.hideIngestionSubmenus.set(storedValue === "true");
    }

    effect(() => {
      localStorage.setItem('isSubmenuHide', String(this.hideIngestionSubmenus()));
    });
  }
}
