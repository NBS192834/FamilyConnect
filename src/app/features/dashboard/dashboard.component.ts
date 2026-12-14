import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly metrics = [
    { label: 'Family members', value: '128', note: 'Across your family hub', icon: '♧' },
    { label: 'Family trees', value: '3', note: 'Shared family branches', icon: '⑂' },
    { label: 'Moderators', value: '2', note: 'Helping preserve your history', icon: '♙' },
    { label: 'Pending requests', value: '5', note: 'Waiting for owner review', icon: '✓' },
  ];
  protected readonly activities = [
    { initials: 'RK', person: 'Ravi Kumar', action: 'suggested an update to', target: 'Member profile', time: 'Today, 10:42 AM', tone: 'blue' },
    { initials: 'SP', person: 'Sita Prasad', action: 'requested access to', target: 'Main family tree', time: 'Today, 9:15 AM', tone: 'gold' },
    { initials: 'AM', person: 'Anita Meena', action: 'was added to', target: 'Family directory', time: 'Yesterday', tone: 'green' },
  ];
}
