import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem { label: string; route: string; icon: string; }

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly isDarkTheme = signal(false);
  protected readonly isMobileNavOpen = signal(false);

  protected readonly workspaceNav: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '⌂' },
    { label: 'Family Hub', route: '/family-hub', icon: '✿' },
    { label: 'Family Members', route: '/members', icon: '♧' },
    { label: 'Family Trees', route: '/trees', icon: '⑂' },
  ];

  protected readonly managementNav: NavItem[] = [
    { label: 'Access & Invitations', route: '/access', icon: '✉' },
    { label: 'Moderators', route: '/moderators', icon: '♙' },
    { label: 'Approval Requests', route: '/approvals', icon: '✓' },
    { label: 'Activity History', route: '/activity', icon: '◷' },
  ];

  protected toggleTheme(): void { this.isDarkTheme.update((value) => !value); }
  protected toggleMobileNav(): void { this.isMobileNavOpen.update((value) => !value); }
  protected closeMobileNav(): void { this.isMobileNavOpen.set(false); }
}
