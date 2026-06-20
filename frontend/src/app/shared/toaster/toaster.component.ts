import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Toast, ToasterService } from '../../service/toaster.service';

@Component({
  selector: 'app-toaster',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toaster.component.html',
  styleUrl: './toaster.component.scss',
})
export class ToasterComponent {
  toasts: Toast[] = [];

  constructor(private toaster: ToasterService) {
    this.toaster.toasts$.subscribe((t) => (this.toasts = t));
  }

  remove(id: number) {
    this.toaster.remove(id);
  }
}
