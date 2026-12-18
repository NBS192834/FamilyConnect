import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  FamilyData,
  FamilyMember,
  FamilyMembersService
} from '../../core/services/family-members.service';

@Component({
  selector: 'app-family-tree',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './family-tree.html',
  styleUrl: './family-tree.scss',
})
export class FamilyTree implements OnInit {
  private readonly familyService = inject(FamilyMembersService);

  protected readonly familyName = signal('Narem');
  protected readonly currentUserId = signal<number | null>(null);
  protected readonly members = signal<FamilyMember[]>([]);
  protected readonly currentMember = signal<FamilyMember | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  ngOnInit(): void {
    this.familyService.getFamilyData().subscribe({
      next: (data: FamilyData) => this.buildTree(data),
      error: () => {
        this.errorMessage.set('Unable to load the family tree. Please try again.');
        this.isLoading.set(false);
      }
    });
  }

  private buildTree(data: FamilyData): void {
    this.members.set(data.members ?? []);
    this.familyName.set((data.familyName || 'Narem').replace(/\s+Family$/i, ''));
    this.currentUserId.set(data.currentUserId ?? null);

    const current = data.members.find(
      member => member.id === data.currentUserId
    );

    if (!current) {
      this.errorMessage.set('Current family member could not be identified.');
      this.isLoading.set(false);
      return;
    }

    this.currentMember.set(current);
    this.isLoading.set(false);
  }

  protected member(id: number): FamilyMember | undefined {
    return this.members().find(person => person.id === id);
  }

  protected relationToCurrent(member: FamilyMember): string {
    const current = this.currentMember();

    if (!current) return member.relation;
    if (member.id === current.id) return 'Me';

    const all = this.members();

    const currentParents = all.filter(person =>
      current.parentIds.includes(person.id)
    );

    const currentSiblings = all.filter(person =>
      current.siblingIds.includes(person.id) ||
      (
        person.id !== current.id &&
        person.parentIds.some(id => current.parentIds.includes(id))
      )
    );

    const parentSiblings = all.filter(person =>
      currentParents.some(parent =>
        parent.siblingIds.includes(person.id) ||
        (
          person.id !== parent.id &&
          person.parentIds.some(id => parent.parentIds.includes(id))
        )
      )
    );

    const grandparents = all.filter(person =>
      currentParents.some(parent => parent.parentIds.includes(person.id))
    );

    if (current.parentIds.includes(member.id)) {
      return member.gender === 'Female' ? 'Mother' : 'Father';
    }

    if (current.spouseIds.includes(member.id)) {
      return member.gender === 'Female' ? 'Wife' : 'Husband';
    }

    if (grandparents.some(person => person.id === member.id)) {
      return member.gender === 'Female' ? 'Grandmother' : 'Grandfather';
    }

    if (currentSiblings.some(person => person.id === member.id)) {
      return member.gender === 'Female' ? 'Sister' : 'Brother';
    }

    if (parentSiblings.some(person => person.id === member.id)) {
      return member.gender === 'Female' ? 'Aunt' : 'Uncle';
    }

    if (currentSiblings.some(sibling =>
      sibling.childrenIds.includes(member.id) ||
      member.parentIds.includes(sibling.id)
    )) {
      return member.gender === 'Female' ? 'Niece' : 'Nephew';
    }

    if (parentSiblings.some(relative =>
      relative.childrenIds.includes(member.id) ||
      member.parentIds.includes(relative.id)
    )) {
      return 'Cousin';
    }

    return member.relation || 'Family member';
  }

  protected isCurrentUser(member: FamilyMember): boolean {
    return member.id === this.currentUserId();
  }

  protected initials(member: FamilyMember): string {
    return member.initials ||
      member.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  }

  protected connectionLabel(parentId: number, childId: number): string {
    const parent = this.member(parentId);
    const child = this.member(childId);

    if (!parent || !child) return 'Parent / Child';

    const parentRole = parent.gender === 'Female' ? 'Mother' : 'Father';
    const childRole = child.gender === 'Female' ? 'Daughter' : 'Son';

    return `${parentRole} / ${childRole}`;
  }

  protected spouseLabel(): string {
    const first = this.member(1);
    const second = this.member(2);

    if (!first || !second) return 'Spouses';

    return first.gender === 'Male' && second.gender === 'Female'
      ? 'Husband / Wife'
      : 'Spouses';
  }

  protected get hasAllMembers(): boolean {
    return [1,2,3,4,5,6,7,8,9].every(id => !!this.member(id));
  }
}
