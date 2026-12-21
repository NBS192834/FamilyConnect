import {
  FamilyData,
  FamilyMember,
} from '../app/core/services/family-members.service';

export function createMockFamilyMember(
  id: number,
  name: string,
  overrides: Partial<FamilyMember> = {},
): FamilyMember {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return {
    id,
    name,
    email: `${name.toLowerCase().replaceAll(' ', '.')}@example.com`,
    phone: '',
    relation: id === 1 ? 'Me' : 'Family member',
    status: 'Active',
    gender: '',
    dateOfBirth: '',
    joinedAt: '',
    address: '',
    initials,
    bio: '',
    privacy: '',
    occupation: '',
    deathDate: null,
    parentIds: [],
    spouseIds: [],
    siblingIds: [],
    childrenIds: [],
    ...overrides,
  };
}

export function createDashboardFamilyData(
  overrides: Partial<FamilyData> = {},
): FamilyData {
  return {
    schemaVersion: 1,
    asOfDate: '2026-12-20',
    currentUserId: 1,
    familyId: 'family-1',
    familyName: 'Rao Family',
    familyDescription: 'Our family history',
    statistics: {
      generations: 4,
      familyBranches: 3,
    },
    members: [
      createMockFamilyMember(1, 'Raghav Rao'),
      createMockFamilyMember(2, 'Kamala Rao', {
        status: 'Pending',
      }),
      createMockFamilyMember(3, 'Arjun Rao', {
        status: 'Pending',
      }),
    ],
    families: [],
    familyMemberships: [],
    relationships: [],
    familyPermissions: [],
    recentActivity: [
      {
        id: 1,
        memberId: 1,
        action: 'updated the family profile',
        time: 'Today',
      },
      {
        id: 2,
        memberId: 999,
        action: 'added a family event',
        time: 'Yesterday',
      },
    ],
    ...overrides,
  };
}
