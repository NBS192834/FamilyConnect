import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_ENDPOINTS } from '../../core/config/api-endpoints';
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

    expect(element.querySelector('.status-pill')?.textContent).toContain('HTTP 200');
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

    expect(element.querySelector('.status-pill')?.textContent).toContain('HTTP 503');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'The backend returned HTTP 503.',
    );
    expect(element.querySelector('.response-json')?.textContent).toContain('Service unavailable');
  });
});
