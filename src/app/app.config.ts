import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { apiCacheInterceptor } from './core/services/api-cache.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([apiCacheInterceptor])),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
  ],
};
