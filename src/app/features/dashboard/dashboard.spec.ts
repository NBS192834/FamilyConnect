import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { FamilyData, FamilyMembersService } from '../../core/services/family-members.service';
import { Dashboard } from './dashboard';
import { createDashboardFamilyData } from '../../../testing/mock-data';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let service: { getFamilyData: jest.Mock };

  beforeEach(async () => {
    service = {
      getFamilyData: jest.fn().mockReturnValue(of(createDashboardFamilyData())),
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
        createDashboardFamilyData({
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

    const values = Array.from(element.querySelectorAll('.stat-value')).map(
      (item) => item.textContent?.trim(),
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

    response.next(createDashboardFamilyData());
    fixture.detectChanges();

    expect(element.querySelector('[role="status"]')).toBeNull();

    response.complete();
  });

  it('should display an error when family data loading fails', () => {
    service.getFamilyData.mockReturnValue(
      throwError(() => new Error('Network error')),
    );

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const error = element.querySelector('[role="alert"]');

    expect(error?.textContent).toContain(
      'Unable to load dashboard data. Please try again.',
    );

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
