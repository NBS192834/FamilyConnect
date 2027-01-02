import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_ENDPOINTS } from '../config/api-endpoints';
import {
  API_CACHE_BACKGROUND_REFRESH,
  API_CACHE_FORCE_REFRESH,
  API_CACHE_TTL_MS,
} from './api-cache.service';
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
    service.stop();

    const pending = httpTestingController.match(API_ENDPOINTS.health.url);
    pending.forEach((request) => request.flush(healthyResponse));

    httpTestingController.verify();
  });

  it('checks immediately and reports a healthy response', () => {
    service.start();

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(API_CACHE_FORCE_REFRESH)).toBe(true);
    expect(request.request.context.get(API_CACHE_BACKGROUND_REFRESH)).toBe(false);
    expect(request.request.context.get(API_CACHE_TTL_MS)).toBe(60_000);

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
    expect(service.statusLabel()).toBe('Backend unhealthy');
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
    expect(service.statusLabel()).toBe('Backend disconnected');
    expect(service.formattedResponse()).toBe('');
    expect(service.isChecking()).toBe(false);
  });

  it('supports manual refresh and resets the polling schedule', () => {
    service.start();

    httpTestingController.expectOne(API_ENDPOINTS.health.url).flush(healthyResponse);

    service.refresh();

    expect(service.state()).toBe('checking');

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    expect(request.request.context.get(API_CACHE_FORCE_REFRESH)).toBe(true);

    request.flush(healthyResponse);

    expect(service.state()).toBe('healthy');
  });

  it('polls 60 seconds after the previous request completes', fakeAsync(() => {
    service.start();

    httpTestingController.expectOne(API_ENDPOINTS.health.url).flush(healthyResponse);

    tick(59_999);
    httpTestingController.expectNone(API_ENDPOINTS.health.url);

    tick(1);

    httpTestingController.expectOne(API_ENDPOINTS.health.url).flush(healthyResponse);

    expect(service.state()).toBe('healthy');

    service.stop();
  }));

  it('does not create duplicate polling streams when started more than once', () => {
    service.start();
    service.start();

    const requests = httpTestingController.match(API_ENDPOINTS.health.url);

    expect(requests).toHaveLength(1);

    requests[0].flush(healthyResponse);

    expect(service.state()).toBe('healthy');
  });

  it('reports unhealthy when a 2xx response does not contain OK status', () => {
    service.start();

    httpTestingController
      .expectOne(API_ENDPOINTS.health.url)
      .flush({ status: 'DEGRADED', statusCode: 200 }, { status: 200, statusText: '' });

    expect(service.state()).toBe('unhealthy');
    expect(service.statusLabel()).toBe('Backend unhealthy');
    expect(service.statusText()).toBe('OK');
    expect(service.errorMessage()).toBe('The backend did not report a healthy status.');
    expect(service.formattedResponse()).toContain('DEGRADED');
  });

  it('starts monitoring when refresh is called before start', () => {
    service.refresh();

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    expect(request.request.method).toBe('GET');

    request.flush(healthyResponse);

    expect(service.state()).toBe('healthy');
    expect(service.isChecking()).toBe(false);
  });

  it('does not start an overlapping request during an active health check', () => {
    service.start();

    service.refresh();

    const requests = httpTestingController.match(API_ENDPOINTS.health.url);

    expect(requests).toHaveLength(1);

    requests[0].flush(healthyResponse);

    expect(service.state()).toBe('healthy');
  });

  it('does not schedule another health check after monitoring is stopped', () => {
    service.start();

    const request = httpTestingController.expectOne(API_ENDPOINTS.health.url);

    service.stop();
    request.flush(healthyResponse);

    expect(service.state()).toBe('healthy');
    expect(service.isChecking()).toBe(false);
  });

  it('uses fallback error text when an HTTP error has no status text or body', () => {
    service.start();

    httpTestingController
      .expectOne(API_ENDPOINTS.health.url)
      .flush(null, { status: 500, statusText: '' });

    expect(service.state()).toBe('unhealthy');
    expect(service.statusText()).toBe('Unknown Error');
    expect(service.httpStatus()).toBe(500);
    expect(service.responseBody()).toBeNull();
    expect(service.errorMessage()).toBe('The backend returned HTTP 500.');
  });
});
