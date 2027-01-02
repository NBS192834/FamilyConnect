import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_ENDPOINTS } from '../../core/config/api-endpoints';
import { HealthService } from '../../core/services/health.service';

@Component({
  selector: 'app-api-endpoints',
  templateUrl: './api-endpoints.html',
  styleUrl: './api-endpoints.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApiEndpoints implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly healthService = inject(HealthService);

  protected readonly endpoint = API_ENDPOINTS.familyData;
  protected readonly healthEndpoint = API_ENDPOINTS.health;
  protected readonly health = this.healthService;
  protected readonly endpointUrl = this.endpoint.url;

  protected readonly isLoading = signal(false);
  protected readonly responseBody = signal<unknown | undefined>(undefined);
  protected readonly statusCode = signal<number | null>(null);
  protected readonly statusText = signal('Not requested');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastCheckedAt = signal<Date | null>(null);

  protected readonly formattedResponse = computed(() => {
    const body = this.responseBody();

    if (body === undefined) {
      return '';
    }

    return JSON.stringify(body, null, 2) ?? String(body);
  });

  protected readonly statusLabel = computed(() => {
    const status = this.statusCode();

    if (this.isLoading() && status === null) {
      return 'Loading';
    }

    if (status === null) {
      return 'Not checked';
    }

    return status === 0 ? 'Network error' : `HTTP ${status}`;
  });

  protected readonly isSuccess = computed(() => {
    const status = this.statusCode();

    return status !== null && status >= 200 && status < 300;
  });

  protected readonly checkedAtLabel = computed(() => {
    const checkedAt = this.lastCheckedAt();

    return checkedAt ? checkedAt.toLocaleString() : 'Not checked yet';
  });

  ngOnInit(): void {
    this.refresh();
  }

  protected refreshHealth(): void {
    this.healthService.refresh();
  }

  protected refresh(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.statusCode.set(null);
    this.statusText.set('Request in progress');
    this.responseBody.set(undefined);

    this.http
      .get<unknown>(this.endpointUrl, { observe: 'response' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.statusCode.set(response.status);
          this.statusText.set(response.statusText || 'OK');
          this.responseBody.set(response.body ?? null);
          this.lastCheckedAt.set(new Date());
          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.statusCode.set(error.status);
          this.statusText.set(error.statusText || 'Request failed');

          if (error.error !== null && error.error !== undefined) {
            this.responseBody.set(error.error);
          }

          this.errorMessage.set(
            error.status === 0
              ? 'Unable to connect to the backend. Check the API deployment and network connection.'
              : `The backend returned HTTP ${error.status}.`,
          );

          this.lastCheckedAt.set(new Date());
          this.isLoading.set(false);
        },
      });
  }
}
