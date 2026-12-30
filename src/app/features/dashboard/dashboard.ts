import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FamilyMembersService } from '../../core/services/family-members.service';

interface DashboardStatistic {
  label: string;
  value: string;
  detail: string;
  icon: string;
}

interface DashboardActivity {
  initials: string;
  name: string;
  action: string;
  time: string;
}

interface PendingRequest {
  name: string;
  relation: string;
  initials: string;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private readonly familyService = inject(FamilyMembersService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  protected familyName = '';
  protected familyDescription = '';

  protected statistics: DashboardStatistic[] = [];
  protected recentActivity: DashboardActivity[] = [];
  protected pendingRequests: PendingRequest[] = [];

  ngOnInit(): void {
    this.loadDashboard();
  }

  private loadDashboard(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.familyService
      .getFamilyData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          const members = data.members;

          this.familyName = data.familyName;
          this.familyDescription = data.familyDescription;

          const pendingMembers = members.filter((member) => member.status === 'Pending');

          this.statistics = [
            {
              label: 'Family Members',
              value: String(members.length),
              detail: 'Across all generations',
              icon: 'family',
            },
            {
              label: 'Generations',
              value: String(data.statistics.generations),
              detail: 'Your family history',
              icon: 'generations',
            },
            {
              label: 'Pending Requests',
              value: String(pendingMembers.length),
              detail: 'Awaiting approval',
              icon: 'pending',
            },
            {
              label: 'Family Branches',
              value: String(data.statistics.familyBranches),
              detail: 'Connected branches',
              icon: 'branches',
            },
          ];

          const membersById = new Map(members.map((member) => [member.id, member]));

          this.recentActivity = data.recentActivity.map((activity) => {
            const member = membersById.get(activity.memberId);

            return {
              initials: member?.initials ?? '?',
              name: member?.name ?? 'Family member',
              action: activity.action,
              time: activity.time,
            };
          });

          this.pendingRequests = pendingMembers.map((member) => ({
            name: member.name,
            relation: `Proposed relation: ${member.relation}`,
            initials: member.initials,
          }));

          this.isLoading.set(false);
        },
        error: () => {
          this.errorMessage.set('Unable to load dashboard data. Please try again.');
          this.isLoading.set(false);
        },
      });
  }
}
