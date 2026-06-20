import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({
  providedIn: 'root'
})
export class SnackbarService {

  constructor(private snackBar: MatSnackBar) { }

  error(message: string) {
    return this.snackBar.open(message, undefined, {

      duration: 3000,
      verticalPosition: "top",
      horizontalPosition: "right",
      panelClass: ['snackbar-error'],
    });
  }

  success(message: string) {
    return this.snackBar.open(message, undefined, {
      duration: 3000,
      verticalPosition: "top",
      horizontalPosition: "right",
      panelClass: ['snackbar-success']
    });
  }

  info(message: string) {
    return this.snackBar.open(message, undefined, {
      duration: 3000,
      verticalPosition: "top",
      horizontalPosition: "right", panelClass: ['snackbar-info']
    });
  }

  openSnackBar(message: string, action: string, className: string) {
    this.snackBar.open(message, action, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'end',
      panelClass: [className],
    });
  }
}
