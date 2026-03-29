import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface Profile {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  userType: string;
  enabled: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private apiUrl = `${environment.apiUrl}/users/me`;

  constructor(private http: HttpClient) {}

  getMyProfile() {
    return this.http.get<Profile>(this.apiUrl);
  }

  updateMyProfile(data: { fullName: string; email: string; phone?: string | null }) {
    return this.http.put<Profile>(this.apiUrl, data);
  }
}