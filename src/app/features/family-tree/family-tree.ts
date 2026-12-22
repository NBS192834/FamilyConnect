import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  FamilyData,
  FamilyMember,
  FamilyTree as FamilyTreeModel,
  FamilyBranch,
  FamilyMembership,
  FamilyRelationship,
  FamilyMembersService,
} from '../../core/services/family-members.service';

export type FamilyMemberLike = Partial<FamilyMember> & Pick<FamilyMember, 'id'>;
export type FamilyMemberSummary = Pick<FamilyMember, 'name'> &
  Partial<Pick<FamilyMember, 'initials'>>;
export type FamilyMemberDate = Partial<Pick<FamilyMember, 'dateOfBirth' | 'deathDate'>>;
export type FamilyMemberStatus = Partial<Pick<FamilyMember, 'status' | 'deathDate'>>;

interface BranchConnection {
  parentNames: string[];
  childName: string;
  parentColor: string;
  childColor: string;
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
  connections: BranchConnection[];
  marriageGroups: MarriageGroup[];
  standaloneMembers: FamilyMember[];
}

@Component({
  selector: 'app-family-tree',
  imports: [RouterLink],
  templateUrl: './family-tree.html',
  styleUrl: './family-tree.scss',
})
export class FamilyTree implements OnInit {
  private readonly familyService = inject(FamilyMembersService);
  private readonly destroyRef = inject(DestroyRef);
  readonly membersById = new Map<number, FamilyMember>();
  readonly marriagesByMember = new Map<number, FamilyRelationship[]>();
  private readonly parentChildRelationshipsByChild = new Map<number, FamilyRelationship>();
  private readonly parentChildRelationshipsByParent = new Map<number, FamilyRelationship[]>();
  relationLabelCache = new WeakMap<FamilyMemberLike, string>();
  private parentChildRelationships: FamilyRelationship[] = [];
  private marriageRelationships: FamilyRelationship[] = [];
  currentChildren: FamilyMemberLike[] = [];
  currentSiblings: FamilyMemberLike[] = [];
  currentSpouses: FamilyMemberLike[] = [];
  currentParentIds = new Set<number>();
  currentChildIds = new Set<number>();
  currentSiblingIds = new Set<number>();
  currentGrandparentIds = new Set<number>();
  currentGrandchildIds = new Set<number>();
  parentSiblingIds = new Set<number>();
  parentSiblingCandidates: FamilyMemberLike[] = [];

  readonly currentUserId = signal<number | null>(null);
  readonly members = signal<FamilyMember[]>([]);
  readonly families = signal<FamilyTreeModel[]>([]);
  readonly selectedFamilyId = signal('');
  readonly currentMember = signal<FamilyMember | null>(null);
  readonly rootMembers = signal<FamilyMember[]>([]);
  readonly branches = signal<BranchView[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly familyData = signal<FamilyData | null>(null);

  readonly selectedFamily = signal<FamilyTreeModel | null>(null);

  ngOnInit(): void {
    this.familyService
      .getFamilyData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.familyData.set(data);
          this.members.set(data.members);
          this.currentUserId.set(data.currentUserId);

          this.indexFamilyData(data);

          const current = data.members.find((member) => member.id === data.currentUserId);

          this.currentMember.set(current ?? null);
          this.setCurrentRelationshipContext(current, data.members);

          const accessible = this.familyService.getAccessibleFamiliesFromData(
            data,
            data.currentUserId,
          );
          this.families.set(accessible);

          if (!accessible.length) {
            this.errorMessage.set('You do not currently have access to any family trees.');
            this.isLoading.set(false);
            return;
          }

          this.selectFamily(accessible[0].familyId);
          this.isLoading.set(false);
        },
        error: () => {
          this.errorMessage.set('Unable to load the family tree. Please try again.');
          this.isLoading.set(false);
        },
      });
  }

  private indexFamilyData(data: FamilyData): void {
    this.membersById.clear();
    this.marriagesByMember.clear();
    this.parentChildRelationshipsByChild.clear();
    this.parentChildRelationshipsByParent.clear();
    this.parentChildRelationships = [];
    this.marriageRelationships = [];
    this.relationLabelCache = new WeakMap<FamilyMember, string>();

    for (const member of data.members) {
      if (!this.membersById.has(member.id)) {
        this.membersById.set(member.id, member);
      }
    }

    for (const relationship of data.relationships) {
      if (relationship.type === 'Marriage') {
        this.marriageRelationships.push(relationship);

        for (const memberId of new Set(relationship.memberIds ?? [])) {
          const marriages = this.marriagesByMember.get(memberId);

          if (marriages) {
            marriages.push(relationship);
          } else {
            this.marriagesByMember.set(memberId, [relationship]);
          }
        }

        continue;
      }

      this.parentChildRelationships.push(relationship);

      if (relationship.childId !== undefined) {
        if (!this.parentChildRelationshipsByChild.has(relationship.childId)) {
          this.parentChildRelationshipsByChild.set(relationship.childId, relationship);
        }

        for (const parentId of new Set(relationship.parentIds ?? [])) {
          const parentRelationships = this.parentChildRelationshipsByParent.get(parentId);

          if (parentRelationships) {
            parentRelationships.push(relationship);
          } else {
            this.parentChildRelationshipsByParent.set(parentId, [relationship]);
          }
        }
      }
    }
  }

  private setCurrentRelationshipContext(
    current: FamilyMember | undefined,
    members: FamilyMember[],
  ): void {
    const currentParents = (current?.parentIds ?? [])
      .map((id) => this.member(id))
      .filter((member): member is FamilyMember => !!member);
    this.currentChildren = (current?.childrenIds ?? [])
      .map((id) => this.member(id))
      .filter((member): member is FamilyMember => !!member);
    this.currentSpouses = (current?.spouseIds ?? [])
      .map((id) => this.member(id))
      .filter((member): member is FamilyMember => !!member);

    const currentParentIds = new Set(current?.parentIds ?? []);
    const currentChildIds = new Set(this.currentChildren.map((child) => child.id));
    this.currentSiblings = current
      ? members.filter(
          (member) =>
            member.id !== current.id &&
            member.parentIds.length > 0 &&
            member.parentIds.some((id) => currentParentIds.has(id)),
        )
      : [];

    this.currentParentIds = currentParentIds;
    this.currentChildIds = currentChildIds;
    this.currentSiblingIds = new Set(this.currentSiblings.map((sibling) => sibling.id));
    this.currentGrandparentIds = new Set(currentParents.flatMap((parent) => parent.parentIds));
    this.currentGrandchildIds = new Set(
      this.currentChildren.flatMap((child) => child.childrenIds ?? []),
    );
    this.parentSiblingIds = new Set(
      currentParents.flatMap((parent) => parent.siblingIds ?? []),
    );

    const currentParentParents = new Set(currentParents.flatMap((parent) => parent.parentIds));
    this.parentSiblingCandidates = members.filter(
      (member) =>
        this.parentSiblingIds.has(member.id) ||
        (member.parentIds.length > 0 &&
          member.parentIds.some((id) => currentParentParents.has(id))),
    );
  }

  marriageBetween(firstId: number, secondId: number): FamilyRelationship | undefined {
    return this.marriagesByMember
      .get(firstId)
      ?.find((relationship) => relationship.memberIds?.includes(secondId));
  }

  selectFamily(familyId: string): void {
    const family = this.families().find((item) => item.familyId === familyId);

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
    const rootMemberIds = new Set(family.rootMemberIds);
    const familyMembershipsByBranch = new Map<string, number[]>();
    const firstMembershipByMember = new Map<
      number,
      { membership: FamilyMembership; index: number }
    >();

    data.familyMemberships.forEach((membership, index) => {
      if (membership.familyId !== family.familyId) {
        return;
      }

      const branchMemberships = familyMembershipsByBranch.get(membership.branchId);

      if (branchMemberships) {
        branchMemberships.push(membership.memberId);
      } else {
        familyMembershipsByBranch.set(membership.branchId, [membership.memberId]);
      }

      if (!firstMembershipByMember.has(membership.memberId)) {
        firstMembershipByMember.set(membership.memberId, { membership, index });
      }
    });

    const branchesById = new Map<string, FamilyBranch>();

    for (const branch of family.branches) {
      if (!branchesById.has(branch.branchId)) {
        branchesById.set(branch.branchId, branch);
      }
    }

    const roots = family.rootMemberIds
      .map((id) => this.member(id))
      .filter((member): member is FamilyMember => !!member);

    this.rootMembers.set(roots);

    const branchViews = family.branches
      .map((branch) => {
        const branchMemberIds = new Set(
          (familyMembershipsByBranch.get(branch.branchId) ?? []).filter((id) =>
            familyMemberIds.has(id),
          ),
        );

        const branchMembers = [...branchMemberIds]
          .map((id) => this.member(id))
          .filter((member): member is FamilyMember => !!member)
          .filter((member) => !rootMemberIds.has(member.id))
          .map((member) => ({
            member,
            generation: this.getGeneration(
              member.id,
              branchMemberIds,
              rootMemberIds,
              this.parentChildRelationshipsByChild,
            ),
          }))
          .sort(
            (a, b) => a.generation - b.generation || a.member.name.localeCompare(b.member.name),
          );

        const connections: BranchConnection[] = this.parentChildRelationships
          .filter(
            (relationship) =>
              relationship.childId !== undefined &&
              branchMemberIds.has(relationship.childId) &&
              relationship.parentIds?.some((id) => familyMemberIds.has(id)),
          )
          .map((relationship) => {
            const child = this.member(relationship.childId!);
            const parents = (relationship.parentIds ?? [])
              .map((id) => this.member(id))
              .filter((person): person is FamilyMember => !!person)
              .filter((person) => familyMemberIds.has(person.id));

            let parentMembership: FamilyMembership | undefined;
            let parentMembershipIndex = Number.POSITIVE_INFINITY;

            for (const parent of parents) {
              const candidate = firstMembershipByMember.get(parent.id);

              if (candidate && candidate.index < parentMembershipIndex) {
                parentMembership = candidate.membership;
                parentMembershipIndex = candidate.index;
              }
            }

            const childMembership = child
              ? firstMembershipByMember.get(child.id)?.membership
              : undefined;
            const parentBranch = parentMembership
              ? branchesById.get(parentMembership.branchId)
              : undefined;
            const childBranch = childMembership
              ? branchesById.get(childMembership.branchId)
              : undefined;

            return {
              parentNames: parents.map((parent) => parent.name),
              childName: child?.name ?? 'Unknown',
              parentColor: parentBranch?.color ?? branch.color,
              childColor: childBranch?.color ?? branch.color,
            };
          });

        // Group spouses and their children by the exact marriage record.
        // A remarried person can appear in multiple groups using the same ID.
        const marriageGroups: MarriageGroup[] = this.marriageRelationships
          .filter(
            (relationship) =>
              (relationship.memberIds?.length ?? 0) === 2 &&
              relationship.memberIds!.some(
                (id) => branchMemberIds.has(id) && !rootMemberIds.has(id),
              ),
          )
          .map((relationship) => {
            const spouseIds = relationship.memberIds ?? [];

            const spouses = spouseIds
              .map((id) => this.member(id))
              .filter(
                (person): person is FamilyMember => !!person && familyMemberIds.has(person.id),
              );

            const children = (this.parentChildRelationshipsByParent.get(spouseIds[0]) ?? [])
              .filter(
                (parentChild) =>
                  parentChild.childId !== undefined &&
                  parentChild.parentIds?.length === 2 &&
                  spouseIds.every((id) => parentChild.parentIds!.includes(id)) &&
                  branchMemberIds.has(parentChild.childId),
              )
              .map((parentChild) => this.member(parentChild.childId!))
              .filter((person): person is FamilyMember => !!person);

            return {
              relationshipId: relationship.relationshipId,
              spouses,
              children,
              status: relationship.status ?? 'Active',
              marriageDate: relationship.marriageDate,
            };
          })
          .filter((group) => group.spouses.length === 2)
          .sort((a, b) => (a.marriageDate ?? '').localeCompare(b.marriageDate ?? ''));

        const displayedMemberIds = new Set<number>();

        marriageGroups.forEach((group) => {
          group.spouses.forEach((person) => displayedMemberIds.add(person.id));
          group.children.forEach((person) => displayedMemberIds.add(person.id));
        });

        const standaloneMembers = branchMembers
          .map((item) => item.member)
          .filter((person) => !displayedMemberIds.has(person.id));

        return {
          branch,
          connections,
          marriageGroups,
          standaloneMembers,
        };
      })
      .filter((view) => view.marriageGroups.length > 0 || view.standaloneMembers.length > 0);

    this.branches.set(branchViews);
  }

  getGeneration(
    memberId: number,
    branchMemberIds: Set<number>,
    rootIds: Set<number>,
    parentChildRelationshipsByChild: Map<number, FamilyRelationship>,
    visited = new Set<number>(),
  ): number {
    if (rootIds.has(memberId)) {
      return 1;
    }

    if (visited.has(memberId)) {
      return 2;
    }

    visited.add(memberId);

    const parents = parentChildRelationshipsByChild.get(memberId)?.parentIds ?? [];

    if (!parents.length) {
      return 2;
    }

    const parentGenerations = parents
      .filter((id) => rootIds.has(id) || branchMemberIds.has(id))
      .map((id) =>
        this.getGeneration(
          id,
          branchMemberIds,
          rootIds,
          parentChildRelationshipsByChild,
          new Set(visited),
        ),
      );

    return parentGenerations.length ? Math.max(...parentGenerations) + 1 : 2;
  }

  member(id: number): FamilyMember | undefined {
    return this.membersById.get(id) ?? this.members().find((person) => person.id === id);
  }

  isCurrentUser(member: FamilyMember | undefined): boolean {
    return member?.id === this.currentUserId();
  }

  initials(member: FamilyMemberSummary | undefined): string {
    if (!member) return '';
    return (
      member.initials ||
      member.name
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .slice(0, 2)
        .join('')
        .toUpperCase()
    );
  }

  relationToCurrent(member: FamilyMemberLike | undefined): string {
    if (!member) return 'Relative';

    const cachedLabel = this.relationLabelCache.get(member);

    if (cachedLabel !== undefined) {
      return cachedLabel;
    }

    const label = this.calculateRelationToCurrent(member);
    this.relationLabelCache.set(member, label);
    return label;
  }

  calculateRelationToCurrent(member: FamilyMemberLike): string {
    const current = this.currentMember();

    if (!current) return 'Relative';
    if (member.id === current.id) return 'Me';

    const genderLabel = (person: FamilyMemberLike, male: string, female: string): string =>
      person.gender === 'Female' ? female : male;

    const withDeceasedSuffix = (label: string, person: FamilyMemberLike): string =>
      this.isDeceased(person) ? `${label} (deceased)` : label;

    // Direct parent relationship.
    if (this.currentParentIds.has(member.id)) {
      return genderLabel(member, 'Father', 'Mother');
    }

    // Direct child relationship.
    if (this.currentChildIds.has(member.id)) {
      return genderLabel(member, 'Son', 'Daughter');
    }

    // Direct sibling relationship.
    if (this.currentSiblingIds.has(member.id)) {
      return genderLabel(member, 'Brother', 'Sister');
    }

    // Current or former spouse.
    const spouseRelationship = this.marriageBetween(current.id, member.id);

    if (spouseRelationship) {
      if (spouseRelationship.status === 'Divorced') {
        return genderLabel(member, 'Former husband', 'Former wife');
      }

      return withDeceasedSuffix(genderLabel(member, 'Husband', 'Wife'), member);
    }

    // Grandparents.
    if (this.currentGrandparentIds.has(member.id)) {
      return genderLabel(member, 'Grandfather', 'Grandmother');
    }

    // Grandchildren.
    if (this.currentGrandchildIds.has(member.id)) {
      return genderLabel(member, 'Grandson', 'Granddaughter');
    }

    // Aunts and uncles: siblings of either parent.
    if (this.parentSiblingIds.has(member.id)) {
      return genderLabel(member, 'Uncle', 'Aunt');
    }

    // Nieces and nephews.
    if (
      this.currentSiblings.some((sibling) => sibling.childrenIds?.includes(member.id))
    ) {
      return genderLabel(member, 'Nephew', 'Niece');
    }

    // Cousins: children of parents' siblings.
    if (member.parentIds?.some((id) => this.parentSiblingIds.has(id))) {
      return 'Cousin';
    }

    // Spouse's siblings, including former siblings-in-law.
    for (const spouse of this.currentSpouses) {
      if (spouse.siblingIds?.includes(member.id)) {
        const marriage = this.marriageBetween(current.id, spouse.id);

        if (marriage?.status === 'Divorced') {
          return genderLabel(member, 'Former brother-in-law', 'Former sister-in-law');
        }

        return genderLabel(member, 'Brother-in-law', 'Sister-in-law');
      }
    }

    // Siblings' spouses, including divorced and widowed relationships.
    for (const sibling of this.currentSiblings) {
      const marriage = this.marriageBetween(sibling.id, member.id);

      if (marriage) {
        if (marriage.status === 'Divorced') {
          return genderLabel(member, 'Former brother-in-law', 'Former sister-in-law');
        }

        return withDeceasedSuffix(genderLabel(member, 'Brother-in-law', 'Sister-in-law'), member);
      }
    }

    // Parents-in-law.
    for (const spouse of this.currentSpouses) {
      if (spouse.parentIds?.includes(member.id)) {
        return genderLabel(member, 'Father-in-law', 'Mother-in-law');
      }
    }

    // Children-in-law.
    for (const child of this.currentChildren) {
      if (child.spouseIds?.includes(member.id)) {
        return genderLabel(member, 'Son-in-law', 'Daughter-in-law');
      }
    }

    // Spouses of aunts and uncles.
    for (const relative of this.parentSiblingCandidates) {
      if (!this.parentSiblingIds.has(relative.id) && relative.id === member.id) {
        continue;
      }

      const marriage = this.marriageBetween(relative.id, member.id);

      if (marriage) {
        return genderLabel(member, 'Uncle by marriage', 'Aunt by marriage');
      }
    }

    // Do not invent a relationship when the graph cannot establish one.
    return 'Extended family';
  }
  memberAge(member: FamilyMemberDate): number | null {
    if (!member.dateOfBirth) return null;

    const end = member.deathDate ? new Date(`${member.deathDate}T00:00:00`) : new Date();

    const birth = new Date(`${member.dateOfBirth}T00:00:00`);

    if (Number.isNaN(birth.getTime()) || Number.isNaN(end.getTime())) {
      return null;
    }

    let age = end.getFullYear() - birth.getFullYear();

    const beforeBirthday =
      end.getMonth() < birth.getMonth() ||
      (end.getMonth() === birth.getMonth() && end.getDate() < birth.getDate());

    if (beforeBirthday) age--;

    return age >= 0 ? age : null;
  }

  get memberCount(): number {
    return this.selectedFamily()?.memberIds.length ?? 0;
  }

  get branchLegend(): FamilyBranch[] {
    return this.selectedFamily()?.branches ?? [];
  }

  marriageHistory(member: FamilyMemberLike | undefined): FamilyRelationship[] {
    return member ? [...(this.marriagesByMember.get(member.id) ?? [])] : [];
  }

  isDivorced(member: FamilyMemberLike | undefined): boolean {
    if (!member) return false;
    if (member.status === 'Divorced') {
      return true;
    }

    const marriages = this.marriageHistory(member);

    // A person who remarried is not displayed as divorced-away.
    // Only former spouses without an active marriage are faded.
    return marriages.length > 0 && marriages.every((item) => item.status === 'Divorced');
  }

  isDeceased(member: FamilyMemberStatus): boolean {
    return member.status === 'Deceased' || !!member.deathDate;
  }
}
