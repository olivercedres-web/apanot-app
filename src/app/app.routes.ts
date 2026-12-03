import { Routes } from '@angular/router';
import { adminGuard } from './core/auth';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then((m) => m.HomePage), title: 'APANOT · Refugio de animales en Icod de los Vinos' },
  { path: 'animales', loadComponent: () => import('./pages/animals').then((m) => m.AnimalsPage), title: 'Animales en adopción · APANOT' },
  { path: 'animales/:id', loadComponent: () => import('./pages/animal-detail').then((m) => m.AnimalDetailPage), title: 'Ficha del animal · APANOT' },
  { path: 'ayudar', loadComponent: () => import('./pages/help').then((m) => m.HelpPage), title: 'Cómo ayudar · APANOT' },
  { path: 'admin/entrar', loadComponent: () => import('./admin/login').then((m) => m.AdminLoginPage), title: 'Entrar · Backoffice APANOT' },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-shell').then((m) => m.AdminShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'animales' },
      { path: 'animales', loadComponent: () => import('./admin/admin-animals').then((m) => m.AdminAnimalsPage), title: 'Animales · Backoffice APANOT' },
      { path: 'animales/nuevo', loadComponent: () => import('./admin/admin-animal-form').then((m) => m.AdminAnimalFormPage), title: 'Nuevo animal · Backoffice APANOT' },
      { path: 'animales/:id', loadComponent: () => import('./admin/admin-animal-form').then((m) => m.AdminAnimalFormPage), title: 'Editar animal · Backoffice APANOT' },
      { path: 'solicitudes', loadComponent: () => import('./admin/admin-requests').then((m) => m.AdminRequestsPage), title: 'Solicitudes · Backoffice APANOT' },
    ],
  },
  { path: '**', loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage), title: 'Página no encontrada · APANOT' },
];
