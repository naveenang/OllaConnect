import { TestBed } from '@angular/core/testing';

import { SnackbarService } from './snackbar.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations'; // Import this module

describe('SnackbarService', () => {
  let service: SnackbarService;
  let snackBar: MatSnackBar
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [BrowserAnimationsModule]
    });
    service = TestBed.inject(SnackbarService);
    snackBar = TestBed.inject(MatSnackBar)
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should open a snackbar with error message', () => {
    const mockMessage = 'Error !';
    spyOn(snackBar, 'open')
    service.error(mockMessage)
    expect(snackBar.open).toHaveBeenCalledWith(mockMessage, undefined, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'right',
      panelClass: ['snackbar-error'],
    });
  })

  it('should open a snackbar with success message', () => {
    const mockMessage = 'Success !';
    spyOn(snackBar, 'open')
    service.success(mockMessage);
    expect(snackBar.open).toHaveBeenCalledWith(mockMessage, undefined, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'right',
      panelClass: ['snackbar-success'],
    });
  });

  it('should open a snackbar with info message', () => {
    const mockMessage = 'Info !';
    spyOn(snackBar, 'open')
    service.info(mockMessage);
    expect(snackBar.open).toHaveBeenCalledWith(mockMessage, undefined, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'right',
      panelClass: ['snackbar-info'],
    });
  });

  it('should open a snackbar with custom action and class', () => {
    const mockMessage = 'Custome Message !';
    const action = 'Undo';
    const className = 'custom-class';
    spyOn(snackBar, 'open')
    service.openSnackBar(mockMessage, action, className);
    expect(snackBar.open).toHaveBeenCalledWith(mockMessage, action, {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'end',
      panelClass: [className],
    });
  });

});
