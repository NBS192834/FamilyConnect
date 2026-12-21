import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { FamilyMember, FamilyMembersService } from '../../core/services/family-members.service';
import { FamilyMembers } from './family-members';

describe('FamilyMembers', () => {
  let fixture: ComponentFixture<FamilyMembers>;
  let service: { getMembers: jest.Mock };

  const createMember = (
    id: number,
    name: string,
    email: string,
    relation: string,
    status: FamilyMember['status'] = 'Active',
  ): FamilyMember => ({
    id,
    name,
    email,
    phone: '',
    relation,
    status,
    gender: '',
    dateOfBirth: '',
    joinedAt: '',
    address: '',
    initials: name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join(''),
    bio: '',
    privacy: 'Family',
    occupation: '',
    deathDate: null,
    parentIds: [],
    spouseIds: [],
    siblingIds: [],
    childrenIds: [],
  });

  const members: FamilyMember[] = [
    createMember(1, 'Raghav Rao', 'raghav@example.com', 'Me'),
    createMember(2, 'Kamala Rao', 'kamala@example.com', 'Mother'),
    createMember(3, 'Arjun Rao', 'arjun@example.com', 'Brother', 'Pending'),
    createMember(4, 'Priya Rao', 'priya@example.com', 'Sister', 'Pending'),
    createMember(5, 'Vikram Rao', 'vikram@example.com', 'Father', 'Deceased'),
  ];

  const getElement = <T extends HTMLElement>(selector: string): T => {
    const element = fixture.nativeElement.querySelector(selector) as T | null;
    if (!element) {
      throw new Error(`Element not found: ${selector}`);
    }
    return element;
  };

  const setInput = (selector: string, value: string): void => {
    const input = getElement<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  const setSelect = (selector: string, value: string): void => {
    const select = getElement<HTMLSelectElement>(selector);
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  };

  const addMemberDirectly = (
    name: string,
    email: string,
    relation = 'Other',
  ): void => {
    const component = fixture.componentInstance;

    component.newMemberName = name;
    component.newMemberEmail = email;
    component.newMemberRelation = relation;

    component.addMember();
    fixture.detectChanges();
  };
  beforeEach(async () => {
    service = {
      getMembers: jest.fn().mockReturnValue(of(members)),
    };

    await TestBed.configureTestingModule({
      imports: [FamilyMembers],
      providers: [
        provideRouter([]),
        {
          provide: FamilyMembersService,
          useValue: service,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FamilyMembers);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the family members component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should load family members during initialization', () => {
    fixture.detectChanges();

    expect(service.getMembers).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Raghav Rao');
    expect(fixture.nativeElement.textContent).toContain('Kamala Rao');
  });

  it('should display the loading indicator while members are loading', () => {
    const response = new Subject<FamilyMember[]>();
    service.getMembers.mockReturnValue(response.asObservable());

    fixture.detectChanges();

    expect(getElement('[role="status"]').textContent).toContain(
      'Loading family data...',
    );

    response.next(members);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();

    response.complete();
  });

  it('should display an error when loading members fails', () => {
    service.getMembers.mockReturnValue(
      throwError(() => new Error('Network error')),
    );

    fixture.detectChanges();

    expect(getElement('[role="alert"]').textContent).toContain(
      'Unable to load family members. Please try again.',
    );

    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('should display total, active and pending member counts', () => {
    fixture.detectChanges();

    const cards = Array.from(
      fixture.nativeElement.querySelectorAll('.summary-card'),
    ) as HTMLElement[];

    expect(cards).toHaveLength(3);
    expect(cards[0].textContent).toContain('5');
    expect(cards[1].textContent).toContain('2');
    expect(cards[2].textContent).toContain('2');
  });

  it('should display member details and status in the directory', () => {
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(5);
    expect(rows[0].textContent).toContain('Raghav Rao');
    expect(rows[0].textContent).toContain('raghav@example.com');
    expect(rows[0].textContent).toContain('Active');
    expect(rows[2].textContent).toContain('Pending');
    expect(rows[4].textContent).toContain('Deceased');
  });

  it('should filter members by name', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', 'kamala');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Kamala Rao');
  });

  it('should filter members by email address', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', 'vikram@example.com');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Vikram Rao');
  });

  it('should ignore leading and trailing spaces and search case-insensitively', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', '  KAMALA  ');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Kamala Rao');
  });

  it('should filter members by relationship', () => {
    fixture.detectChanges();

    setSelect('[name="relationFilter"]', 'Mother');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Kamala Rao');
  });

  it('should combine search and relationship filters', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', 'rao');
    setSelect('[name="relationFilter"]', 'Brother');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Arjun Rao');
  });

  it('should show the empty state when no members match the filters', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', 'person-not-found');

    expect(
      getElement('.empty-state').textContent,
    ).toContain('No family members found');

    expect(fixture.nativeElement.textContent).toContain('0 members found');
  });

  it('should show all members when the search and relationship filters are cleared', () => {
    fixture.detectChanges();

    setInput('[name="memberSearch"]', 'kamala');
    setInput('[name="memberSearch"]', '');
    setSelect('[name="relationFilter"]', 'All');

    expect(
      fixture.nativeElement.querySelectorAll('.members-table tbody tr'),
    ).toHaveLength(5);
  });

  it('should open the add-member form', () => {
    fixture.detectChanges();

    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((item: HTMLButtonElement) => item.textContent?.includes('Add Member'));

    button?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Add a Family Member');
    expect(fixture.nativeElement.querySelector('.member-form')).not.toBeNull();
  });

  it('should add a member with generated initials and the next available ID', () => {
    fixture.detectChanges();

    addMemberDirectly('Ananya Devi', 'ananya@example.com', 'Daughter');

    const rows = fixture.nativeElement.querySelectorAll(
      '.members-table tbody tr',
    );

    expect(rows).toHaveLength(6);
    expect(rows[0].textContent).toContain('Ananya Devi');
    expect(rows[0].textContent).toContain('AD');
    expect(rows[0].textContent).toContain('ananya@example.com');
    expect(rows[0].textContent).toContain('Daughter');
    expect(rows[0].textContent).toContain('Pending');
  });

  it('should trim the new member name and email before adding', () => {
    fixture.detectChanges();

    addMemberDirectly('  Ananya Devi  ', '  ananya@example.com  ');

    const firstRow = getElement('.members-table tbody tr');

    expect(firstRow.textContent).toContain('Ananya Devi');
    expect(firstRow.textContent).toContain('ananya@example.com');
    expect(firstRow.textContent).not.toContain('  Ananya Devi  ');
  });

  it('should generate initials from the first two name parts', () => {
    fixture.detectChanges();

    addMemberDirectly('Ananya Lakshmi Devi', 'ananya@example.com');

    expect(getElement('.members-table tbody tr').textContent).toContain('AL');
  });

  it('should reset the form fields after adding a member', () => {
    fixture.detectChanges();

    addMemberDirectly('Ananya Devi', 'ananya@example.com');

    const component = fixture.componentInstance;

    expect(component.newMemberName).toBe('');
    expect(component.newMemberEmail).toBe('');
    expect(component.newMemberRelation).toBe('Other');
    expect(component.showAddForm).toBe(false);
  });

  it('should reset search and relationship filters after adding a member', () => {
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.searchTerm = 'Kamala';
    component.selectedRelation = 'Mother';
    component.showAddForm = true;

    addMemberDirectly('Ananya Devi', 'ananya@example.com');

    expect(component.searchTerm).toBe('');
    expect(component.selectedRelation).toBe('All');
    expect(component.showAddForm).toBe(false);
  });
  it('does not add a member when the name or email is blank', () => {
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const initialCount = component.members().length;

    addMemberDirectly('   ', 'valid@example.com');

    expect(component.members()).toHaveLength(initialCount);

    addMemberDirectly('Valid Member', '   ');

    expect(component.members()).toHaveLength(initialCount);
  });
  it('should cancel adding a member and reset the form', () => {
    fixture.detectChanges();

    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((item: HTMLButtonElement) => item.textContent?.includes('Add Member'));

    button?.click();
    fixture.detectChanges();

    setInput('[name="memberName"]', 'Temporary Member');
    setInput('[name="memberEmail"]', 'temporary@example.com');

    getElement<HTMLButtonElement>('.secondary-button').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.member-form')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Temporary Member');
    expect(
      fixture.nativeElement.querySelectorAll('.members-table tbody tr'),
    ).toHaveLength(5);
  });

  it('should close the add-member form using the close button', () => {
    fixture.detectChanges();

    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((item: HTMLButtonElement) => item.textContent?.includes('Add Member'));

    button?.click();
    fixture.detectChanges();

    getElement<HTMLButtonElement>('.close-button').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.member-form')).toBeNull();
  });

  it('should unsubscribe from the members observable when destroyed', () => {
    const teardown = jest.fn();

    service.getMembers.mockReturnValue(
      new Observable<FamilyMember[]>(() => {
        return () => teardown();
      }),
    );

    fixture.detectChanges();

    expect(teardown).not.toHaveBeenCalled();

    fixture.destroy();

    expect(teardown).toHaveBeenCalledTimes(1);
  });
});
