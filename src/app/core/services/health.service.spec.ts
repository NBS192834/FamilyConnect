import { TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_ENDPOINTS } from '../config/api-endpoints';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let httpTestingController: HttpTestingController;

  const healthyResponse = {
    status: 'OK',
    statusCode: 200,
    message: 'Application is running and healthy',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HealthService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    const pendingHealthRequests = httpTestingController.match(API_ENDPOINTS.health.url);

    pendingHealthRequests.forEach((request) => {
      request.flush(healthyResponse);
    });

    httpTestingController.verify();
  });

  it('checks immediately and reports a healthy response', () => {
    service.start();

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    expect(request.request.method).toBe('GET');

    request.flush(healthyResponse);

    expect(service.state()).toBe('healthy');
    expect(service.isHealthy()).toBe(true);
    expect(service.httpStatus()).toBe(200);
    expect(service.responseBody()).toEqual(healthyResponse);
    expect(service.errorMessage()).toBeNull();
    expect(service.isChecking()).toBe(false);
    expect(service.lastCheckedAt()).toBeInstanceOf(Date);
  });

  it('reports an unhealthy backend for HTTP 503', () => {
    service.start();

    httpTestingController
      .expectOne(API_ENDPOINTS.health.url)
      .flush(
        { message: 'Service unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    expect(service.state()).toBe('unhealthy');
    expect(service.isHealthy()).toBe(false);
    expect(service.httpStatus()).toBe(503);
    expect(service.errorMessage()).toBe('The backend returned HTTP 503.');
    expect(service.responseBody()).toEqual({ message: 'Service unavailable' });
    expect(service.isChecking()).toBe(false);
  });

  it('reports disconnected when the backend cannot be reached', () => {
    service.start();

    httpTestingController.expectOne(API_ENDPOINTS.health.url).error(new ProgressEvent('error'));

    expect(service.state()).toBe('disconnected');
    expect(service.isHealthy()).toBe(false);
    expect(service.httpStatus()).toBe(0);
    expect(service.statusText()).toBe('Network error');
    expect(service.errorMessage()).toContain('Unable to reach the backend');
    expect(service.responseBody()).toBeNull();
    expect(service.isChecking()).toBe(false);
  });

  it('supports manual refresh', () => {
    service.start();

    httpTestingController.expectOne(API_ENDPOINTS.health.url).flush(healthyResponse);

    service.refresh();

    expect(service.state()).toBe('checking');
    expect(service.statusLabel()).toBe('Checking backend');

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    expect(request.request.method).toBe('GET');

    request.flush(healthyResponse);

    expect(service.state()).toBe('healthy');
  });

  it('polls every 60 seconds', fakeAsync(() => {
    service.start();

    const initialRequest = httpTestingController.expectOne(API_ENDPOINTS.health.url);
    initialRequest.flush(healthyResponse);

    tick(60_000);

    const pollingRequests = httpTestingController.match(API_ENDPOINTS.health.url);
    expect(pollingRequests).toHaveLength(1);

    pollingRequests.forEach((request) => request.flush(healthyResponse));

    discardPeriodicTasks();

    expect(service.state()).toBe('healthy');
  }));

  it('does not create duplicate polling streams when started more than once', () => {
    service.start();
    service.start();

    const requests = httpTestingController.match(API_ENDPOINTS.health.url);

    expect(requests).toHaveLength(1);

    requests[0].flush(healthyResponse);

    expect(service.state()).toBe('healthy');
  });
});
