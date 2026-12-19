import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FamilyData, FamilyTree, FamilyMembersService } from './family-members.service';

describe('FamilyMembersService', () => {
  let service: FamilyMembersService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FamilyMembersService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('filters visible families for the current user and sorts them by dropdown order', () => {
    const laterFamily = createFamily('later-family', 2);
    const earlierFamily = createFamily('earlier-family', 1);
    const hiddenFamily = createFamily('hidden-family', 0);
    const data: FamilyData = {
      schemaVersion: 1,
      asOfDate: '',
      currentUserId: 7,
      familyId: '',
      familyName: '',
      familyDescription: '',
      statistics: { generations: 0, familyBranches: 0 },
      members: [],
      families: [laterFamily, hiddenFamily, earlierFamily],
      familyMemberships: [],
      relationships: [],
      familyPermissions: [
        {
          familyId: laterFamily.familyId,
          userId: 7,
          role: 'Viewer',
          canView: true,
          canEdit: false,
          canManageMembers: false,
          canManagePermissions: false,
        },
        {
          familyId: earlierFamily.familyId,
          userId: 7,
          role: 'Viewer',
          canView: true,
          canEdit: false,
          canManageMembers: false,
          canManagePermissions: false,
        },
        {
          familyId: hiddenFamily.familyId,
          userId: 7,
          role: 'Viewer',
          canView: false,
          canEdit: false,
          canManageMembers: false,
          canManagePermissions: false,
        },
      ],
      recentActivity: [],
    };

    expect(service.getAccessibleFamiliesFromData(data)).toEqual([earlierFamily, laterFamily]);
  });

  it('derives the same ordered relationships and generations from relationship records', () => {
    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));
    httpTestingController
      .expectOne('/mock-api/family-connect.json')
      .flush(createRelationshipFixture());

    expect(
      result?.members.map((member) => ({
        id: member.id,
        relation: member.relation,
        parentIds: member.parentIds,
        spouseIds: member.spouseIds,
        siblingIds: member.siblingIds,
        childrenIds: member.childrenIds,
      })),
    ).toEqual([
      {
        id: 1,
        relation: 'Me',
        parentIds: [2, 3],
        spouseIds: [5],
        siblingIds: [4, 7],
        childrenIds: [7, 6],
      },
      {
        id: 2,
        relation: 'Father',
        parentIds: [],
        spouseIds: [],
        siblingIds: [],
        childrenIds: [1, 4, 7],
      },
      {
        id: 3,
        relation: 'Mother',
        parentIds: [],
        spouseIds: [],
        siblingIds: [],
        childrenIds: [1, 4],
      },
      {
        id: 4,
        relation: 'Sister',
        parentIds: [2, 3],
        spouseIds: [],
        siblingIds: [1, 7],
        childrenIds: [],
      },
      {
        id: 5,
        relation: 'Spouse',
        parentIds: [],
        spouseIds: [1],
        siblingIds: [],
        childrenIds: [6],
      },
      {
        id: 6,
        relation: 'Daughter',
        parentIds: [1, 5],
        spouseIds: [],
        siblingIds: [7],
        childrenIds: [],
      },
      {
        id: 7,
        relation: 'Son',
        parentIds: [1, 2],
        spouseIds: [],
        siblingIds: [1, 4, 6],
        childrenIds: [],
      },
    ]);
    expect(result?.statistics.generations).toBe(3);
  });
});

function createFamily(familyId: string, dropdownOrder: number): FamilyTree {
  return {
    familyId,
    familyName: familyId,
    description: '',
    rootMemberIds: [],
    memberIds: [],
    parentFamilyId: null,
    dropdownOrder,
    branches: [],
  };
}

function createRelationshipFixture() {
  const member = (id: number, name: string, gender: string) => ({
    id,
    name,
    gender,
    dateOfBirth: '',
    email: '',
    phone: '',
    address: '',
    initials: '',
    bio: '',
    status: 'Active',
    deathDate: null,
    privacy: '',
    occupation: '',
    joinedAt: '',
  });

  return {
    schemaVersion: 1,
    asOfDate: '',
    currentUserId: 1,
    members: [
      member(1, 'Current', 'Male'),
      member(2, 'Father', 'Male'),
      member(3, 'Mother', 'Female'),
      member(4, 'Sister', 'Female'),
      member(5, 'Spouse', 'Female'),
      member(6, 'Daughter', 'Female'),
      member(7, 'Brother', 'Male'),
    ],
    families: [
      {
        familyId: 'test-family',
        familyName: 'Test Family',
        description: '',
        rootMemberIds: [2, 3],
        memberIds: [1, 2, 3, 4, 5, 6, 7],
        parentFamilyId: null,
        dropdownOrder: 1,
        branches: [],
      },
    ],
    familyMemberships: [],
    relationships: [
      {
        relationshipId: 'marriage-current',
        type: 'Marriage',
        memberIds: [1, 5],
        status: 'Active',
      },
      {
        relationshipId: 'parents-current',
        type: 'ParentChild',
        parentIds: [2, 3],
        childId: 1,
      },
      {
        relationshipId: 'parents-sister',
        type: 'ParentChild',
        parentIds: [2, 3],
        childId: 4,
      },
      {
        relationshipId: 'parents-brother',
        type: 'ParentChild',
        parentIds: [1, 2],
        childId: 7,
      },
      {
        relationshipId: 'parents-daughter',
        type: 'ParentChild',
        parentIds: [1, 5],
        childId: 6,
      },
    ],
    familyPermissions: [],
    marriageStatusOptions: ['Active', 'Divorced', 'Widowed'],
    memberStatusOptions: ['Active', 'Deceased', 'Divorced'],
    permissionRoleOptions: ['Owner', 'Admin', 'Member', 'Viewer', 'None'],
  };
}
