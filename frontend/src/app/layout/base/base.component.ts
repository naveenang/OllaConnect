import {
  RouteConfigLoadEnd,
  RouteConfigLoadStart,
  Router,
  RouterModule,
} from '@angular/router';
import { NavbarComponent } from '../navbar/navbar.component';
import { CommonModule } from '@angular/common';
import { DemoMaterialModule } from '../../materialimports/demo-material-module';
import { SpinnerService } from '../../service/spinner.service';
import { Component, ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-base',
  standalone: true,
  imports: [DemoMaterialModule, CommonModule, RouterModule, NavbarComponent],
  templateUrl: './base.component.html',
  styleUrl: './base.component.scss',
})
export class BaseComponent {
  isLoading = false;

  constructor(
    private router: Router,
    public spinner: SpinnerService,
    private cdRef: ChangeDetectorRef,
  ) {
    router.events.forEach((event) => {
      if (event instanceof RouteConfigLoadStart) {
        this.spinner.show();
      } else if (event instanceof RouteConfigLoadEnd) {
        this.spinner.hide();
      }
      this.cdRef.detectChanges();
    });
  }
}
