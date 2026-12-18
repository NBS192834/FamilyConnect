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

  protected readonly familyName = signal('');
  protected readonly currentUserId = signal<number | null>(null);
  protected readonly members = signal<FamilyMember[]>([]);
  protected readonly currentMember = signal<FamilyMember | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  private getSiblingIds(member: FamilyMember): number[] {
    return (member as FamilyMember & {
      siblingIds?: number[];
    }).siblingIds ?? [];
  }

  ngOnInit(): void {
    this.familyService.getFamilyData().subscribe({
      next: (data: FamilyData) => this.buildTree(data),
      error: () => {
        this.errorMessage.set(
          'Unable to load the family tree. Please try again.'
        );
        this.isLoading.set(false);
      }
    });
  }

  private buildTree(data: FamilyData): void {
    const allMembers = data.members;
    const currentId = data.currentUserId ?? null;

    this.familyName.set(data.familyName.replace(/\s+Family$/i, ''));
    this.currentUserId.set(currentId);
    this.members.set(allMembers);

    const current = allMembers.find(member => member.id === currentId);

    if (!current) {
      this.errorMessage.set(
        'Current family member could not be identified.'
      );
      this.isLoading.set(false);
      return;
    }

    this.currentMember.set(current);
    this.isLoading.set(false);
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
      this.getSiblingIds(current).includes(person.id) ||
      (
        person.id !== current.id &&
        person.parentIds.some(id => current.parentIds.includes(id))
      )
    );

    const parentSiblings = all.filter(person =>
      currentParents.some(parent =>
        this.getSiblingIds(parent).includes(person.id) ||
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
      return member.gender === 'Female'
        ? 'Paternal / Maternal Aunt'
        : 'Paternal / Maternal Uncle';
    }

    if (
      currentSiblings.some(sibling =>
        sibling.childrenIds.includes(member.id) ||
        member.parentIds.includes(sibling.id)
      )
    ) {
      return member.gender === 'Female' ? 'Niece' : 'Nephew';
    }

    if (
      parentSiblings.some(relative =>
        relative.childrenIds.includes(member.id) ||
        member.parentIds.includes(relative.id)
      )
    ) {
      return 'Cousin';
    }

    if (
      all.some(person =>
        person.parentIds.includes(member.id) &&
        current.parentIds.includes(person.id)
      )
    ) {
      return member.gender === 'Female' ? 'Grandmother' : 'Grandfather';
    }

    return member.relation || 'Family member';
  }

  protected isCurrentUser(member: FamilyMember): boolean {
    return member.id === this.currentUserId();
  }
}
