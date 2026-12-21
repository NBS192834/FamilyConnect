import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { finalize } from 'rxjs/operators';

import {
  FamilyData,
  FamilyMember,
  FamilyMembersService,
} from '../../core/services/family-members.service';
import { MemberDetails } from './member-details';

describe('MemberDetails', () => {
  let fixture: ComponentFixture<MemberDetails>;
  let component: MemberDetails;
  let routeParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let familyService: { getFamilyData: jest.Mock };

  const createMember = (
    overrides: Partial<FamilyMember> = {},
  ): FamilyMember => ({
    id: 1,
    name: 'Raghav Rao',
    email: 'raghav@example.com',
    phone: '9876543210',
    relation: 'Me',
    status: 'Active',
    gender: 'Male',
    dateOfBirth: '1980-01-15',
    joinedAt: '2024-01-01',
    address: 'Hyderabad',
    initials: 'RR',
    bio: 'Family administrator.',
    privacy: 'Family',
    occupation: 'Engineer',
    deathDate: null,
    parentIds: [],
    spouseIds: [],
    siblingIds: [],
    childrenIds: [],
    ...overrides,
  });

  const member = createMember();

  const mother = createMember({
    id: 2,
    name: 'Kamala Rao',
    email: 'kamala@example.com',
    relation: 'Mother',
    gender: 'Female',
    initials: 'KR',
  });

  const spouse = createMember({
    id: 3,
    name: 'Ananya Rao',
    email: 'ananya@example.com',
    relation: 'Spouse',
    gender: 'Female',
    initials: 'AR',
  });

  const child = createMember({
    id: 4,
    name: 'Arjun Rao',
    email: 'arjun@example.com',
    relation: 'Son',
    gender: 'Male',
    initials: 'AR',
  });

  const familyData = (members: FamilyMember[]): FamilyData =>
    ({ members }) as FamilyData;

  const getElement = <T extends HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector) as T;

  const setup = (
    id = '1',
    response: Observable<FamilyData> = of(
      familyData([
        member,
        mother,
        spouse,
        child,
      ]),
    ),
  ): void => {
    routeParams = new BehaviorSubject(convertToParamMap({ id }));
    familyService = {
      getFamilyData: jest.fn().mockReturnValue(response),
    };

    TestBed.configureTestingModule({
      imports: [MemberDetails],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: routeParams.asObservable() },
        },
        {
          provide: FamilyMembersService,
          useValue: familyService,
        },
      ],
    });

    fixture = TestBed.createComponent(MemberDetails);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create the member details component', () => {
    setup();

    expect(component).toBeTruthy();
  });

  it('should load the selected member during initialization', () => {
    setup();

    expect(familyService.getFamilyData).toHaveBeenCalledTimes(1);
    expect(getElement('h2').textContent).toContain('Raghav Rao');
    expect(getElement('.status').textContent).toContain('Active');
  });

  it('should display the selected member personal information', () => {
    setup();

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('Raghav Rao');
    expect(content).toContain('Me');
    expect(content).toContain('raghav@example.com');
    expect(content).toContain('9876543210');
    expect(content).toContain('1980-01-15');
    expect(content).toContain('2024-01-01');
    expect(content).toContain('Hyderabad');
  });

  it('should display parent, spouse and child relationships', () => {
    setup(
      '1',
      of(
        familyData([
          createMember({
            parentIds: [2],
            spouseIds: [3],
            childrenIds: [4],
          }),
          mother,
          spouse,
          child,
        ]),
      ),
    );

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('Kamala Rao');
    expect(content).toContain('Ananya Rao');
    expect(content).toContain('Arjun Rao');
  });

  it('should display the member biography when available', () => {
    setup();

    expect(getElement('.bio').textContent).toContain(
      'Family administrator.',
    );
  });

  it('should not display the biography section when bio is empty', () => {
    setup(
      '1',
      of(familyData([createMember({ bio: '' })])),
    );

    expect(fixture.nativeElement.querySelector('.bio')).toBeNull();
  });

  it('should display Not provided for empty personal information', () => {
    setup(
      '1',
      of(
        familyData([
          createMember({
            email: '',
            phone: '',
            gender: '',
            dateOfBirth: '',
            joinedAt: '',
            address: '',
          }),
        ]),
      ),
    );

    const information = getElement('.information-grid').textContent;

    expect(information).toContain('Not provided');
  });

  it('should display the pending status class for a pending member', () => {
    setup(
      '1',
      of(familyData([createMember({ status: 'Pending' })])),
    );

    expect(getElement('.status').classList).toContain('pending');
  });

  it('should display empty relationship messages when no relatives exist', () => {
    setup(
      '1',
      of(familyData([createMember()])),
    );

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('No parent information available.');
    expect(content).toContain('No spouse information available.');
    expect(content).toContain('No children information available.');
  });

  it('should display multiple parents, spouses and children', () => {
    const secondParent = createMember({
      id: 5,
      name: 'Vikram Rao',
      initials: 'VR',
    });

    const secondChild = createMember({
      id: 6,
      name: 'Priya Rao',
      initials: 'PR',
    });

    setup(
      '1',
      of(
        familyData([
          createMember({
            parentIds: [2, 5],
            spouseIds: [3],
            childrenIds: [4, 6],
          }),
          mother,
          secondParent,
          spouse,
          child,
          secondChild,
        ]),
      ),
    );

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('Kamala Rao');
    expect(content).toContain('Vikram Rao');
    expect(content).toContain('Arjun Rao');
    expect(content).toContain('Priya Rao');
  });

  it.each(['0', '-1', 'abc', '1.5', ''])(
    'should display an invalid ID error for route ID "%s"',
    (id) => {
      setup(id);

      expect(getElement('[role="alert"]').textContent).toContain(
        'Invalid family member ID.',
      );
      expect(familyService.getFamilyData).not.toHaveBeenCalled();
    },
  );

  it('should display an error when the requested member does not exist', () => {
    setup('99');

    expect(getElement('[role="alert"]').textContent).toContain(
      'Family member not found.',
    );
  });

  it('should display an error when family data loading fails', () => {
    setup(
      '1',
      throwError(() => new Error('Request failed')),
    );

    expect(getElement('[role="alert"]').textContent).toContain(
      'Unable to load family member details.',
    );
  });

  it('should clear the previous member when the route ID changes', () => {
    setup();

    routeParams.next(convertToParamMap({ id: '2' }));
    fixture.detectChanges();

    expect(getElement('h2').textContent).toContain('Kamala Rao');
    expect(getElement('h2').textContent).not.toContain('Raghav Rao');
    expect(familyService.getFamilyData).toHaveBeenCalledTimes(2);
  });

  it('should clear previous relationship data when the route ID changes', () => {
    setup();

    routeParams.next(convertToParamMap({ id: '99' }));
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent;

    expect(content).toContain('Family member not found.');
    expect(content).not.toContain('Kamala Rao');
    expect(content).not.toContain('Ananya Rao');
    expect(content).not.toContain('Arjun Rao');
  });

  it('should show the loading indicator while family data is loading', () => {
    const response = new Subject<FamilyData>();
    setup('1', response.asObservable());

    expect(getElement('[role="status"]').textContent).toContain(
      'Loading member details...',
    );

    response.next(familyData([member]));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('should unsubscribe from the family data observable when destroyed', () => {
    let wasUnsubscribed = false;

    const response = new Observable<FamilyData>(() => {
      return () => {
        wasUnsubscribed = true;
      };
    });

    setup('1', response);

    fixture.destroy();

    expect(wasUnsubscribed).toBe(true);
  });

  it('should display the back navigation link', () => {
    setup();

    const backLink = getElement<HTMLAnchorElement>('.back-link');

    expect(backLink.textContent).toContain('Back to Family Members');
    expect(backLink.getAttribute('href')).toBe('/members');
  });
});
