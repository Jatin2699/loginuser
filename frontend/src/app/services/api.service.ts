import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User, AuthResponse, LoginCredentials } from '../models/user.model';
import { environment } from '../../environments/environment';

export interface ActivityLog {
  id: number;
  actor: string;
  method: string;
  path: string;
  status: number;
  body: string;
  timestamp: string;
}

export interface Stats {
  total_users: number;
  admins: number;
  regular_users: number;
  total_actions: number;
  actions_today: number;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  // Auth
  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, credentials);
  }

  // Users
  getUsers(search?: string, role?: string): Observable<User[]> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (role)   params = params.set('role', role);
    return this.http.get<User[]>(`${this.baseUrl}/user`, { params });
  }

  getUser(id: number): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/user/${id}`);
  }

  createUser(user: User): Observable<User> {
    return this.http.post<User>(`${this.baseUrl}/user`, user);
  }

  updateUser(id: number, user: Partial<User>): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/user/${id}`, user);
  }

  deleteUser(id: number): Observable<{ message: string; id: number }> {
    return this.http.delete<{ message: string; id: number }>(`${this.baseUrl}/user/${id}`);
  }

  // Stats
  getStats(): Observable<Stats> {
    return this.http.get<Stats>(`${this.baseUrl}/stats`);
  }

  // Activity log
  getActivityLog(limit = 50): Observable<ActivityLog[]> {
    return this.http.get<ActivityLog[]>(`${this.baseUrl}/activity?limit=${limit}`);
  }

  // Health
  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }
}
