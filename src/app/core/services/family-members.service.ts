import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_ENDPOINTS } from '../config/api-endpoints';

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

interface ApiResponse<T> {
  status: string;
  statusCode: number;
  data: T;
}

interface IndexedParentChildRelationship {
  relationshipIndex: number;
  childId: number;
}

@Injectable({
  providedIn: 'root',
})
export class FamilyMembersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = API_ENDPOINTS.familyData.url;

  getFamilyData(): Observable<FamilyData> {
    return this.http
      .get<ApiResponse<RawFamilyData>>(this.apiUrl)
      .pipe(map((response) => this.mapFamilyData(response.data)));
  }

  getMembers(): Observable<FamilyMember[]> {
    return this.getFamilyData().pipe(map((data) => data.members));
  }

  getAccessibleFamilies(userId?: number): Observable<FamilyTree[]> {
    return this.getFamilyData().pipe(
      map((data) => this.getAccessibleFamiliesFromData(data, userId)),
    );
  }

  getAccessibleFamiliesFromData(data: FamilyData, userId?: number): FamilyTree[] {
    const effectiveUserId = userId ?? data.currentUserId;
    const accessibleIds = new Set(
      data.familyPermissions
        .filter((permission) => permission.userId === effectiveUserId && permission.canView)
        .map((permission) => permission.familyId),
    );

    return data.families
      .filter((family) => accessibleIds.has(family.familyId))
      .sort((a, b) => a.dropdownOrder - b.dropdownOrder);
  }

  private mapFamilyData(raw: RawFamilyData): FamilyData {
    const parentIdsByChild = new Map<number, number[]>();
    const childIdsByParent = new Map<number, number[]>();
    const spouseIdsByMember = new Map<number, number[]>();
    const parentChildRelationshipsByParent = new Map<number, IndexedParentChildRelationship[]>();

    const append = <T>(map: Map<number, T[]>, key: number, values: readonly T[]): void => {
      const entries = map.get(key);

      if (entries) {
        entries.push(...values);
      } else {
        map.set(key, [...values]);
      }
    };

    raw.relationships.forEach((relationship, relationshipIndex) => {
      if (relationship.type === 'ParentChild') {
        const parentIds = relationship.parentIds ?? [];

        if (relationship.childId !== undefined) {
          append(parentIdsByChild, relationship.childId, parentIds);

          for (const parentId of parentIds) {
            append(childIdsByParent, parentId, [relationship.childId]);
          }

          for (const parentId of new Set(parentIds)) {
            append(parentChildRelationshipsByParent, parentId, [
              { relationshipIndex, childId: relationship.childId },
            ]);
          }
        }
      } else {
        const memberIds = relationship.memberIds ?? [];

        for (const memberId of new Set(memberIds)) {
          append(
            spouseIdsByMember,
            memberId,
            memberIds.filter((id) => id !== memberId),
          );
        }
      }
    });

    const membersById = new Map<number, RawFamilyMember>();

    for (const member of raw.members) {
      if (!membersById.has(member.id)) {
        membersById.set(member.id, member);
      }
    }

    const currentParentIds = new Set(parentIdsByChild.get(raw.currentUserId) ?? []);
    const currentChildIds = new Set(childIdsByParent.get(raw.currentUserId) ?? []);
    const currentSpouseIds = new Set(spouseIdsByMember.get(raw.currentUserId) ?? []);
    const currentSiblingIds = new Set(
      this.getSiblingIds(
        raw.currentUserId,
        [...currentParentIds],
        parentChildRelationshipsByParent,
      ),
    );

    const members = raw.members.map((member) => {
      const parentIds = parentIdsByChild.get(member.id) ?? [];
      const childrenIds = childIdsByParent.get(member.id) ?? [];
      const spouseIds = spouseIdsByMember.get(member.id) ?? [];
      const siblingIds = this.getSiblingIds(member.id, parentIds, parentChildRelationshipsByParent);

      return {
        ...member,
        relation: this.getRelationLabel(
          member.id,
          raw.currentUserId,
          membersById,
          currentParentIds,
          currentChildIds,
          currentSpouseIds,
          currentSiblingIds,
        ),
        parentIds: [...new Set(parentIds)],
        spouseIds: [...new Set(spouseIds)],
        siblingIds: [...new Set(siblingIds)],
        childrenIds: [...new Set(childrenIds)],
      };
    });

    const primaryFamily =
      raw.families.find((family) => family.familyId === 'rao-family') ?? raw.families[0];

    return {
      schemaVersion: raw.schemaVersion,
      asOfDate: raw.asOfDate,
      currentUserId: raw.currentUserId,

      // Compatibility values for the existing single-tree UI.
      familyId: primaryFamily?.familyId ?? '',
      familyName: primaryFamily?.familyName ?? '',
      familyDescription: primaryFamily?.description ?? '',
      statistics: {
        generations: this.calculateGenerationCount(primaryFamily, childIdsByParent),
        familyBranches: primaryFamily?.branches.length ?? 0,
      },

      members,
      families: raw.families,
      familyMemberships: raw.familyMemberships,
      relationships: raw.relationships,
      familyPermissions: raw.familyPermissions,
      recentActivity: [],
    };
  }

  private getSiblingIds(
    memberId: number,
    parentIds: number[],
    relationshipsByParent: Map<number, IndexedParentChildRelationship[]>,
  ): number[] {
    const matchingRelationships = new Map<number, number>();

    for (const parentId of parentIds) {
      for (const relationship of relationshipsByParent.get(parentId) ?? []) {
        matchingRelationships.set(relationship.relationshipIndex, relationship.childId);
      }
    }

    const siblingIds = new Set<number>();

    for (const [, childId] of [...matchingRelationships].sort(
      ([firstIndex], [secondIndex]) => firstIndex - secondIndex,
    )) {
      if (childId !== memberId) {
        siblingIds.add(childId);
      }
    }

    return [...siblingIds];
  }

  private getRelationLabel(
    memberId: number,
    currentUserId: number,
    membersById: Map<number, RawFamilyMember>,
    currentParentIds: Set<number>,
    currentChildIds: Set<number>,
    currentSpouseIds: Set<number>,
    currentSiblingIds: Set<number>,
  ): string {
    if (memberId === currentUserId) {
      return 'Me';
    }

    if (currentParentIds.has(memberId)) {
      const member = membersById.get(memberId);
      return member?.gender === 'Female' ? 'Mother' : 'Father';
    }

    if (currentChildIds.has(memberId)) {
      const member = membersById.get(memberId);
      return member?.gender === 'Female' ? 'Daughter' : 'Son';
    }

    if (currentSpouseIds.has(memberId)) {
      return 'Spouse';
    }

    if (currentSiblingIds.has(memberId)) {
      const member = membersById.get(memberId);
      return member?.gender === 'Female' ? 'Sister' : 'Brother';
    }

    return 'Family member';
  }

  private calculateGenerationCount(
    family: FamilyTree | undefined,
    childIdsByParent: Map<number, number[]>,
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

      for (const childId of childIdsByParent.get(memberId) ?? []) {
        if (memberIds.has(childId)) {
          visit(childId, generation + 1);
        }
      }
    };

    family.rootMemberIds.forEach((memberId) => visit(memberId, 1));

    return Math.max(0, ...generationByMember.values());
  }
}
