import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProfileService, Profile } from '../../core/services/profile.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-profile-front',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile-front.component.html',
  styleUrls: ['./profile-front.component.scss']
})
export class ProfileFrontComponent implements OnInit {
  form!: FormGroup;
  loading = false;
  saving = false;
  message = '';
  errorMessage = '';
  profile: Profile | null = null;

  constructor(
    private fb: FormBuilder,
    private profileService: ProfileService,
    private authService: AuthService
  ) {
    this.form = this.fb.group({
      fullName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['']
    });
  }

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.errorMessage = 'Please sign in first to view your profile.';
      return;
    }

    this.loadProfile();
  }

  loadProfile(): void {
    this.loading = true;
    this.message = '';
    this.errorMessage = '';

    this.profileService.getMyProfile().subscribe({
      next: (res) => {
        this.loading = false;
        this.profile = res;
        this.syncRoleWithSession(res);

        this.form.patchValue({
          fullName: res.fullName,
          email: res.email,
          phone: res.phone || ''
        });
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Failed to load profile';
      }
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.message = '';
    this.errorMessage = '';

    const rawPhone = (this.form.value.phone ?? '').trim();
    const payload = {
      fullName: this.form.value.fullName,
      email: this.form.value.email,
      phone: rawPhone || null
    };

    this.profileService.updateMyProfile(payload).subscribe({
      next: (res) => {
        this.saving = false;
        this.profile = res;
        this.syncRoleWithSession(res);
        this.message = 'Profile updated successfully';
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err?.error?.message || 'Failed to update profile';
      }
    });
  }

  get initials(): string {
    if (!this.profile?.fullName) {
      return 'U';
    }

    return this.profile.fullName.charAt(0).toUpperCase();
  }

  get showAdminDashboardButton(): boolean {
    const profileRole = (this.profile?.userType ?? '').toUpperCase();
    return this.authService.isAdmin() || profileRole === 'ADMIN';
  }

  private syncRoleWithSession(profile: Profile): void {
    const currentUser = this.authService.getUser() ?? {};

    this.authService.saveUser({
      ...currentUser,
      email: profile.email,
      userType: profile.userType,
      role: profile.userType
    });
  }
}