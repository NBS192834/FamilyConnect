import { Routes } from '@angular/router';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { SectionPageComponent } from './features/section-page/section-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: DashboardComponent, title: 'Dashboard | FamilyConnect' },
  { path: 'family-hub', component: SectionPageComponent, data: { section: 'family-hub' }, title: 'Family Hub | FamilyConnect' },
  { path: 'members', component: SectionPageComponent, data: { section: 'members' }, title: 'Family Members | FamilyConnect' },
  { path: 'trees', component: SectionPageComponent, data: { section: 'trees' }, title: 'Family Trees | FamilyConnect' },
  { path: 'access', component: SectionPageComponent, data: { section: 'access' }, title: 'Access & Invitations | FamilyConnect' },
  { path: 'moderators', component: SectionPageComponent, data: { section: 'moderators' }, title: 'Moderators | FamilyConnect' },
  { path: 'approvals', component: SectionPageComponent, data: { section: 'approvals' }, title: 'Approval Requests | FamilyConnect' },
  { path: 'activity', component: SectionPageComponent, data: { section: 'activity' }, title: 'Activity History | FamilyConnect' },
  { path: 'settings', component: SectionPageComponent, data: { section: 'settings' }, title: 'Settings | FamilyConnect' },
  { path: '**', redirectTo: 'dashboard' },
];
