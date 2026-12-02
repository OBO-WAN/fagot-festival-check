import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./app').then(module => module.App) },
  { path: 'charla', loadComponent: () => import('./charla-survey').then(module => module.CharlaSurvey) },
  { path: 'organizacion', loadComponent: () => import('./organizer-dashboard').then(module => module.OrganizerDashboard) },
  { path: '**', redirectTo: '' },
];
