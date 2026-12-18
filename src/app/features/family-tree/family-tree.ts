import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  FamilyData,
  FamilyMember,
  FamilyTree as FamilyTreeModel,
  FamilyBranch,
  FamilyRelationship,
  FamilyMembersService
} from '../../core/services/family-members.service';

interface BranchMember {
  member: FamilyMember;
  generation: number;
  color: string;
}

interface BranchConnection {
  parentNames: string[];
  childName: string;
  parentColor: string;
  childColor: string;
  relationshipLabel: string;
}

interface MarriageGroup {
  relationshipId: string;
  spouses: FamilyMember[];
  children: FamilyMember[];
  status: string;
  marriageDate?: string;
}

interface BranchView {
  branch: FamilyBranch;
  members: BranchMember[];
  connections: BranchConnection[];
  marriageGroups: MarriageGroup[];
  standaloneMembers: FamilyMember[];
}

@Component({
  selector: 'app-family-tree',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './family-tree.html',
  styleUrl: './family-tree.scss'
})
export class FamilyTree implements OnInit {
  private readonly familyService = inject(FamilyMembersService);

  protected readonly currentUserId = signal<number | null>(null);
  protected readonly members = signal<FamilyMember[]>([]);
  protected readonly families = signal<FamilyTreeModel[]>([]);
  protected readonly selectedFamilyId = signal('');
  protected readonly currentMember = signal<FamilyMember | null>(null);
  protected readonly rootMembers = signal<FamilyMember[]>([]);
  protected readonly branches = signal<BranchView[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly familyData = signal<FamilyData | null>(null);

  protected readonly selectedFamily = signal<FamilyTreeModel | null>(null);

  ngOnInit(): void {
    this.familyService.getFamilyData().subscribe({
      next: data => {
        this.familyData.set(data);
        this.members.set(data.members);
        this.currentUserId.set(data.currentUserId);

        const current = data.members.find(
          member => member.id === data.currentUserId
        );

        this.currentMember.set(current ?? null);

        this.familyService.getAccessibleFamilies(data.currentUserId)
          .subscribe({
            next: accessible => {
              this.families.set(accessible);

              if (!accessible.length) {
                this.errorMessage.set(
                  'You do not currently have access to any family trees.'
                );
                this.isLoading.set(false);
                return;
              }

              this.selectFamily(accessible[0].familyId);
              this.isLoading.set(false);
            },
            error: () => {
              this.errorMessage.set('Unable to load your family permissions.');
              this.isLoading.set(false);
            }
          });
      },
      error: () => {
        this.errorMessage.set(
          'Unable to load the family tree. Please try again.'
        );
        this.isLoading.set(false);
      }
    });
  }

  protected selectFamily(familyId: string): void {
    const family = this.families().find(
      item => item.familyId === familyId
    );

    if (!family) {
      this.errorMessage.set('You do not have access to this family tree.');
      return;
    }

    this.selectedFamilyId.set(familyId);
    this.selectedFamily.set(family);
    this.errorMessage.set('');

    const data = this.familyData();

    if (!data) {
      return;
    }

    const familyMemberIds = new Set(family.memberIds);

    const roots = family.rootMemberIds
      .map(id => this.member(id))
      .filter((member): member is FamilyMember => !!member);

    this.rootMembers.set(roots);

    const branchViews = family.branches.map(branch => {
      const memberships = data.familyMemberships.filter(item =>
        item.familyId === family.familyId &&
        item.branchId === branch.branchId
      );

      const branchMemberIds = new Set(
        memberships
          .map(item => item.memberId)
          .filter(id => familyMemberIds.has(id))
      );

      const branchMembers = [...branchMemberIds]
        .map(id => this.member(id))
        .filter((member): member is FamilyMember => !!member)
        .filter(member => !family.rootMemberIds.includes(member.id))
        .map(member => ({
          member,
          generation: this.getGeneration(
            member.id,
            branchMemberIds,
            family.rootMemberIds,
            data.relationships
          ),
          color: branch.color
        }))
        .sort((a, b) =>
          a.generation - b.generation ||
          a.member.name.localeCompare(b.member.name)
        );

      const connections: BranchConnection[] = data.relationships
        .filter(relationship =>
          relationship.type === 'ParentChild' &&
          relationship.childId !== undefined &&
          branchMemberIds.has(relationship.childId) &&
          relationship.parentIds?.some(id =>
            familyMemberIds.has(id)
          )
        )
        .map(relationship => {
          const child = this.member(relationship.childId!);
          const parents = (relationship.parentIds ?? [])
            .map(id => this.member(id))
            .filter((person): person is FamilyMember => !!person)
            .filter(person => familyMemberIds.has(person.id));

          const parentMembership = data.familyMemberships.find(item =>
            item.familyId === family.familyId &&
            parents.some(parent => parent.id === item.memberId)
          );

          const childMembership = data.familyMemberships.find(item =>
            item.familyId === family.familyId &&
            item.memberId === child?.id
          );

          const parentBranch = family.branches.find(item =>
            item.branchId === parentMembership?.branchId
          );

          const childBranch = family.branches.find(item =>
            item.branchId === childMembership?.branchId
          );

          return {
            parentNames: parents.map(parent => parent.name),
            childName: child?.name ?? 'Unknown',
            parentColor: parentBranch?.color ?? branch.color,
            childColor: childBranch?.color ?? branch.color,
            relationshipLabel: parents.length > 1
              ? 'Parents → Child'
              : 'Parent → Child'
          };
        });

      // Group spouses and their children by the exact marriage record.
      // A remarried person can appear in multiple groups using the same ID.
      const marriageGroups: MarriageGroup[] = data.relationships
        .filter(relationship =>
          relationship.type === 'Marriage' &&
          (relationship.memberIds?.length ?? 0) === 2 &&
          relationship.memberIds!.some(id => branchMemberIds.has(id))
        )
        .map(relationship => {
          const spouseIds = relationship.memberIds ?? [];

          const spouses = spouseIds
            .map(id => this.member(id))
            .filter((person): person is FamilyMember =>
              !!person && familyMemberIds.has(person.id)
            );

          const children = data.relationships
            .filter(parentChild =>
              parentChild.type === 'ParentChild' &&
              parentChild.childId !== undefined &&
              parentChild.parentIds?.length === 2 &&
              spouseIds.every(id =>
                parentChild.parentIds!.includes(id)
              ) &&
              branchMemberIds.has(parentChild.childId)
            )
            .map(parentChild => this.member(parentChild.childId!))
            .filter((person): person is FamilyMember => !!person);

          return {
            relationshipId: relationship.relationshipId,
            spouses,
            children,
            status: relationship.status ?? 'Active',
            marriageDate: relationship.marriageDate
          };
        })
        .filter(group => group.spouses.length === 2)
        .sort((a, b) =>
          (a.marriageDate ?? '').localeCompare(b.marriageDate ?? '')
        );

      const displayedMemberIds = new Set<number>();

      marriageGroups.forEach(group => {
        group.spouses.forEach(person => displayedMemberIds.add(person.id));
        group.children.forEach(person => displayedMemberIds.add(person.id));
      });

      const standaloneMembers = branchMembers
        .map(item => item.member)
        .filter(person => !displayedMemberIds.has(person.id));

      return {
        branch,
        members: branchMembers,
        connections,
        marriageGroups,
        standaloneMembers
      };
    }).filter(view => view.members.length > 0);

    this.branches.set(branchViews);
  }

  private getGeneration(
    memberId: number,
    branchMemberIds: Set<number>,
    rootIds: number[],
    relationships: FamilyRelationship[],
    visited = new Set<number>()
  ): number {
    if (rootIds.includes(memberId)) {
      return 1;
    }

    if (visited.has(memberId)) {
      return 2;
    }

    visited.add(memberId);

    const parentRelationship = relationships.find(item =>
      item.type === 'ParentChild' &&
      item.childId === memberId
    );

    const parents = parentRelationship?.parentIds ?? [];

    if (!parents.length) {
      return 2;
    }

    const parentGenerations = parents
      .filter(id => rootIds.includes(id) || branchMemberIds.has(id))
      .map(id => this.getGeneration(
        id,
        branchMemberIds,
        rootIds,
        relationships,
        new Set(visited)
      ));

    return parentGenerations.length
      ? Math.max(...parentGenerations) + 1
      : 2;
  }

  protected member(id: number): FamilyMember | undefined {
    return this.members().find(person => person.id === id);
  }

  protected isCurrentUser(member: FamilyMember): boolean {
    return member.id === this.currentUserId();
  }

  protected initials(member: FamilyMember): string {
    return member.initials ||
      member.name
        .split(/\s+/)
        .map(part => part.charAt(0))
        .slice(0, 2)
        .join('')
        .toUpperCase();
  }

  protected relationToCurrent(member: FamilyMember): string {
    const current = this.currentMember();

    if (!current) return 'Relative';
    if (member.id === current.id) return 'Me';

    const all = this.members();
    const relationships = this.familyData()?.relationships ?? [];

    const genderLabel = (
      person: FamilyMember,
      male: string,
      female: string
    ): string => person.gender === 'Female' ? female : male;

    const marriageBetween = (
      firstId: number,
      secondId: number
    ): FamilyRelationship | undefined => relationships.find(item =>
      item.type === 'Marriage' &&
      item.memberIds?.includes(firstId) &&
      item.memberIds?.includes(secondId)
    );

    const withDeceasedSuffix = (
      label: string,
      person: FamilyMember
    ): string => this.isDeceased(person)
      ? `${label} (deceased)`
      : label;

    const currentParents = current.parentIds
      .map(id => this.member(id))
      .filter((person): person is FamilyMember => !!person);

    const currentChildren = current.childrenIds
      .map(id => this.member(id))
      .filter((person): person is FamilyMember => !!person);

    const currentSiblings = all.filter(person =>
      person.id !== current.id &&
      person.parentIds.length > 0 &&
      person.parentIds.some(id => current.parentIds.includes(id))
    );

    const currentSpouses = current.spouseIds
      .map(id => this.member(id))
      .filter((person): person is FamilyMember => !!person);

    // Direct parent relationship.
    if (currentParents.some(person => person.id === member.id)) {
      return genderLabel(member, 'Father', 'Mother');
    }

    // Direct child relationship.
    if (currentChildren.some(person => person.id === member.id)) {
      return genderLabel(member, 'Son', 'Daughter');
    }

    // Direct sibling relationship.
    if (currentSiblings.some(person => person.id === member.id)) {
      return genderLabel(member, 'Brother', 'Sister');
    }

    // Current or former spouse.
    const spouseRelationship = marriageBetween(current.id, member.id);

    if (spouseRelationship) {
      if (spouseRelationship.status === 'Divorced') {
        return genderLabel(member, 'Former husband', 'Former wife');
      }

      return withDeceasedSuffix(
        genderLabel(member, 'Husband', 'Wife'),
        member
      );
    }

    // Grandparents.
    if (currentParents.some(parent =>
      parent.parentIds.includes(member.id)
    )) {
      return genderLabel(member, 'Grandfather', 'Grandmother');
    }

    // Grandchildren.
    if (currentChildren.some(child =>
      child.childrenIds.includes(member.id)
    )) {
      return genderLabel(member, 'Grandson', 'Granddaughter');
    }

    // Aunts and uncles: siblings of either parent.
    const parentSiblingIds = new Set(
      currentParents.flatMap(parent => parent.siblingIds)
    );

    const parentSiblings = all.filter(person =>
      parentSiblingIds.has(person.id) ||
      (
        person.id !== member.id &&
        currentParents.some(parent =>
          person.parentIds.length > 0 &&
          person.parentIds.some(id => parent.parentIds.includes(id))
        )
      )
    );

    if (parentSiblings.some(person => person.id === member.id)) {
      return genderLabel(member, 'Uncle', 'Aunt');
    }

    // Nieces and nephews.
    if (currentSiblings.some(sibling =>
      sibling.childrenIds.includes(member.id)
    )) {
      return genderLabel(member, 'Nephew', 'Niece');
    }

    // Cousins: children of parents' siblings.
    if (member.parentIds.some(id => parentSiblingIds.has(id))) {
      return 'Cousin';
    }

    // Spouse's siblings, including former siblings-in-law.
    for (const spouse of currentSpouses) {
      if (spouse.siblingIds.includes(member.id)) {
        const marriage = marriageBetween(current.id, spouse.id);

        if (marriage?.status === 'Divorced') {
          return genderLabel(
            member,
            'Former brother-in-law',
            'Former sister-in-law'
          );
        }

        return genderLabel(member, 'Brother-in-law', 'Sister-in-law');
      }
    }

    // Siblings' spouses, including divorced and widowed relationships.
    for (const sibling of currentSiblings) {
      const marriage = marriageBetween(sibling.id, member.id);

      if (marriage) {
        if (marriage.status === 'Divorced') {
          return genderLabel(
            member,
            'Former brother-in-law',
            'Former sister-in-law'
          );
        }

        return withDeceasedSuffix(
          genderLabel(member, 'Brother-in-law', 'Sister-in-law'),
          member
        );
      }
    }

    // Parents-in-law.
    for (const spouse of currentSpouses) {
      if (spouse.parentIds.includes(member.id)) {
        return genderLabel(member, 'Father-in-law', 'Mother-in-law');
      }
    }

    // Children-in-law.
    for (const child of currentChildren) {
      if (child.spouseIds.includes(member.id)) {
        return genderLabel(member, 'Son-in-law', 'Daughter-in-law');
      }
    }

    // Spouses of aunts and uncles.
    for (const relative of parentSiblings) {
      const marriage = marriageBetween(relative.id, member.id);

      if (marriage) {
        return genderLabel(member, 'Uncle by marriage', 'Aunt by marriage');
      }
    }

    // Do not invent a relationship when the graph cannot establish one.
    return 'Extended family';
  }
  protected memberAge(member: FamilyMember): number | null {
    if (!member.dateOfBirth) return null;

    const end = member.deathDate
      ? new Date(`${member.deathDate}T00:00:00`)
      : new Date();

    const birth = new Date(`${member.dateOfBirth}T00:00:00`);

    if (Number.isNaN(birth.getTime()) || Number.isNaN(end.getTime())) {
      return null;
    }

    let age = end.getFullYear() - birth.getFullYear();

    const beforeBirthday =
      end.getMonth() < birth.getMonth() ||
      (
        end.getMonth() === birth.getMonth() &&
        end.getDate() < birth.getDate()
      );

    if (beforeBirthday) age--;

    return age >= 0 ? age : null;
  }

  protected get memberCount(): number {
    return this.selectedFamily()?.memberIds.length ?? 0;
  }

  protected get branchLegend(): FamilyBranch[] {
    return this.selectedFamily()?.branches ?? [];
  }

  protected marriageHistory(member: FamilyMember): FamilyRelationship[] {
    return (this.familyData()?.relationships ?? []).filter(item =>
      item.type === 'Marriage' &&
      item.memberIds?.includes(member.id)
    );
  }

  protected isDivorced(member: FamilyMember): boolean {
    if (member.status === 'Divorced') {
      return true;
    }

    const marriages = this.marriageHistory(member);

    // A person who remarried is not displayed as divorced-away.
    // Only former spouses without an active marriage are faded.
    return marriages.length > 0 &&
      marriages.every(item => item.status === 'Divorced');
  }

  protected isDeceased(member: FamilyMember): boolean {
    return member.status === 'Deceased' || !!member.deathDate;
  }

  protected getMarriageLabel(relationship: FamilyRelationship): string {
    if (relationship.status === 'Divorced') return 'Divorced';
    if (relationship.status === 'Widowed') return 'Widowed';
    return 'Married';
  }
}



