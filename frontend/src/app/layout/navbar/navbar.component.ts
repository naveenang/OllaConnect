import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  OnInit,
  OnDestroy,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { DemoMaterialModule } from '../../materialimports/demo-material-module';
import { Subject } from 'rxjs';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [DemoMaterialModule, CommonModule, RouterOutlet],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent implements OnInit, OnDestroy {
  selectedSubmenus: any = [];
  menus: any[] = [
    {
      label: 'Chat Assistant',
      icon: 'chat',
      subMenus: [{ label: 'Chat', link: '/streaming-chat/new' }],
    },
    {
      label: 'Document Assistant',
      icon: 'description',
      subMenus: [{ label: 'Document Assistant', link: '/document-assistant' }],
    },
    {
      label: 'Resume Assistant',
      icon: 'person_search',
      subMenus: [{ label: 'Resume Assistant', link: '/resume-parser' }],
    },
  ];

  loginresponse: any = {};
  usermodel: any = {};

  highLightButton = false;
  activeMenuIndex: number | null = null;
  sideNavOpened = true;
  landingpage = '';
  destroy$ = new Subject<void>();
  @ViewChild('navbarContent') navbarContent!: ElementRef;
  condition: boolean = false;
  routeExists: boolean = false;
  destroy = new Subject<void>();
  firstName = '';
  userName = '';
  userModelDetails: any;
  solutions: any[] = [];
  userRoles: string[] = [];
  storedSolutionName: any = '';
  isAtStart = true;
  isAtEnd = false;
  isSidebarCollapsed = false;
  constructor(public router: Router) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.restoreActiveMenuFromUrl();
      }
    });
  }

  ngOnInit(): void {
    this.restoreActiveMenuFromUrl();
  }

  private restoreActiveMenuFromUrl(): void {
    const currentUrl = this.router.url;
    for (let i = 0; i < this.menus.length; i++) {
      const menu = this.menus[i];
      if (menu.subMenus?.some((s: any) => currentUrl.startsWith(s.link))) {
        this.activeMenuIndex = i;
        this.selectedSubmenus = menu.subMenus;
        const matchedSub = menu.subMenus.find((s: any) =>
          currentUrl.startsWith(s.link),
        );
        if (matchedSub) {
          localStorage.setItem('activeSubMenu', matchedSub.link);
        }
        localStorage.setItem('activeindex', i.toString());
        return;
      }
    }
  }

  updateSubMenu(index: number): void {
    const selectedMenuData = this.menus[index];
    if (selectedMenuData.subMenus && selectedMenuData.subMenus?.length > 0) {
      this.selectedSubmenus = selectedMenuData.subMenus;
    }
  }

  updateList(url: string) {
    localStorage.setItem('activeSubMenu', url);
    this.router.navigate([url]);
  }

  onLogout(e: Event) {
    e.preventDefault();
    localStorage.removeItem('isLoggedin');
    localStorage.removeItem('user');
    this.router.navigate(['auth/login']);
  }

  isActive(link: string): boolean {
    const activeSubMenuUrl: string =
      localStorage.getItem('activeSubMenu') || '';
    if (activeSubMenuUrl && activeSubMenuUrl == link) {
      return true;
    }

    return false;
  }

  isSubMenuActive(menu: any): boolean {
    if (!menu.subMenus) return false;
    return menu.subMenus.some((submenu: any) =>
      this.router.isActive(submenu.link, true),
    );
  }

  toggleSubmenu(index: number): void {
    this.activeMenuIndex = index;
    const selectedMenuData = this.menus[this.activeMenuIndex];

    if (selectedMenuData.subMenus && selectedMenuData.subMenus?.length > 0) {
      this.selectedSubmenus = selectedMenuData.subMenus;
      localStorage.setItem('activeindex', index?.toString() || '');
      localStorage.setItem(
        'activeSubMenu',
        selectedMenuData.subMenus[0].link || '',
      );
      this.router.navigate([selectedMenuData.subMenus[0].link]);
    } else {
      this.selectedSubmenus = [];
    }
  }

  ngAfterViewInit() {
    this.checkScroll();
  }

  scrollLeft(): void {
    this.navbarContent.nativeElement.scrollTo({
      left: this.navbarContent?.nativeElement?.scrollLeft - 200,
      behavior: 'smooth',
    });
    setTimeout(() => this.checkScroll(), 300);
  }

  scrollRight(): void {
    this.navbarContent.nativeElement.scrollTo({
      left: this.navbarContent?.nativeElement?.scrollLeft + 200,
      behavior: 'smooth',
    });
    setTimeout(() => this.checkScroll(), 300);
  }
  checkScroll() {
    const el = this.navbarContent?.nativeElement;
    this.isAtStart = el?.scrollLeft === 0;
    this.isAtEnd = el?.scrollLeft + el?.clientWidth >= el?.scrollWidth;
  }

  isDropdownOpen = false;
  getUserInitial(): string {
    let name = this.firstName;
    if (!this.firstName) {
      name = this.userName;
    }
    return name
      .split(' ')
      .map((name: any) => name.charAt(0).toUpperCase())
      .join('');
  }
  toggleDropdown(): void {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  isActiveSubMenuLabel(): string {
    if (!this.selectedSubmenus) return '';

    // Finds the submenu object where the link matches the current active state
    const activeSub = this.selectedSubmenus.find((sub: any) =>
      this.isActive(sub.link),
    );
    return activeSub ? activeSub.label : '';
  }

  @HostListener('window:beforeunload')
  ngOnDestroy(): void {
    localStorage.setItem('reloaded', 'true');
    localStorage.setItem('activeindex', this.activeMenuIndex?.toString() || '');
    this.destroy$.next();
    this.destroy$.complete();
  }
}
