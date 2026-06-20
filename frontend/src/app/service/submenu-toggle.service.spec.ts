import { TestBed } from '@angular/core/testing';

import { SubmenuToggleService } from './submenu-toggle.service';

describe('SubmenuToggleService', () => {
  let service: SubmenuToggleService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SubmenuToggleService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
