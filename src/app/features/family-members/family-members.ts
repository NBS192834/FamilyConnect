import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FamilyMember, FamilyMembersService } from '../../core/services/family-members.service';

@Component({
  selector: 'app-family-members',
  imports: [FormsModule, RouterLink],
  templateUrl: './family-members.html',
  styleUrl: './family-members.scss',
})
export class FamilyMembers implements OnInit {
  private readonly familyService = inject(FamilyMembersService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly members = signal<FamilyMember[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  protected searchTerm = '';
  protected selectedRelation = 'All';
  protected showAddForm = false;

  protected newMemberName = '';
  protected newMemberEmail = '';
  protected newMemberRelation = 'Other';

  protected readonly relations = [
    'All',
    'Father',
    'Mother',
    'Brother',
    'Sister',
    'Spouse',
    'Son',
    'Daughter',
    'Grandfather',
    'Grandmother',
    'Uncle',
    'Aunt',
    'Cousin',
    'Nephew',
    'Niece',
    'Other',
  ];

  ngOnInit(): void {
    this.loadMembers();
  }

  protected loadMembers(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.familyService
      .getMembers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (members) => {
          this.members.set(members);
          this.isLoading.set(false);
        },
        error: () => {
          this.errorMessage.set('Unable to load family members. Please try again.');
          this.isLoading.set(false);
        },
      });
  }

  protected get filteredMembers(): FamilyMember[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.members().filter((member) => {
      const matchesSearch =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);

      const matchesRelation =
        this.selectedRelation === 'All' || member.relation === this.selectedRelation;

      return matchesSearch && matchesRelation;
    });
  }

  protected get activeCount(): number {
    return this.members().filter((member) => member.status === 'Active').length;
  }

  protected get pendingCount(): number {
    return this.members().filter((member) => member.status === 'Pending').length;
  }

  protected addMember(): void {
    const name = this.newMemberName.trim();
    const email = this.newMemberEmail.trim();

    if (!name || !email) {
      return;
    }

    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');

    const newMember: FamilyMember = {
      id: Math.max(0, ...this.members().map((member) => member.id)) + 1,
      name,
      email,
      phone: '',
      relation: this.newMemberRelation,
      status: 'Pending',
      gender: '',
      dateOfBirth: '',
      joinedAt: '',
      address: '',
      initials,
      bio: '',
      privacy: 'Family',
      occupation: '',
      deathDate: null,
      parentIds: [],
      spouseIds: [],
      siblingIds: [],
      childrenIds: [],
    };

    this.members.update((members) => [newMember, ...members]);

    this.newMemberName = '';
    this.newMemberEmail = '';
    this.newMemberRelation = 'Other';
    this.searchTerm = '';
    this.selectedRelation = 'All';
    this.showAddForm = false;
  }

  protected cancelAdd(): void {
    this.showAddForm = false;
    this.newMemberName = '';
    this.newMemberEmail = '';
    this.newMemberRelation = 'Other';
  }
}
