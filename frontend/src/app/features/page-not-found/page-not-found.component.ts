import { Component } from '@angular/core';
import { DemoMaterialModule } from '../../materialimports/demo-material-module';

@Component({
  selector: 'app-page-not-found',
  standalone: true,
  imports: [DemoMaterialModule],
  templateUrl: './page-not-found.component.html',
  styleUrl: './page-not-found.component.scss',
})
export class PageNotFoundComponent {}
