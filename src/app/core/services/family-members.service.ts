import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export type MemberStatus = 'Active' | 'Pending' | 'Deceased' | 'Divorced';
export type MarriageStatus = 'Active' | 'Divorced' | 'Widowed';
export type PermissionRole = 'Owner' | 'Admin' | 'Member' | 'Viewer' | 'None';

export interface FamilyMember {
  id: number;
  name: string;
  email: string;
  phone: string;
  relation: string;
  status: MemberStatus;
  gender: string;
  dateOfBirth: string;
  joinedAt: string;
  address: string;
  initials: string;
  bio: string;
  privacy: string;
  occupation: string;
  deathDate: string | null;

  // Derived from relationship records.
  parentIds: number[];
  spouseIds: number[];
  siblingIds: number[];
  childrenIds: number[];
}

export interface FamilyBranch {
  branchId: string;
  name: string;
  parentBranchId: string | null;
  rootMemberIds: number[];
  color: string;
}

export interface FamilyTree {
  familyId: string;
  familyName: string;
  description: string;
  rootMemberIds: number[];
  memberIds: number[];
  parentFamilyId: string | null;
  dropdownOrder: number;
  branches: FamilyBranch[];
}

export interface FamilyMembership {
  familyId: string;
  memberId: number;
  branchId: string;
  membershipType: string;
}

export interface FamilyRelationship {
  relationshipId: string;
  type: 'Marriage' | 'ParentChild';
  memberIds?: number[];
  parentIds?: number[];
  childId?: number;
  marriageDate?: string;
  endDate?: string | null;
  divorceDate?: string;
  status?: MarriageStatus;
  endReason?: string;
}

export interface FamilyPermission {
  familyId: string;
  userId: number;
  role: PermissionRole;
  canView: boolean;
  canEdit: boolean;
  canManageMembers: boolean;
  canManagePermissions: boolean;
}

export interface FamilyActivity {
  id: number;
  memberId: number;
  action: string;
  time: string;
}

export interface FamilyData {
  schemaVersion: number;
  asOfDate: string;
  currentUserId: number;

  // Backward-compatible properties for existing components.
  familyId: string;
  familyName: string;
  familyDescription: string;
  statistics: {
    generations: number;
    familyBranches: number;
  };

  members: FamilyMember[];
  families: FamilyTree[];
  familyMemberships: FamilyMembership[];
  relationships: FamilyRelationship[];
  familyPermissions: FamilyPermission[];
  recentActivity: FamilyActivity[];
}

export interface MemberFamilyDetails {
  member: FamilyMember;
  families: FamilyTree[];
  memberships: FamilyMembership[];
  relationships: FamilyRelationship[];
}

interface RawFamilyMember {
  id: number;
  name: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  joinedAt: string;
  address: string;
  initials: string;
  bio: string;
  privacy: string;
  occupation: string;
  status: MemberStatus;
  deathDate: string | null;
}

interface RawFamilyData {
  schemaVersion: number;
  asOfDate: string;
  currentUserId: number;
  members: RawFamilyMember[];
  families: FamilyTree[];
  familyMemberships: FamilyMembership[];
  relationships: FamilyRelationship[];
  familyPermissions: FamilyPermission[];
  marriageStatusOptions: string[];
  memberStatusOptions: string[];
  permissionRoleOptions: string[];
}

@Injectable({
  providedIn: 'root'
})
export class FamilyMembersService {
  private readonly http = inject(HttpClient);
  private readonly dataUrl = '/mock-api/family-connect.json';

  getFamilyData(): Observable<FamilyData> {
    return this.http.get<RawFamilyData>(this.dataUrl).pipe(
      map(rawData => this.mapFamilyData(rawData))
    );
  }

  getMembers(): Observable<FamilyMember[]> {
    return this.getFamilyData().pipe(
      map(data => data.members)
    );
  }

  getMemberById(id: number): Observable<FamilyMember | undefined> {
    return this.getMembers().pipe(
      map(members => members.find(member => member.id === id))
    );
  }

  getFamilies(): Observable<FamilyTree[]> {
    return this.getFamilyData().pipe(
      map(data => [...data.families].sort(
        (a, b) => a.dropdownOrder - b.dropdownOrder
      ))
    );
  }

  getFamilyById(familyId: string): Observable<FamilyTree | undefined> {
    return this.getFamilies().pipe(
      map(families => families.find(family => family.familyId === familyId))
    );
  }

  getAccessibleFamilies(userId?: number): Observable<FamilyTree[]> {
    return this.getFamilyData().pipe(
      map(data => {
        const effectiveUserId = userId ?? data.currentUserId;

        const accessibleIds = new Set(
          data.familyPermissions
            .filter(permission =>
              permission.userId === effectiveUserId &&
              permission.canView
            )
            .map(permission => permission.familyId)
        );

        return data.families
          .filter(family => accessibleIds.has(family.familyId))
          .sort((a, b) => a.dropdownOrder - b.dropdownOrder);
      })
    );
  }

  canAccessFamily(
    familyId: string,
    userId?: number
  ): Observable<boolean> {
    return this.getFamilyData().pipe(
      map(data => {
        const effectiveUserId = userId ?? data.currentUserId;

        return data.familyPermissions.some(permission =>
          permission.familyId === familyId &&
          permission.userId === effectiveUserId &&
          permission.canView
        );
      })
    );
  }

  getMemberFamilies(memberId: number): Observable<FamilyTree[]> {
    return this.getFamilyData().pipe(
      map(data => {
        const familyIds = new Set(
          data.familyMemberships
            .filter(item => item.memberId === memberId)
            .map(item => item.familyId)
        );

        return data.families.filter(family =>
          familyIds.has(family.familyId)
        );
      })
    );
  }

  getMemberFamilyDetails(
    memberId: number
  ): Observable<MemberFamilyDetails | undefined> {
    return this.getFamilyData().pipe(
      map(data => {
        const member = data.members.find(item => item.id === memberId);

        if (!member) {
          return undefined;
        }

        const memberships = data.familyMemberships.filter(
          item => item.memberId === memberId
        );

        const familyIds = new Set(
          memberships.map(item => item.familyId)
        );

        return {
          member,
          memberships,
          families: data.families.filter(family =>
            familyIds.has(family.familyId)
          ),
          relationships: data.relationships.filter(relationship =>
            relationship.memberIds?.includes(memberId) ||
            relationship.parentIds?.includes(memberId) ||
            relationship.childId === memberId
          )
        };
      })
    );
  }

  getRelationshipsForMember(
    memberId: number
  ): Observable<FamilyRelationship[]> {
    return this.getFamilyData().pipe(
      map(data => data.relationships.filter(relationship =>
        relationship.memberIds?.includes(memberId) ||
        relationship.parentIds?.includes(memberId) ||
        relationship.childId === memberId
      ))
    );
  }

  private mapFamilyData(raw: RawFamilyData): FamilyData {
    const members = raw.members.map(member => {
      const parentIds = raw.relationships
        .filter(relationship =>
          relationship.type === 'ParentChild' &&
          relationship.childId === member.id
        )
        .flatMap(relationship => relationship.parentIds ?? []);

      const childrenIds = raw.relationships
        .filter(relationship =>
          relationship.type === 'ParentChild' &&
          relationship.parentIds?.includes(member.id)
        )
        .map(relationship => relationship.childId!)
        .filter(id => id !== undefined);

      const spouseIds = raw.relationships
        .filter(relationship =>
          relationship.type === 'Marriage' &&
          relationship.memberIds?.includes(member.id)
        )
        .flatMap(relationship => relationship.memberIds ?? [])
        .filter(id => id !== member.id);

      const siblingIds = raw.relationships
        .filter(relationship =>
          relationship.type === 'ParentChild' &&
          relationship.parentIds?.some(id => parentIds.includes(id))
        )
        .map(relationship => relationship.childId!)
        .filter(id => id !== undefined && id !== member.id);

      return {
        ...member,
        relation: this.getRelationLabel(
          member.id,
          raw.currentUserId,
          raw.members,
          raw.relationships
        ),
        parentIds: [...new Set(parentIds)],
        spouseIds: [...new Set(spouseIds)],
        siblingIds: [...new Set(siblingIds)],
        childrenIds: [...new Set(childrenIds)]
      };
    });

    const primaryFamily = raw.families
      .find(family => family.familyId === 'rao-family') ??
      raw.families[0];

    return {
      schemaVersion: raw.schemaVersion,
      asOfDate: raw.asOfDate,
      currentUserId: raw.currentUserId,

      // Compatibility values for the existing single-tree UI.
      familyId: primaryFamily?.familyId ?? '',
      familyName: primaryFamily?.familyName ?? '',
      familyDescription: primaryFamily?.description ?? '',
      statistics: {
        generations: this.calculateGenerationCount(
          primaryFamily,
          raw.relationships
        ),
        familyBranches: primaryFamily?.branches.length ?? 0
      },

      members,
      families: raw.families,
      familyMemberships: raw.familyMemberships,
      relationships: raw.relationships,
      familyPermissions: raw.familyPermissions,
      recentActivity: []
    };
  }

  private getRelationLabel(
    memberId: number,
    currentUserId: number,
    members: RawFamilyMember[],
    relationships: FamilyRelationship[]
  ): string {
    if (memberId === currentUserId) {
      return 'Me';
    }

    const currentParents = relationships
      .filter(item =>
        item.type === 'ParentChild' &&
        item.childId === currentUserId
      )
      .flatMap(item => item.parentIds ?? []);

    if (currentParents.includes(memberId)) {
      const member = members.find(item => item.id === memberId);
      return member?.gender === 'Female' ? 'Mother' : 'Father';
    }

    const currentChildren = relationships
      .filter(item =>
        item.type === 'ParentChild' &&
        item.parentIds?.includes(currentUserId)
      )
      .map(item => item.childId);

    if (currentChildren.includes(memberId)) {
      const member = members.find(item => item.id === memberId);
      return member?.gender === 'Female' ? 'Daughter' : 'Son';
    }

    const isSpouse = relationships.some(item =>
      item.type === 'Marriage' &&
      item.memberIds?.includes(currentUserId) &&
      item.memberIds.includes(memberId)
    );

    if (isSpouse) {
      return 'Spouse';
    }

    const sharesParent = relationships.some(item =>
      item.type === 'ParentChild' &&
      item.childId === memberId &&
      item.parentIds?.some(parentId => currentParents.includes(parentId))
    );

    if (sharesParent) {
      const member = members.find(item => item.id === memberId);
      return member?.gender === 'Female' ? 'Sister' : 'Brother';
    }

    return 'Family member';
  }

  private calculateGenerationCount(
    family: FamilyTree | undefined,
    relationships: FamilyRelationship[]
  ): number {
    if (!family) {
      return 0;
    }

    const memberIds = new Set(family.memberIds);
    const generationByMember = new Map<number, number>();

    const visit = (memberId: number, generation: number): void => {
      const existing = generationByMember.get(memberId);

      if (existing !== undefined && existing <= generation) {
        return;
      }

      generationByMember.set(memberId, generation);

      relationships
        .filter(relationship =>
          relationship.type === 'ParentChild' &&
          relationship.parentIds?.includes(memberId) &&
          relationship.childId !== undefined &&
          memberIds.has(relationship.childId)
        )
        .forEach(relationship => {
          visit(relationship.childId!, generation + 1);
        });
    };

    family.rootMemberIds.forEach(memberId => visit(memberId, 1));

    return Math.max(0, ...generationByMember.values());
  }
}
