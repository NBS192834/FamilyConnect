import { environment } from '../../../environments/environment';

export const API_ENDPOINTS = {
  health: {
    name: 'Backend health',
    method: 'GET',
    path: '/health',
    url: `${environment.apiBaseUrl}/health`,
    description: 'Checks whether the FamilyConnect backend application is running and healthy.',
    consumedBy: 'HealthService',
  },
  familyData: {
    name: 'Family data',
    method: 'GET',
    path: '/family-data',
    url: `${environment.apiBaseUrl}/family-data`,
    description:
      'Retrieves family members, family trees, memberships, relationships, and permissions.',
    consumedBy: 'FamilyMembersService.getFamilyData()',
  },
} as const;
