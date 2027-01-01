import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  FamilyData,
  FamilyMember,
  FamilyMembersService,
} from '../../core/services/family-members.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let service: { getFamilyData: jest.Mock };

  beforeEach(async () => {
    service = {
      getFamilyData: jest.fn().mockReturnValue(of(createDashboardTestData())),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        {
          provide: FamilyMembersService,
          useValue: service,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the dashboard', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should request family data on initialization', () => {
    fixture.detectChanges();

    expect(service.getFamilyData).toHaveBeenCalledTimes(1);
  });

  it('should display the family name and description', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toContain('Rao Family');
    expect(element.querySelector('.welcome-description')?.textContent).toContain(
      'Our family history',
    );
  });

  it('should calculate all four dashboard statistics', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const cards = Array.from(element.querySelectorAll('.stat-card'));

    expect(cards).toHaveLength(4);

    expect(cards.map((card) => card.textContent)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Family Members'),
        expect.stringContaining('3'),
        expect.stringContaining('Generations'),
        expect.stringContaining('4'),
        expect.stringContaining('Pending Requests'),
        expect.stringContaining('2'),
        expect.stringContaining('Family Branches'),
      ]),
    );
  });

  it('should map recent activity to the correct member', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const activity = element.querySelectorAll('.activity-item');

    expect(activity).toHaveLength(2);
    expect(activity[0].textContent).toContain('Raghav Rao');
    expect(activity[0].textContent).toContain('RR');
    expect(activity[1].textContent).toContain('Family member');
    expect(activity[1].textContent).toContain('?');
  });

  it('should display pending members as pending requests', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const requests = element.querySelectorAll('.request-item');

    expect(requests).toHaveLength(2);
    expect(requests[0].textContent).toContain('Kamala Rao');
    expect(requests[0].textContent).toContain('Proposed relation: Family member');
    expect(requests[1].textContent).toContain('Arjun Rao');
  });

  it('should display empty statistics and lists when there are no members', () => {
    service.getFamilyData.mockReturnValue(
      of(
        createDashboardTestData({
          members: [],
          recentActivity: [],
          statistics: {
            generations: 0,
            familyBranches: 0,
          },
        }),
      ),
    );

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.stat-card')).toHaveLength(4);
    expect(element.querySelectorAll('.activity-item')).toHaveLength(0);
    expect(element.querySelectorAll('.request-item')).toHaveLength(0);

    const values = Array.from(element.querySelectorAll('.stat-value')).map((item) =>
      item.textContent?.trim(),
    );

    expect(values).toEqual(['0', '0', '0', '0']);
  });

  it('should show loading state until family data is received', () => {
    const response = new Subject<FamilyData>();
    service.getFamilyData.mockReturnValue(response.asObservable());

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      'Loading family data...',
    );

    response.next(createDashboardTestData());
    fixture.detectChanges();

    expect(element.querySelector('[role="status"]')).toBeNull();

    response.complete();
  });

  it('should display an error when family data loading fails', () => {
    service.getFamilyData.mockReturnValue(throwError(() => new Error('Network error')));

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const error = element.querySelector('[role="alert"]');

    expect(error?.textContent).toContain('Unable to load dashboard data. Please try again.');

    expect(element.querySelector('[role="status"]')).toBeNull();
  });

  it('should unsubscribe from family data when the component is destroyed', () => {
    const teardown = jest.fn();

    service.getFamilyData.mockReturnValue(
      new Observable<FamilyData>(() => {
        return () => teardown();
      }),
    );

    fixture.detectChanges();

    expect(teardown).not.toHaveBeenCalled();

    fixture.destroy();

    expect(teardown).toHaveBeenCalledTimes(1);
  });
});

function createDashboardTestData(overrides: Partial<FamilyData> = {}): FamilyData {
  const createMember = (
    id: number,
    name: string,
    status: FamilyMember['status'] = 'Active',
  ): FamilyMember => {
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
      status,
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
    };
  };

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
      createMember(1, 'Raghav Rao'),
      createMember(2, 'Kamala Rao', 'Pending'),
      createMember(3, 'Arjun Rao', 'Pending'),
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
