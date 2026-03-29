import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';

export const routes: Routes = [
   {
    path: '',
    redirectTo: 'auth/sign-in',
    pathMatch: 'full'
  },
  // FRONT
  {
    path: 'front',
    loadComponent: () =>
      import('./layout/all-template-front/all-template-front.component')
        .then(m => m.AllTemplateFrontComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/home/home.component').then(m => m.HomeComponent)
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./pages/about/about.component').then(m => m.AboutComponent)
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('./pages/contact/contact.component').then(m => m.ContactComponent)
      }
      ,
      {
  path: 'credit',
  loadComponent: () =>
    import('./pages/credit/credit.component').then(m => m.CreditComponent)
},
{
  path: 'crowdfunding',
  loadComponent: () =>
    import('./pages/crowdfunding/crowdfunding.component').then(m => m.CrowdfundingComponent)
},
{
  path: 'finance',
  loadComponent: () =>
    import('./pages/finance-front/finance-front.component').then(m => m.FinanceFrontComponent)
},
{
  path: 'partnership',
  loadComponent: () =>
    import('./pages/partnership/partnership.component').then(m => m.PartnershipComponent)
},
{
  path: 'events',
  loadComponent: () =>
    import('./pages/events-front/events-front.component').then(m => m.EventsFrontComponent)
},
{
  path: 'ecommerce',
  loadComponent: () =>
    import('./pages/ecommerce-front/ecommerce-front.component').then(m => m.EcommerceFrontComponent)
},
{
  path: 'profile',
  loadComponent: () =>
    import('./pages/profile-front/profile-front.component').then(m => m.ProfileFrontComponent)
}
    ]
  },

  // AUTH
  {
    path: 'auth',
    children: [
      {
        path: 'sign-in',
        loadComponent: () =>
          import('./features/auth/sign-in/sign-in.component')
            .then(m => m.SignInComponent),
      },
      {
        path: 'sign-up',
        loadComponent: () =>
          import('./features/auth/sign-up/sign-up.component')
            .then(m => m.SignUpComponent),
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password.component')
            .then(m => m.ForgotPasswordComponent),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password.component')
            .then(m => m.ResetPasswordComponent),
      },
      {
        path: 'verify-otp',
        loadComponent: () =>
          import('./features/auth/verify-otp/verify-otp.component')
            .then(m => m.VerifyOtpComponent),
      },
      {
        path: '',
        redirectTo: 'sign-in',
        pathMatch: 'full'
      }
    ],
  },

  // ADMIN
  {
    path: 'admin',
    loadComponent: () =>
      import('./layout/admin-layout/admin-layout.component')
        .then(m => m.AdminLayoutComponent),
    canActivate: [AuthGuard],
    canActivateChild: [AuthGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component')
            .then(m => m.DashboardComponent)
      },
      {
        path: 'finance',
        loadComponent: () =>
          import('./features/finance-admin/finance-admin.component')
            .then(m => m.FinanceAdminComponent)
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: '**',
        redirectTo: 'dashboard'
      }
    ]
  },

  {
    path: '**',
     redirectTo: 'auth/sign-in'
  }
];