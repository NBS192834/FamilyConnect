import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, exhaustMap, finalize, merge, of, tap, timer } from 'rxjs';

import { API_ENDPOINTS } from '../config/api-endpoints';

export interface HealthResponse {
  status: string;
  statusCode: number;
  message: string;
}

export type BackendHealthState = 'checking' | 'healthy' | 'unhealthy' | 'disconnected';

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshRequests = new Subject<void>();
  private readonly pollIntervalMs = 60_000;
  private started = false;

  readonly state = signal<BackendHealthState>('checking');
  readonly isChecking = signal(true);
  readonly responseBody = signal<unknown | null>(null);
  readonly httpStatus = signal<number | null>(null);
  readonly statusText = signal('Checking backend');
  readonly errorMessage = signal<string | null>(null);
  readonly lastCheckedAt = signal<Date | null>(null);

  readonly isHealthy = computed(() => this.state() === 'healthy');

  readonly statusLabel = computed(() => {
    switch (this.state()) {
      case 'healthy':
        return 'Backend connected';
      case 'unhealthy':
        return 'Backend unhealthy';
      case 'disconnected':
        return 'Backend disconnected';
      default:
        return 'Checking backend';
    }
  });

  readonly checkedAtLabel = computed(() => {
    const checkedAt = this.lastCheckedAt();
    return checkedAt ? checkedAt.toLocaleString() : 'Not checked yet';
  });

  readonly formattedResponse = computed(() => {
    const body = this.responseBody();
    return body === null ? '' : (JSON.stringify(body, null, 2) ?? String(body));
  });

  start(): void {
    if (this.started) {
      return;
    }

    this.started = true;

    merge(of(undefined), timer(this.pollIntervalMs, this.pollIntervalMs), this.refreshRequests)
      .pipe(
        exhaustMap(() => this.checkBackend()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  refresh(): void {
    if (!this.started) {
      this.start();
      return;
    }

    this.refreshRequests.next();
  }

  private checkBackend() {
    this.isChecking.set(true);
    this.state.set('checking');
    this.statusText.set('Checking backend');
    this.errorMessage.set(null);

    return this.http.get<HealthResponse>(API_ENDPOINTS.health.url, { observe: 'response' }).pipe(
      tap((response) => {
        const body = response.body;

        const healthy = response.status >= 200 && response.status < 300 && body?.status === 'OK';

        this.state.set(healthy ? 'healthy' : 'unhealthy');
        this.httpStatus.set(response.status);
        this.statusText.set(response.statusText || 'OK');
        this.responseBody.set(body);

        this.errorMessage.set(
          healthy ? null : (body?.message ?? 'The backend did not report a healthy status.'),
        );

        this.lastCheckedAt.set(new Date());
      }),

      catchError((error: HttpErrorResponse) => {
        this.state.set(error.status === 0 ? 'disconnected' : 'unhealthy');
        this.httpStatus.set(error.status);

        this.statusText.set(
          error.status === 0 ? 'Network error' : error.statusText || 'Request failed',
        );

        this.responseBody.set(error.status === 0 ? null : (error.error ?? null));

        this.errorMessage.set(
          error.status === 0
            ? 'Unable to reach the backend. Check the API deployment and network connection.'
            : `The backend returned HTTP ${error.status}.`,
        );

        this.lastCheckedAt.set(new Date());

        return EMPTY;
      }),

      finalize(() => this.isChecking.set(false)),
    );
  }
}
