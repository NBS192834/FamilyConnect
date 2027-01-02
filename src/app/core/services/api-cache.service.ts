import {
  HttpContextToken,
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  EMPTY,
  Observable,
  Subscription,
  catchError,
  defer,
  finalize,
  of,
  shareReplay,
  tap,
  throwError,
  timer,
} from 'rxjs';

export const API_CACHE_TTL_MS = new HttpContextToken<number>(() => 55 * 60 * 1000);

export const API_CACHE_RETRY_MS = new HttpContextToken<number>(() => 60 * 1000);

export const API_CACHE_BACKGROUND_REFRESH = new HttpContextToken<boolean>(() => true);

export const API_CACHE_FORCE_REFRESH = new HttpContextToken<boolean>(() => false);

interface CacheEntry {
  request: HttpRequest<unknown>;
  networkRequest: (() => Observable<HttpEvent<unknown>>) | null;
  response: HttpResponse<unknown> | null;
  error: HttpErrorResponse | null;
  inFlight: Observable<HttpEvent<unknown>> | null;
  refreshTimer: Subscription | null;
  refreshAt: number;
  ttlMs: number;
  retryMs: number;
  backgroundRefresh: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiCacheService {
  private readonly entries = new Map<string, CacheEntry>();

  intercept(request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
    if (request.method !== 'GET') {
      const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);

      if (!isMutation) {
        return next(request);
      }

      return next(request).pipe(
        tap((event) => {
          if (event instanceof HttpResponse && event.status >= 200 && event.status < 300) {
            this.invalidateOrigin(request.url);
          }
        }),
      );
    }

    const key = this.createKey(request);
    let entry = this.entries.get(key);

    if (!entry) {
      entry = {
        request,
        networkRequest: null,
        response: null,
        error: null,
        inFlight: null,
        refreshTimer: null,
        refreshAt: 0,
        ttlMs: request.context.get(API_CACHE_TTL_MS),
        retryMs: request.context.get(API_CACHE_RETRY_MS),
        backgroundRefresh: request.context.get(API_CACHE_BACKGROUND_REFRESH),
      };

      this.entries.set(key, entry);
    }

    entry.request = request;
    entry.networkRequest = () => next(request);
    entry.ttlMs = request.context.get(API_CACHE_TTL_MS);
    entry.retryMs = request.context.get(API_CACHE_RETRY_MS);
    entry.backgroundRefresh = request.context.get(API_CACHE_BACKGROUND_REFRESH);

    if (entry.inFlight) {
      return entry.inFlight;
    }

    if (request.context.get(API_CACHE_FORCE_REFRESH)) {
      return this.execute(entry, entry.networkRequest);
    }

    if (entry.response || entry.error) {
      if (Date.now() < entry.refreshAt) {
        this.logCacheHit(entry);
        return this.readCached(entry);
      }

      if (entry.backgroundRefresh) {
        this.refreshInBackground(entry);
        return entry.inFlight ?? this.readCached(entry);
      }

      return this.execute(entry, entry.networkRequest);
    }

    return this.execute(entry, entry.networkRequest);
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      entry.refreshTimer?.unsubscribe();
    }

    this.entries.clear();
  }

  private execute(
    entry: CacheEntry,
    networkRequest: () => Observable<HttpEvent<unknown>>,
  ): Observable<HttpEvent<unknown>> {
    const endpoint = this.endpointPath(entry.request.url);

    const request$ = defer(() => {
      console.info('[API call]', { endpoint });
      return networkRequest();
    }).pipe(
      tap((event) => {
        if (event instanceof HttpResponse) {
          entry.response = event.clone();
          entry.error = null;
          this.schedule(entry, entry.ttlMs);
        }
      }),

      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse) {
          entry.response = null;
          entry.error = error;

          console.error('[API error]', {
            endpoint,
            response: error,
          });

          this.schedule(entry, entry.retryMs);
        }

        return throwError(() => error);
      }),

      finalize(() => {
        entry.inFlight = null;
      }),

      shareReplay({
        bufferSize: 1,
        refCount: false,
      }),
    );

    entry.inFlight = request$;

    return request$;
  }

  private readCached(entry: CacheEntry): Observable<HttpEvent<unknown>> {
    if (entry.error) {
      return throwError(() => entry.error);
    }

    if (entry.response) {
      return of(entry.response.clone());
    }

    return EMPTY;
  }

  private refreshInBackground(entry: CacheEntry): void {
    if (entry.inFlight || !entry.networkRequest) {
      return;
    }

    this.execute(entry, entry.networkRequest).subscribe({
      error: () => {
        // The HTTP error is retained and retried by its scheduled timer.
      },
    });
  }

  private schedule(entry: CacheEntry, delayMs: number): void {
    entry.refreshTimer?.unsubscribe();
    entry.refreshTimer = null;
    entry.refreshAt = Date.now() + delayMs;

    const endpoint = this.endpointPath(entry.request.url);

    console.info('[API cache timer]', {
      endpoint,
      timer: this.formatDuration(delayMs),
    });

    if (!entry.backgroundRefresh) {
      return;
    }

    entry.refreshTimer = timer(delayMs).subscribe(() => {
      entry.refreshTimer = null;

      console.info('[API timer expired]', {
        endpoint,
        timer: '00:00',
      });

      this.refreshInBackground(entry);
    });
  }

  private logCacheHit(entry: CacheEntry): void {
    console.info('[API cache hit]', {
      endpoint: this.endpointPath(entry.request.url),
      timer: this.formatDuration(Math.max(0, entry.refreshAt - Date.now())),
    });
  }

  private formatDuration(milliseconds: number): string {
    const totalMinutes = Math.ceil(milliseconds / 60_000);
    const hours = Math.floor(totalMinutes / 60)
      .toString()
      .padStart(2, '0');
    const minutes = (totalMinutes % 60).toString().padStart(2, '0');

    return `${hours}:${minutes}`;
  }

  private endpointPath(url: string): string {
    try {
      return new URL(url, 'http://familyconnect.local').pathname;
    } catch {
      return url.split('?')[0];
    }
  }

  private createKey(request: HttpRequest<unknown>): string {
    return [
      request.urlWithParams,
      request.headers.get('Authorization') ?? '',
      request.headers.get('Accept') ?? '',
      request.withCredentials ? 'credentials' : 'no-credentials',
      request.responseType,
    ].join('::');
  }

  private invalidateOrigin(url: string): void {
    const origin = this.getOrigin(url);
    let invalidated = false;

    for (const [key, entry] of this.entries) {
      if (this.getOrigin(entry.request.url) === origin) {
        entry.refreshTimer?.unsubscribe();
        this.entries.delete(key);
        invalidated = true;
      }
    }

    if (invalidated) {
      console.info('[API cache invalidated]', {
        endpoint: this.endpointPath(url),
      });
    }
  }

  private getOrigin(url: string): string {
    try {
      return new URL(url, 'http://familyconnect.local').origin;
    } catch {
      return url;
    }
  }
}

export const apiCacheInterceptor: HttpInterceptorFn = (request, next) =>
  inject(ApiCacheService).intercept(request, next);
