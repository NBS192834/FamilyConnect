import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
    title: 'Dashboard | FamilyConnect',
  },
  {
    path: 'members',
    loadComponent: () =>
      import('./features/family-members/family-members').then((m) => m.FamilyMembers),
    title: 'Family Members | FamilyConnect',
  },
  {
    path: 'members/:id',
    loadComponent: () =>
      import('./features/member-details/member-details').then((m) => m.MemberDetails),
    title: 'Member Details | FamilyConnect',
  },
  {
    path: 'family-tree',
    loadComponent: () => import('./features/family-tree/family-tree').then((m) => m.FamilyTree),
    title: 'Family Tree | FamilyConnect',
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings').then((m) => m.Settings),
    title: 'Settings | FamilyConnect',
  },
  {
    path: 'api-endpoints',
    loadComponent: () =>
      import('./features/api-endpoints/api-endpoints').then((m) => m.ApiEndpoints),
    title: 'API Endpoints | FamilyConnect',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
