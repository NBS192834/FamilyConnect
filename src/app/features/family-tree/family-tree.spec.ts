import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import {
  FamilyData,
  FamilyMember,
  FamilyRelationship,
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

  it('should show an access error when no family trees are available', () => {
    const data = createFamilyData();
    const fixture = renderFamilyTree(data, []);
    const component = fixture.componentInstance;

    expect(component.errorMessage()).toBe('You do not currently have access to any family trees.');
    expect(component.isLoading()).toBe(false);
    fixture.destroy();
  });

  it('should show an error when selecting an inaccessible family', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.selectFamily('unknown-family');

    expect(component.errorMessage()).toBe('You do not have access to this family tree.');
    fixture.destroy();
  });

  it('should handle a missing current user in family data', () => {
    const data = createFamilyData();
    data.currentUserId = 999;
    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    expect(component.currentMember()).toBeNull();
    expect(component.isLoading()).toBe(false);
    fixture.destroy();
  });

  it('should return the selected family member count and branch legend', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.memberCount).toBe(10);
    expect(component.branchLegend).toHaveLength(1);
    expect(component.branchLegend[0].branchId).toBe('test-branch');
    fixture.destroy();
  });

  it('should return zero members and an empty legend when no family is selected', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.selectedFamily.set(null);

    expect(component.memberCount).toBe(0);
    expect(component.branchLegend).toEqual([]);
    fixture.destroy();
  });

  it('should find a member by ID and return undefined for an unknown ID', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.member(101)?.name).toBe('Current Member');
    expect(component.member(999)).toBeUndefined();
    fixture.destroy();
  });

  it('should identify the current user', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.isCurrentUser(component.member(101))).toBe(true);
    expect(component.isCurrentUser(component.member(102))).toBe(false);
    fixture.destroy();
  });

  it('should use the member name to generate initials when initials are empty', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;
    const person = { name: 'Ananya Devi Rao', initials: '' };

    expect(component.initials(person)).toBe('AD');
    fixture.destroy();
  });

  it('should preserve existing member initials', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.initials(component.member(101))).toBe('CM');
    fixture.destroy();
  });

  it('should return Relative when the current member is unavailable', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentMember.set(null);
    component.relationLabelCache = new WeakMap();

    expect(component.relationToCurrent(component.member(102))).toBe('Relative');
    fixture.destroy();
  });

  it('should identify direct parent, child and sibling relationships by gender', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentParentIds = new Set([2]);
    component.currentChildIds = new Set([3]);
    component.currentSiblingIds = new Set([4]);

    expect(component.relationToCurrent({ id: 2, gender: 'Female', parentIds: [] })).toBe('Mother');

    expect(component.relationToCurrent({ id: 3, gender: 'Female' })).toBe('Daughter');

    expect(component.relationToCurrent({ id: 4, gender: 'Male' })).toBe('Brother');

    fixture.destroy();
  });

  it('should identify grandparents and grandchildren', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentGrandparentIds = new Set([2]);
    component.currentGrandchildIds = new Set([3]);

    expect(component.relationToCurrent({ id: 2, gender: 'Female', parentIds: [] })).toBe(
      'Grandmother',
    );

    expect(component.relationToCurrent({ id: 3, gender: 'Male', parentIds: [] })).toBe('Grandson');

    fixture.destroy();
  });

  it('should identify aunts, uncles, nieces and nephews', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.parentSiblingIds = new Set([2]);
    component.currentSiblings = [{ id: 4, childrenIds: [3] }];

    expect(component.relationToCurrent({ id: 2, gender: 'Female', parentIds: [] })).toBe('Aunt');

    expect(component.relationToCurrent({ id: 3, gender: 'Male', parentIds: [] })).toBe('Nephew');

    fixture.destroy();
  });

  it('should identify cousins through parents siblings', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.parentSiblingIds = new Set([2]);

    expect(
      component.relationToCurrent({
        id: 3,
        gender: 'Female',
        parentIds: [2],
      }),
    ).toBe('Cousin');

    fixture.destroy();
  });

  it('should identify siblings-in-law through a spouse', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [{ id: 104, siblingIds: [2] }];

    expect(component.relationToCurrent({ id: 2, gender: 'Female', parentIds: [] })).toBe(
      'Sister-in-law',
    );

    fixture.destroy();
  });

  it('should identify parents-in-law and children-in-law', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [{ id: 104, parentIds: [2], siblingIds: [] }];
    component.currentChildren = [{ id: 103, spouseIds: [3] }];

    expect(component.relationToCurrent({ id: 2, gender: 'Female', parentIds: [] })).toBe(
      'Mother-in-law',
    );

    expect(component.relationToCurrent({ id: 3, gender: 'Male', parentIds: [] })).toBe(
      'Son-in-law',
    );

    fixture.destroy();
  });

  it('should identify extended family when no relationship can be established', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(
      component.relationToCurrent({
        id: 999,
        gender: 'Male',
        parentIds: [],
      }),
    ).toBe('Extended family');

    fixture.destroy();
  });

  it('should return null for a missing or invalid date of birth', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.memberAge({ dateOfBirth: '' })).toBeNull();
    expect(component.memberAge({ dateOfBirth: 'invalid-date' })).toBeNull();
    fixture.destroy();
  });

  it('should calculate age using the death date for deceased members', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(
      component.memberAge({
        dateOfBirth: '1980-06-15',
        deathDate: '2020-06-14',
      }),
    ).toBe(39);

    fixture.destroy();
  });

  it('should return null when the calculated age would be negative', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(
      component.memberAge({
        dateOfBirth: '2025-01-01',
        deathDate: '2020-01-01',
      }),
    ).toBeNull();

    fixture.destroy();
  });

  it('should identify deceased members by status or death date', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.isDeceased({ status: 'Deceased', deathDate: null })).toBe(true);
    expect(component.isDeceased({ status: 'Active', deathDate: '2020-01-01' })).toBe(true);
    expect(component.isDeceased({ status: 'Active', deathDate: null })).toBe(false);

    fixture.destroy();
  });

  it('should identify divorced members by status', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.isDivorced({ id: 500, status: 'Divorced' })).toBe(true);

    fixture.destroy();
  });

  it('should return marriage history for a member without exposing the stored array', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    const history = component.marriageHistory(component.member(101));

    expect(history).toHaveLength(3);
    history.pop();
    expect(component.marriageHistory(component.member(101))).toHaveLength(3);

    fixture.destroy();
  });

  it('should use the fallback member lookup when the index does not contain a member', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;
    const extraMember: FamilyMember = {
      ...component.member(101)!,
      id: 500,
      name: 'Fallback Member',
    };

    component.members.set([...component.members(), extraMember]);

    expect(component.member(500)).toBe(extraMember);
    fixture.destroy();
  });

  it('should return generation one for a root member', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.getGeneration(100, new Set([101]), new Set([100]), new Map())).toBe(1);

    fixture.destroy();
  });

  it('should stop generation traversal when a member has already been visited', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.getGeneration(101, new Set([101]), new Set(), new Map(), new Set([101]))).toBe(
      2,
    );

    fixture.destroy();
  });

  it('should return generation two when no parent relationship exists', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.getGeneration(101, new Set([101]), new Set(), new Map())).toBe(2);

    fixture.destroy();
  });

  it('should return generation two when no parent belongs to the family', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    const relationships = new Map<number, FamilyRelationship>([
      [101, { relationshipId: 'missing-parent', type: 'ParentChild', parentIds: [999] }],
    ]);

    expect(component.getGeneration(101, new Set([101]), new Set(), relationships)).toBe(2);

    fixture.destroy();
  });

  it('should identify a member as deceased when their spouse relationship is widowed', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    expect(component.relationToCurrent(component.member(106))).toBe('Wife (deceased)');

    fixture.destroy();
  });

  it('should return a cached relationship label for the same member', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;
    const person = component.member(102);

    const first = component.relationToCurrent(person);
    const calculate = jest.spyOn(component, 'calculateRelationToCurrent');

    const second = component.relationToCurrent(person);

    expect(first).toBe('Former wife');
    expect(second).toBe('Former wife');
    expect(calculate).not.toHaveBeenCalled();

    fixture.destroy();
  });

  it('shows an error when family data fails to load', () => {
    const data = createFamilyData();
    const fixture = renderFamilyTree(data, data.families, new Error('Network failure'));
    const component = fixture.componentInstance;

    expect(component.errorMessage()).toBe('Unable to load the family tree. Please try again.');
    expect(component.isLoading()).toBe(false);

    fixture.destroy();
  });

  it('returns early when selecting a family without loaded family data', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.familyData.set(null);
    component.selectFamily('test-family');

    expect(component.selectedFamilyId()).toBe('test-family');
    expect(component.selectedFamily()?.familyId).toBe('test-family');

    fixture.destroy();
  });

  it('ignores memberships belonging to another family', () => {
    const data = createFamilyData();

    data.familyMemberships.push({
      ...data.familyMemberships[0],
      familyId: 'another-family',
      memberId: 999,
      branchId: 'another-branch',
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    expect(component.memberCount).toBe(10);
    expect(component.branchLegend).toHaveLength(1);
    expect(component.branchLegend[0].branchId).toBe('test-branch');

    fixture.destroy();
  });
  it('handles duplicate members, marriage members, and parent-child relationships', () => {
    const data = createFamilyData();

    data.members.push({ ...data.members[1], name: 'Duplicate Root' });

    data.relationships.push(
      {
        relationshipId: 'duplicate-marriage-members',
        type: 'Marriage',
        memberIds: [101, 101],
      },
      {
        relationshipId: 'duplicate-parent-ids',
        type: 'ParentChild',
        parentIds: [100, 100],
        childId: 101,
      },
      {
        relationshipId: 'duplicate-child-id',
        type: 'ParentChild',
        parentIds: [100],
        childId: 101,
      },
      {
        relationshipId: 'missing-child-id',
        type: 'ParentChild',
        parentIds: [100],
      },
    );

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    expect(component.member(100)?.name).toBe('Root');
    expect(component.membersById.get(100)?.name).toBe('Root');
    expect(component.marriagesByMember.get(101)).toBeDefined();

    fixture.destroy();
  });

  it('handles duplicate memberships and duplicate branch definitions', () => {
    const data = createFamilyData();
    const originalMembership = data.familyMemberships[0];

    data.familyMemberships.push(
      { ...originalMembership },
      {
        ...originalMembership,
        memberId: 101,
      },
    );

    data.families[0].branches.push({
      ...data.families[0].branches[0],
      name: 'Duplicate Branch',
      color: '#ffffff',
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    expect(component.branchLegend).toHaveLength(2);
    expect(component.branchLegend[0].name).toBe('Test Branch');
    expect(component.branchLegend[1].name).toBe('Duplicate Branch');

    fixture.destroy();
  });

  it('handles branch connections with missing members and branch definitions', () => {
    const data = createFamilyData();

    data.familyMemberships = data.familyMemberships.filter(
      (membership) => membership.memberId !== 100,
    );

    data.familyMemberships.push({
      familyId: 'test-family',
      memberId: 103,
      branchId: 'missing-branch',
      membershipType: 'BirthFamily',
    });

    data.relationships.push({
      relationshipId: 'missing-parent-connection',
      type: 'ParentChild',
      parentIds: [999],
      childId: 103,
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    const branch = component.branches().find((view) => view.branch.branchId === 'test-branch');

    expect(branch).toBeDefined();
    expect(branch!.connections.length).toBeGreaterThan(0);

    fixture.destroy();
  });

  it('handles incomplete marriage records and filters groups without two valid spouses', () => {
    const data = createFamilyData();

    data.relationships.push(
      {
        relationshipId: 'missing-marriage-members',
        type: 'Marriage',
      },
      {
        relationshipId: 'missing-spouse',
        type: 'Marriage',
        memberIds: [101, 999],
      },
      {
        relationshipId: 'missing-status-and-date',
        type: 'Marriage',
        memberIds: [101, 104],
      },
      {
        relationshipId: 'wrong-member-count',
        type: 'Marriage',
        memberIds: [101],
      },
    );

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    const branch = component.branches().find((view) => view.branch.branchId === 'test-branch');

    expect(branch).toBeDefined();
    expect(branch!.marriageGroups.every((group) => group.spouses.length === 2)).toBe(true);

    fixture.destroy();
  });

  it('filters branches without marriage groups or standalone members', () => {
    const data = createFamilyData();

    data.families[0].branches.push({
      branchId: 'empty-branch',
      name: 'Empty Branch',
      parentBranchId: null,
      rootMemberIds: [],
      color: '#ffffff',
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;

    expect(component.branches().some((view) => view.branch.branchId === 'empty-branch')).toBe(
      false,
    );

    fixture.destroy();
  });
  it('covers missing branch connection members', () => {
    const data = createFamilyData();

    data.families[0].memberIds.push(999);
    data.familyMemberships.push({
      familyId: 'test-family',
      memberId: 999,
      branchId: 'test-branch',
      membershipType: 'BirthFamily',
    });
    data.relationships.push({
      relationshipId: 'missing-child-member',
      type: 'ParentChild',
      parentIds: [100],
      childId: 999,
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;
    const branch = component.branches().find((view) => view.branch.branchId === 'test-branch');

    expect(branch!.connections.some((connection) => connection.childName === 'Unknown')).toBe(true);

    fixture.destroy();
  });

  it('handles marriage groups without indexed children for the first spouse', () => {
    const data = createFamilyData();

    data.members.push(
      {
        ...data.members[1],
        id: 109,
        name: 'Additional Spouse One',
      },
      {
        ...data.members[1],
        id: 110,
        name: 'Additional Spouse Two',
      },
    );
    data.families[0].memberIds.push(109, 110);
    data.familyMemberships.push(
      {
        familyId: 'test-family',
        memberId: 109,
        branchId: 'test-branch',
        membershipType: 'BirthFamily',
      },
      {
        familyId: 'test-family',
        memberId: 110,
        branchId: 'test-branch',
        membershipType: 'BirthFamily',
      },
    );
    data.relationships.push({
      relationshipId: 'additional-marriage',
      type: 'Marriage',
      memberIds: [109, 110],
      status: 'Active',
    });

    const fixture = renderFamilyTree(data);
    const component = fixture.componentInstance;
    const branch = component.branches().find((view) => view.branch.branchId === 'test-branch');

    const group = branch!.marriageGroups.find(
      (item) => item.relationshipId === 'additional-marriage',
    );

    expect(group).toBeDefined();
    expect(group!.spouses).toHaveLength(2);
    expect(group!.children).toEqual([]);

    fixture.destroy();
  });

  it('returns extended family when an aunt or uncle candidate has no matching marriage', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [];
    component.currentSiblings = [];
    component.parentSiblingIds = new Set([200]);
    component.parentSiblingCandidates = [{ id: 200 }];

    jest.spyOn(component, 'marriageBetween').mockReturnValue(undefined);

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Female',
        parentIds: [],
      }),
    ).toBe('Extended family');

    fixture.destroy();
  });
  it('identifies a spouse sibling as a former in-law after divorce', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [{ id: 104, siblingIds: [500] }];
    jest
      .spyOn(component, 'marriageBetween')
      .mockImplementation((firstId: number, secondId: number) =>
        firstId === 101 && secondId === 104
          ? ({
              relationshipId: 'stubbed-marriage',
              type: 'Marriage',
              memberIds: [101, 104],
              status: 'Divorced',
            } satisfies FamilyRelationship)
          : undefined,
      );

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Male',
        parentIds: [],
      }),
    ).toBe('Former brother-in-law');

    fixture.destroy();
  });

  it('identifies a sibling spouse as a former in-law after divorce', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [];
    component.currentSiblings = [{ id: 200, childrenIds: [] }];
    jest
      .spyOn(component, 'marriageBetween')
      .mockImplementation((firstId: number, secondId: number) =>
        firstId === 200 && secondId === 500
          ? ({
              relationshipId: 'stubbed-marriage',
              type: 'Marriage',
              memberIds: [200, 500],
              status: 'Divorced',
            } satisfies FamilyRelationship)
          : undefined,
      );

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Female',
        parentIds: [],
      }),
    ).toBe('Former sister-in-law');

    fixture.destroy();
  });

  it('identifies a sibling spouse as a deceased in-law', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [];
    component.currentSiblings = [{ id: 200, childrenIds: [] }];
    jest
      .spyOn(component, 'marriageBetween')
      .mockImplementation((firstId: number, secondId: number) =>
        firstId === 200 && secondId === 500
          ? ({
              relationshipId: 'stubbed-marriage',
              type: 'Marriage',
              memberIds: [200, 500],
              status: 'Widowed',
            } satisfies FamilyRelationship)
          : undefined,
      );

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Female',
        parentIds: [],
        status: 'Deceased',
        deathDate: '2020-01-01',
      }),
    ).toBe('Sister-in-law (deceased)');

    fixture.destroy();
  });

  it('skips the member when checking spouses of aunts and uncles', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [];
    component.currentSiblings = [];
    component.parentSiblingIds = new Set<number>();
    component.parentSiblingCandidates = [{ id: 500 }];

    const marriageSpy = jest.spyOn(component, 'marriageBetween');

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Male',
        parentIds: [],
      }),
    ).toBe('Extended family');

    expect(marriageSpy).toHaveBeenCalledWith(101, 500);
    expect(marriageSpy).not.toHaveBeenCalledWith(500, 500);

    fixture.destroy();
  });
  it('identifies an aunt or uncle by marriage', () => {
    const fixture = renderFamilyTree();
    const component = fixture.componentInstance;

    component.currentSpouses = [];
    component.currentSiblings = [];
    component.parentSiblingIds = new Set([200]);
    component.parentSiblingCandidates = [{ id: 200 }];
    jest
      .spyOn(component, 'marriageBetween')
      .mockImplementation((firstId: number, secondId: number) =>
        firstId === 200 && secondId === 500
          ? ({
              relationshipId: 'stubbed-marriage',
              type: 'Marriage',
              memberIds: [200, 500],
              status: 'Active',
            } satisfies FamilyRelationship)
          : undefined,
      );

    expect(
      component.relationToCurrent({
        id: 500,
        gender: 'Male',
        parentIds: [],
      }),
    ).toBe('Uncle by marriage');

    fixture.destroy();
  });
});

function renderFamilyTree(
  data: FamilyData = createFamilyData(),
  accessibleFamilies = data.families,
  loadError?: Error,
): ComponentFixture<FamilyTreeComponent> {
  const familyService = {
    getFamilyData: jest.fn(() => (loadError ? throwError(() => loadError) : of(data))),
    getAccessibleFamiliesFromData: jest.fn(() => accessibleFamilies),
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
