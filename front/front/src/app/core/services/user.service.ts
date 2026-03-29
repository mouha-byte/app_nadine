import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface User {
  id?: number;
  fullName: string;
  email: string;
  password?: string;
  phone?: string | null;
  userType?: string;
  enabled?: boolean;
}

export interface UpdateProfilePayload {
  fullName: string;
  email: string;
  phone?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = `${environment.apiUrl}/users`;

  constructor(private http: HttpClient) {}

  getUsers() {
    return this.http.get<User[]>(this.apiUrl);
  }

  getUserById(id: number) {
    return this.http.get<User>(`${this.apiUrl}/${id}`);
  }

  getMyProfile() {
    return this.http.get<User>(`${this.apiUrl}/me`);
  }

  updateMyProfile(payload: UpdateProfilePayload) {
    return this.http.put<User>(`${this.apiUrl}/me`, payload);
  }

  deleteUser(id: number) {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  createUser(user: any) {
    return this.http.post<User>(this.apiUrl, user);
  }

  updateUser(id: number, user: any) {
    return this.http.put<User>(`${this.apiUrl}/${id}`, user);
  }
}