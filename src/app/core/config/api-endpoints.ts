import { environment } from '../../../environments/environment';

export const API_ENDPOINTS = {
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
