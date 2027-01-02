import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_ENDPOINTS } from '../../core/config/api-endpoints';
import { HealthService } from '../../core/services/health.service';
import { ApiEndpoints } from './api-endpoints';

describe('ApiEndpoints', () => {
  let fixture: ComponentFixture<ApiEndpoints>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApiEndpoints],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should create the API endpoints page', () => {
    fixture = TestBed.createComponent(ApiEndpoints);
    fixture.detectChanges();

    httpTestingController.expectOne(API_ENDPOINTS.familyData.url).flush({
      status: 'OK',
      statusCode: 200,
      data: {},
    });

    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('API Endpoints');
  });

  it('should display the Health API response and shared connectivity status', () => {
    const healthService = TestBed.inject(HealthService);
    healthService.start();

    fixture = TestBed.createComponent(ApiEndpoints);
    fixture.detectChanges();

    const healthRequest = httpTestingController.expectOne(API_ENDPOINTS.health.url);
    expect(healthRequest.request.method).toBe('GET');
    healthRequest.flush({
      status: 'OK',
      statusCode: 200,
      message: 'Application is running and healthy',
    });

    httpTestingController.expectOne(API_ENDPOINTS.familyData.url).flush({
      status: 'OK',
      statusCode: 200,
      data: {},
    });

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const healthCard = element.querySelector('.health-endpoint-card');

    expect(element.textContent).toContain('Backend health');
    expect(element.textContent).toContain('/health');
    expect(healthCard?.querySelector('.status-pill')?.textContent).toContain('Backend connected');
    expect(healthCard?.querySelector('.response-json')?.textContent).toContain(
      'Application is running and healthy',
    );
  });
  it('should retrieve and display the live family-data response', () => {
    fixture = TestBed.createComponent(ApiEndpoints);
    fixture.detectChanges();

    const request = httpTestingController.expectOne(API_ENDPOINTS.familyData.url);

    expect(request.request.method).toBe('GET');

    request.flush({
      status: 'OK',
      statusCode: 200,
      data: {
        schemaVersion: 2,
        members: [],
        families: [],
      },
    });

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(
      element.querySelector('.endpoint-card:not(.health-endpoint-card) .status-pill')?.textContent,
    ).toContain('HTTP 200');
    expect(element.querySelector('.response-json')?.textContent).toContain('"schemaVersion": 2');
  });

  it('should display the backend error response', () => {
    fixture = TestBed.createComponent(ApiEndpoints);
    fixture.detectChanges();

    const request = httpTestingController.expectOne(API_ENDPOINTS.familyData.url);

    request.flush(
      { message: 'Service unavailable' },
      {
        status: 503,
        statusText: 'Service Unavailable',
      },
    );

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(
      element.querySelector('.endpoint-card:not(.health-endpoint-card) .status-pill')?.textContent,
    ).toContain('HTTP 503');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'The backend returned HTTP 503.',
    );
    expect(element.querySelector('.response-json')?.textContent).toContain('Service unavailable');
  });
});
