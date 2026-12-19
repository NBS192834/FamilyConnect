import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { FamilyData, FamilyTree, FamilyMembersService } from './family-members.service';

describe('FamilyMembersService', () => {
  let service: FamilyMembersService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient()],
    });
    service = TestBed.inject(FamilyMembersService);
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
