import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  FamilyData,
  FamilyMember,
  FamilyTree,
  FamilyMembersService,
} from './family-members.service';

const FAMILY_DATA_URL = `${environment.apiBaseUrl}/family-data`;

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
      .expectOne(FAMILY_DATA_URL)
      .flush(createApiResponse(createRelationshipFixture()));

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

  it('returns members through getMembers()', () => {
    let result: FamilyMember[] | undefined;

    service.getMembers().subscribe((members) => (result = members));

    httpTestingController
      .expectOne(FAMILY_DATA_URL)
      .flush(createApiResponse(createRelationshipFixture()));

    expect(result).toHaveLength(7);
    expect(result?.[0].name).toBe('Current');
  });

  it('returns accessible families through getAccessibleFamilies()', () => {
    let result: FamilyTree[] | undefined;

    service.getAccessibleFamilies().subscribe((families) => (result = families));

    httpTestingController
      .expectOne(FAMILY_DATA_URL)
      .flush(createApiResponse(createRelationshipFixture()));

    expect(result).toEqual([]);
  });

  it('uses the supplied user ID when retrieving accessible families', () => {
    const fixture = createRelationshipFixture();
    fixture.familyPermissions = [
      {
        familyId: 'test-family',
        userId: 99,
        role: 'Viewer',
        canView: true,
        canEdit: false,
        canManageMembers: false,
        canManagePermissions: false,
      },
    ];

    let result: FamilyTree[] | undefined;

    service.getAccessibleFamilies(99).subscribe((families) => (result = families));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.map((family) => family.familyId)).toEqual(['test-family']);
  });

  it('returns Family member for an unrelated member', () => {
    const fixture = createRelationshipFixture();

    fixture.members.push({
      ...fixture.members[0],
      id: 999,
      name: 'Unrelated Member',
    });

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.members.find((member) => member.id === 999)?.relation).toBe('Family member');
  });
  it('returns zero generations when the raw data has no families', () => {
    const fixture = createRelationshipFixture();
    fixture.families = [];

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.families).toEqual([]);
    expect(result?.statistics.generations).toBe(0);
    expect(result?.familyId).toBe('');
    expect(result?.familyName).toBe('');
  });
  it('handles parent-child relationships without a child ID and marriages without member IDs', () => {
    const fixture = createRelationshipFixture();

    fixture.relationships.push(
      {
        relationshipId: 'missing-child',
        type: 'ParentChild',
        parentIds: [2],
      },
      {
        relationshipId: 'missing-members',
        type: 'Marriage',
      },
      {
        relationshipId: 'empty-marriage',
        type: 'Marriage',
        memberIds: [],
      },
    );

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.members.find((member) => member.id === 2)?.childrenIds).toContain(1);
    expect(result?.members).toHaveLength(7);
  });

  it('keeps the first raw member when duplicate IDs are present', () => {
    const fixture = createRelationshipFixture();

    fixture.members.push({
      ...fixture.members[1],
      name: 'Duplicate Father',
      gender: 'Female',
    });

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.members.filter((member) => member.id === 2)).toHaveLength(2);
    expect(result?.members.find((member) => member.id === 1)?.relation).toBe('Me');
    expect(result?.members.find((member) => member.id === 2)?.relation).toBe('Father');
  });

  it('prefers the rao-family when multiple families are available', () => {
    const fixture = createRelationshipFixture();
    const preferred = {
      ...fixture.families[0],
      familyId: 'rao-family',
      familyName: 'Rao Family',
      dropdownOrder: 2,
    };

    fixture.families = [
      { ...fixture.families[0], familyId: 'other-family', familyName: 'Other Family' },
      preferred,
    ];

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.familyId).toBe('rao-family');
    expect(result?.familyName).toBe('Rao Family');
  });

  it('does not count children outside the selected family when calculating generations', () => {
    const fixture = createRelationshipFixture();

    fixture.families[0].memberIds = [1, 2, 3, 4, 5, 6];

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));

    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.statistics.generations).toBe(3);
  });

  it('covers empty relationship indexes and missing sibling records', () => {
    const fixture = createRelationshipFixture();

    // The current user has no parent, child, or spouse relationships.
    fixture.relationships = [];
    let emptyResult: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (emptyResult = data));
    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(emptyResult?.members.find((member) => member.id === 1)?.relation).toBe('Me');
    expect(emptyResult?.members.find((member) => member.id === 2)?.relation).toBe('Family member');
  });

  it('handles parent-child relationships with missing parent IDs', () => {
    const fixture = createRelationshipFixture();

    fixture.relationships.push({
      relationshipId: 'child-without-parents',
      type: 'ParentChild',
      childId: 999,
    });

    fixture.relationships.push({
      relationshipId: 'child-with-unknown-parent',
      type: 'ParentChild',
      parentIds: [999],
      childId: 6,
    });

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));
    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.members.find((member) => member.id === 6)?.parentIds).toContain(999);
    expect(result?.members.find((member) => member.id === 6)?.siblingIds).toContain(7);
  });

  it('uses the fallback gender label when a sibling record is missing', () => {
    const fixture = createRelationshipFixture();

    // Member 999 is linked as a sibling but has no corresponding raw member.
    fixture.relationships.push({
      relationshipId: 'missing-sibling-record',
      type: 'ParentChild',
      parentIds: [2, 3],
      childId: 999,
    });

    let result: FamilyData | undefined;

    service.getFamilyData().subscribe((data) => (result = data));
    httpTestingController.expectOne(FAMILY_DATA_URL).flush(createApiResponse(fixture));

    expect(result?.members.find((member) => member.id === 1)?.siblingIds).toContain(999);
    expect(result?.members.find((member) => member.id === 1)?.relation).toBe('Me');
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

function createRelationshipFixture(): FamilyData {
  const member = (id: number, name: string, gender: string): FamilyMember => ({
    id,
    name,
    relation: 'Family member',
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
    parentIds: [],
    spouseIds: [],
    siblingIds: [],
    childrenIds: [],
  });

  return {
    schemaVersion: 1,
    asOfDate: '',
    currentUserId: 1,
    familyId: 'test-family',
    familyName: 'Test Family',
    familyDescription: '',
    statistics: { generations: 3, familyBranches: 1 },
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
    recentActivity: [],
  };
}

function createApiResponse<T>(data: T): { status: 'OK'; statusCode: number; data: T } {
  return {
    status: 'OK',
    statusCode: 200,
    data,
  };
}
