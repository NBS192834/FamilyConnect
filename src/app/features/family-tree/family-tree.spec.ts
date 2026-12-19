import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import {
  FamilyData,
  FamilyMember,
  FamilyMembersService,
} from '../../core/services/family-members.service';
import { FamilyTree as FamilyTreeComponent } from './family-tree';

describe('FamilyTree', () => {
  it('preserves branch ordering, marriage history, divorce, and deceased presentation', () => {
    const element = renderFamilyTree().nativeElement as HTMLElement;
    const standaloneNames = Array.from(
      element.querySelectorAll('.standalone-members .node-name'),
    ).map((node) => node.textContent?.trim());
    expect(standaloneNames).toEqual(['Alpha Branch Member', 'Zebra Branch Member']);

    const marriageLabels = Array.from(element.querySelectorAll('.marriage-status')).map((node) =>
      node.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(marriageLabels).toEqual([
      'Previous marriage · 2000-01-01',
      'Marriage · 2010-01-01',
      'Widowed marriage · 2015-01-01',
    ]);

    const spouseNodes = Array.from(
      element.querySelectorAll('.spouse-row .member-node'),
    ) as HTMLElement[];
    const spouseNode = (name: string) =>
      spouseNodes.find((node) => node.querySelector('.node-name')?.textContent?.trim() === name);

    expect(spouseNode('Former Spouse')?.querySelector('.node-relation')?.textContent?.trim()).toBe(
      'Former wife',
    );
    expect(spouseNode('Former Spouse')?.classList.contains('divorced-node')).toBe(true);
    expect(
      spouseNode('Deceased Spouse')?.querySelector('.node-relation')?.textContent?.trim(),
    ).toBe('Wife (deceased)');
    expect(spouseNode('Deceased Spouse')?.classList.contains('deceased-node')).toBe(true);
    expect(
      Array.from(element.querySelectorAll('.children-row .node-name')).map((node) =>
        node.textContent?.trim(),
      ),
    ).toEqual(['First Child', 'Second Child']);
  });

  it('renders the root couple only in Family Roots and retains descendant marriages', () => {
    const element = renderFamilyTree().nativeElement as HTMLElement;
    const rootNames = Array.from(element.querySelectorAll('.root-members .node-name')).map((node) =>
      node.textContent?.trim(),
    );
    const branchNames = Array.from(
      element.querySelectorAll('.family-branch .member-node .node-name'),
    ).map((node) => node.textContent?.trim());
    const allNames = Array.from(element.querySelectorAll('.member-node .node-name')).map((node) =>
      node.textContent?.trim(),
    );

    expect(rootNames).toEqual(['Root Spouse', 'Root']);
    expect(branchNames).not.toContain('Root Spouse');
    expect(branchNames).not.toContain('Root');
    expect(allNames.filter((name) => name === 'Root Spouse')).toHaveLength(1);
    expect(allNames.filter((name) => name === 'Root')).toHaveLength(1);
    expect(element.querySelectorAll('.marriage-status')).toHaveLength(3);
    expect(
      Array.from(element.querySelectorAll('.spouse-row .node-name')).map((node) =>
        node.textContent?.trim(),
      ),
    ).toEqual([
      'Current Member',
      'Former Spouse',
      'Current Member',
      'Current Spouse',
      'Current Member',
      'Deceased Spouse',
    ]);
  });
});

function renderFamilyTree(): ComponentFixture<FamilyTreeComponent> {
  const data = createFamilyData();
  const familyService = {
    getFamilyData: jest.fn(() => of(data)),
    getAccessibleFamiliesFromData: jest.fn(() => data.families),
  } satisfies Pick<FamilyMembersService, 'getFamilyData' | 'getAccessibleFamiliesFromData'>;

  TestBed.configureTestingModule({
    imports: [FamilyTreeComponent],
    providers: [provideRouter([]), { provide: FamilyMembersService, useValue: familyService }],
  });

  const fixture = TestBed.createComponent(FamilyTreeComponent);
  fixture.detectChanges();
  return fixture;
}

function createFamilyData(): FamilyData {
  const member = (
    id: number,
    name: string,
    gender: string,
    relation: string,
    overrides: Partial<FamilyMember> = {},
  ): FamilyMember => ({
    id,
    name,
    email: '',
    phone: '',
    relation,
    status: 'Active',
    gender,
    dateOfBirth: '',
    joinedAt: '',
    address: '',
    initials: '',
    bio: '',
    privacy: '',
    occupation: '',
    deathDate: null,
    parentIds: [],
    spouseIds: [],
    siblingIds: [],
    childrenIds: [],
    ...overrides,
  });

  const members = [
    member(99, 'Root Spouse', 'Female', 'Mother', { spouseIds: [100] }),
    member(100, 'Root', 'Male', 'Father', {
      spouseIds: [99],
      childrenIds: [101, 107, 108],
    }),
    member(101, 'Current Member', 'Male', 'Me', {
      parentIds: [100],
      spouseIds: [102, 104, 106],
      childrenIds: [103, 105],
    }),
    member(102, 'Former Spouse', 'Female', 'Former wife', {
      status: 'Divorced',
      spouseIds: [101],
      childrenIds: [103],
    }),
    member(103, 'First Child', 'Male', 'Son', { parentIds: [101, 102] }),
    member(104, 'Current Spouse', 'Female', 'Wife', {
      spouseIds: [101],
      childrenIds: [105],
    }),
    member(105, 'Second Child', 'Female', 'Daughter', { parentIds: [101, 104] }),
    member(106, 'Deceased Spouse', 'Female', 'Wife (deceased)', {
      status: 'Deceased',
      deathDate: '2020-01-01',
      spouseIds: [101],
    }),
    member(107, 'Zebra Branch Member', 'Male', 'Nephew', { parentIds: [100] }),
    member(108, 'Alpha Branch Member', 'Female', 'Niece', { parentIds: [100] }),
  ];

  const family = {
    familyId: 'test-family',
    familyName: 'Test Family',
    description: '',
    rootMemberIds: [99, 100],
    memberIds: members.map((person) => person.id),
    parentFamilyId: null,
    dropdownOrder: 1,
    branches: [
      {
        branchId: 'test-branch',
        name: 'Test Branch',
        parentBranchId: null,
        rootMemberIds: [99, 100],
        color: '#000000',
      },
    ],
  };

  return {
    schemaVersion: 1,
    asOfDate: '',
    currentUserId: 101,
    familyId: family.familyId,
    familyName: family.familyName,
    familyDescription: '',
    statistics: { generations: 3, familyBranches: 1 },
    members,
    families: [family],
    familyMemberships: members.map((person) => ({
      familyId: family.familyId,
      memberId: person.id,
      branchId: 'test-branch',
      membershipType: 'BirthFamily',
    })),
    relationships: [
      {
        relationshipId: 'root-marriage',
        type: 'Marriage',
        memberIds: [99, 100],
        status: 'Active',
        marriageDate: '1968-05-18',
      },
      { relationshipId: 'root-current', type: 'ParentChild', parentIds: [100], childId: 101 },
      { relationshipId: 'root-zebra', type: 'ParentChild', parentIds: [100], childId: 107 },
      { relationshipId: 'root-alpha', type: 'ParentChild', parentIds: [100], childId: 108 },
      {
        relationshipId: 'former-marriage',
        type: 'Marriage',
        memberIds: [101, 102],
        status: 'Divorced',
        marriageDate: '2000-01-01',
      },
      { relationshipId: 'former-child', type: 'ParentChild', parentIds: [101, 102], childId: 103 },
      {
        relationshipId: 'current-marriage',
        type: 'Marriage',
        memberIds: [101, 104],
        status: 'Active',
        marriageDate: '2010-01-01',
      },
      { relationshipId: 'current-child', type: 'ParentChild', parentIds: [101, 104], childId: 105 },
      {
        relationshipId: 'widowed-marriage',
        type: 'Marriage',
        memberIds: [101, 106],
        status: 'Widowed',
        marriageDate: '2015-01-01',
      },
    ],
    familyPermissions: [],
    recentActivity: [],
  };
}
