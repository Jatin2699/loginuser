export interface User {
  id?: number;
  name: string;
  email: string;
  role: string;
  password?: string;
  created_at?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}
