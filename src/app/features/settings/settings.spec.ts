import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Settings } from './settings';

describe('Settings', () => {
  let fixture: ComponentFixture<Settings>;
  let component: Settings;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Settings],
    });

    fixture = TestBed.createComponent(Settings);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the settings component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the settings page heading', () => {
    const heading = fixture.nativeElement.querySelector('h1');

    expect(heading).toBeTruthy();
    expect(heading.textContent.trim()).toBe('Settings');
  });

  it('should display the preferences eyebrow label', () => {
    const eyebrow = fixture.nativeElement.querySelector('.eyebrow');

    expect(eyebrow.textContent.trim()).toBe('PREFERENCES');
  });

  it('should display the application preferences description', () => {
    expect(fixture.nativeElement.textContent).toContain(
      'Manage your FamilyConnect application preferences.',
    );
  });

  it('should display the application settings card', () => {
    const card = fixture.nativeElement.querySelector('.settings-card');

    expect(card).toBeTruthy();
    expect(card.textContent).toContain('Application Settings');
    expect(card.textContent).toContain(
      'Settings options will be available here.',
    );
  });
});
