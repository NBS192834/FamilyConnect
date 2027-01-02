import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, finalize, timer } from 'rxjs';

import { API_ENDPOINTS } from '../config/api-endpoints';
import {
  API_CACHE_BACKGROUND_REFRESH,
  API_CACHE_FORCE_REFRESH,
  API_CACHE_RETRY_MS,
  API_CACHE_TTL_MS,
} from './api-cache.service';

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

  private readonly pollIntervalMs = 60_000;
  private started = false;
  private requestInProgress = false;
  private pollTimer: Subscription | null = null;
  private destroyCleanupRegistered = false;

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

    if (!this.destroyCleanupRegistered) {
      this.destroyRef.onDestroy(() => {
        this.pollTimer?.unsubscribe();
        this.pollTimer = null;
      });

      this.destroyCleanupRegistered = true;
    }

    this.checkBackend();
  }

  refresh(): void {
    if (!this.started) {
      this.start();
      return;
    }

    this.pollTimer?.unsubscribe();
    this.pollTimer = null;

    this.checkBackend();
  }

  stop(): void {
    this.started = false;
    this.pollTimer?.unsubscribe();
    this.pollTimer = null;
  }

  private checkBackend(): void {
    if (this.requestInProgress) {
      return;
    }

    this.requestInProgress = true;
    this.isChecking.set(true);
    this.state.set('checking');
    this.statusText.set('Checking backend');
    this.errorMessage.set(null);

    // Health uses a forced network request every 60 seconds.
    // Its cache entry is still stored, but has no separate
    // background timer to avoid duplicate health requests.
    const context = new HttpContext()
      .set(API_CACHE_TTL_MS, this.pollIntervalMs)
      .set(API_CACHE_RETRY_MS, this.pollIntervalMs)
      .set(API_CACHE_BACKGROUND_REFRESH, false)
      .set(API_CACHE_FORCE_REFRESH, true);

    this.http
      .get<HealthResponse>(API_ENDPOINTS.health.url, {
        observe: 'response',
        context,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.requestInProgress = false;
          this.isChecking.set(false);

          if (this.started && !this.destroyRef.destroyed) {
            this.scheduleNextCheck();
          }
        }),
      )
      .subscribe({
        next: (response) => {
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
        },

        error: (error: HttpErrorResponse) => {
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
        },
      });
  }

  private scheduleNextCheck(): void {
    this.pollTimer?.unsubscribe();

    this.pollTimer = timer(this.pollIntervalMs).subscribe(() => {
      this.pollTimer = null;
      this.checkBackend();
    });
  }
}
