import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';

@Injectable({
  providedIn: 'root'
})
export class SpinnerService {
  public _loading = new BehaviorSubject(false);
  public readonly loading = this._loading.asObservable();
  constructor() { }

  show() {
    let val: boolean = true;
    this._loading.next(val);
  }
  hide() {
    let val: boolean = false;
    this._loading.next(val);
  }
}
