import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_ENDPOINTS } from './core/config/api-endpoints';
import { App } from './app';

describe('App', () => {
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTestingController.verify());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the FamilyConnect dashboard and live backend status', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);
    expect(request.request.method).toBe('GET');
    request.flush({
      status: 'OK',
      statusCode: 200,
      message: 'Application is running and healthy',
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('FamilyConnect');
    expect(compiled.textContent).toContain('Dashboard');
    expect(compiled.textContent).toContain('Backend connected');
  });
});
