import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  HttpHeaders,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import {
  API_CACHE_BACKGROUND_REFRESH,
  API_CACHE_FORCE_REFRESH,
  API_CACHE_RETRY_MS,
  API_CACHE_TTL_MS,
  ApiCacheService,
  apiCacheInterceptor,
} from './api-cache.service';

describe('ApiCacheService', () => {
  const URL = 'https://api.example.test/family-data';
  const TTL = 55 * 60 * 1000;
  const RETRY = 60 * 1000;

  let http: HttpClient;
  let controller: HttpTestingController;
  let cache: ApiCacheService;
  let infoSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    infoSpy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiCacheInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    cache = TestBed.inject(ApiCacheService);
  });

  afterEach(() => {
    cache.clear();
    controller.verify();
    jest.restoreAllMocks();
  });

  it('caches successful GET responses', () => {
    let first: unknown;
    let second: unknown;

    http.get(URL).subscribe((value) => (first = value));
    controller.expectOne(URL).flush({ version: 1 });

    http.get(URL).subscribe((value) => (second = value));

    controller.expectNone(URL);

    expect(first).toEqual({ version: 1 });
    expect(second).toEqual({ version: 1 });
  });

  it('logs only the endpoint path and timer for successful responses', () => {
    const responseBody = { privateData: 'must-not-be-logged' };

    http.get(URL).subscribe();
    controller.expectOne(URL).flush(responseBody);

    expect(infoSpy).toHaveBeenCalledWith('[API call]', {
      endpoint: '/family-data',
    });

    expect(infoSpy).toHaveBeenCalledWith('[API cache timer]', {
      endpoint: '/family-data',
      timer: '00:55',
    });

    expect(JSON.stringify(infoSpy.mock.calls)).not.toContain('must-not-be-logged');
  });

  it('logs the actual HTTP error response without caching the previous success', () => {
    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    let receivedError: HttpErrorResponse | undefined;

    http.get(URL).subscribe({
      error: (error: HttpErrorResponse) => {
        receivedError = error;
      },
    });

    // The previous successful response is still cached here.
    // A forced refresh produces an actual API error.
    const context = new HttpContext().set(API_CACHE_FORCE_REFRESH, true);

    http.get(URL, { context }).subscribe({
      error: (error: HttpErrorResponse) => {
        receivedError = error;
      },
    });

    controller
      .expectOne(URL)
      .flush(
        { message: 'Service unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    expect(receivedError?.status).toBe(503);

    const logged = errorSpy.mock.calls.find((call) => call[0] === '[API error]')?.[1] as
      { endpoint: string; response: HttpErrorResponse } | undefined;

    expect(logged?.endpoint).toBe('/family-data');
    expect(logged?.response).toBeInstanceOf(HttpErrorResponse);
    expect(logged?.response.error).toEqual({
      message: 'Service unavailable',
    });
  });

  it('does not slide the cache expiration when cached data is read', fakeAsync(() => {
    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    tick(TTL - 1);

    let cachedValue: unknown;

    http.get(URL).subscribe((value) => (cachedValue = value));

    expect(cachedValue).toEqual({ version: 1 });
    controller.expectNone(URL);

    tick(1);

    controller.expectOne(URL).flush({ version: 2 });

    cache.clear();
  }));

  it('automatically refreshes in the background without pushing data to the current page', fakeAsync(() => {
    let visibleValue: unknown;

    http.get(URL).subscribe((value) => (visibleValue = value));
    controller.expectOne(URL).flush({ version: 1 });

    tick(TTL);

    controller.expectOne(URL).flush({ version: 2 });

    expect(visibleValue).toEqual({ version: 1 });

    let navigationValue: unknown;

    http.get(URL).subscribe((value) => (navigationValue = value));

    expect(navigationValue).toEqual({ version: 2 });
    controller.expectNone(URL);

    cache.clear();
  }));

  it('shares an active background refresh with a request during refresh', fakeAsync(() => {
    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    tick(TTL);

    let navigationValue: unknown;

    http.get(URL).subscribe((value) => (navigationValue = value));

    const requests = controller.match(URL);

    expect(requests).toHaveLength(1);

    requests[0].flush({ version: 2 });

    expect(navigationValue).toEqual({ version: 2 });

    cache.clear();
  }));

  it('caches the actual HTTP error response and retries after 60 seconds', fakeAsync(() => {
    let firstError: HttpErrorResponse | undefined;

    http.get(URL).subscribe({
      error: (error: HttpErrorResponse) => (firstError = error),
    });

    controller
      .expectOne(URL)
      .flush(
        { message: 'Service unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    expect(firstError?.status).toBe(503);

    let cachedError: HttpErrorResponse | undefined;

    http.get(URL).subscribe({
      error: (error: HttpErrorResponse) => (cachedError = error),
    });

    controller.expectNone(URL);

    expect(cachedError?.status).toBe(503);
    expect(cachedError?.error).toEqual({
      message: 'Service unavailable',
    });

    tick(RETRY);

    controller.expectOne(URL).flush({ version: 2 });

    let recovered: unknown;

    http.get(URL).subscribe((value) => (recovered = value));

    expect(recovered).toEqual({ version: 2 });

    cache.clear();
  }));

  it('deduplicates simultaneous GET requests', () => {
    const values: unknown[] = [];

    http.get(URL).subscribe((value) => values.push(value));
    http.get(URL).subscribe((value) => values.push(value));

    const requests = controller.match(URL);

    expect(requests).toHaveLength(1);

    requests[0].flush({ version: 1 });

    expect(values).toEqual([{ version: 1 }, { version: 1 }]);
  });

  it('keeps query parameter variants in separate entries', () => {
    const firstUrl = `${URL}?family=one`;
    const secondUrl = `${URL}?family=two`;

    let first: unknown;
    let second: unknown;

    http.get(firstUrl).subscribe((value) => (first = value));
    http.get(secondUrl).subscribe((value) => (second = value));

    controller.expectOne(firstUrl).flush({ family: 'one' });
    controller.expectOne(secondUrl).flush({ family: 'two' });

    expect(first).toEqual({ family: 'one' });
    expect(second).toEqual({ family: 'two' });
  });

  it('keeps authorization variants in separate entries', () => {
    const firstHeaders = new HttpHeaders().set('Authorization', 'Bearer user-one');

    const secondHeaders = new HttpHeaders().set('Authorization', 'Bearer user-two');

    let first: unknown;
    let second: unknown;

    http.get(URL, { headers: firstHeaders }).subscribe((value) => (first = value));
    http.get(URL, { headers: secondHeaders }).subscribe((value) => (second = value));

    const requests = controller.match(URL);

    expect(requests).toHaveLength(2);

    requests[0].flush({ user: 'one' });
    requests[1].flush({ user: 'two' });

    expect(first).toEqual({ user: 'one' });
    expect(second).toEqual({ user: 'two' });
  });

  it('allows a forced network request to bypass a fresh cache entry', () => {
    let result: unknown;

    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    const context = new HttpContext().set(API_CACHE_FORCE_REFRESH, true);

    http.get(URL, { context }).subscribe((value) => (result = value));

    controller.expectOne(URL).flush({ version: 2 });

    expect(result).toEqual({ version: 2 });
  });

  it('invalidates cached GET data after a successful write', () => {
    let result: unknown;

    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    http.put(`${URL}/1`, { name: 'Updated' }).subscribe();
    controller.expectOne(`${URL}/1`).flush({ status: 'OK' });

    http.get(URL).subscribe((value) => (result = value));

    controller.expectOne(URL).flush({ version: 2 });

    expect(result).toEqual({ version: 2 });
  });

  it('does not invalidate cached data when a write fails', () => {
    let result: unknown;

    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    http.put(`${URL}/1`, {}).subscribe({
      error: () => undefined,
    });

    controller
      .expectOne(`${URL}/1`)
      .flush({ message: 'Update failed' }, { status: 500, statusText: 'Internal Server Error' });

    http.get(URL).subscribe((value) => (result = value));

    controller.expectNone(URL);
    expect(result).toEqual({ version: 1 });
  });

  it('does not invalidate another backend origin', () => {
    const otherUrl = 'https://other-api.example.test/data';

    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    http.get(otherUrl).subscribe();
    controller.expectOne(otherUrl).flush({ version: 7 });

    http.put(`${URL}/1`, {}).subscribe();
    controller.expectOne(`${URL}/1`).flush({ status: 'OK' });

    let otherResult: unknown;

    http.get(otherUrl).subscribe((value) => (otherResult = value));

    controller.expectNone(otherUrl);
    expect(otherResult).toEqual({ version: 7 });
  });

  it('does not automatically refresh when background refresh is disabled', fakeAsync(() => {
    const context = new HttpContext()
      .set(API_CACHE_TTL_MS, 60_000)
      .set(API_CACHE_RETRY_MS, 60_000)
      .set(API_CACHE_BACKGROUND_REFRESH, false)
      .set(API_CACHE_FORCE_REFRESH, true);

    http.get(URL, { context }).subscribe();
    controller.expectOne(URL).flush({ status: 'OK' });

    tick(60_000);

    controller.expectNone(URL);

    http.get(URL, { context }).subscribe();
    controller.expectOne(URL).flush({ status: 'OK' });
  }));

  it('does not cache OPTIONS requests', () => {
    http.request('OPTIONS', URL).subscribe();

    const request = controller.expectOne(URL);
    expect(request.request.method).toBe('OPTIONS');

    request.flush(null);
    controller.expectNone(URL);
  });

  it('cancels scheduled refreshes when the cache is cleared', fakeAsync(() => {
    http.get(URL).subscribe();
    controller.expectOne(URL).flush({ version: 1 });

    cache.clear();

    tick(TTL);

    controller.expectNone(URL);
  }));
});
