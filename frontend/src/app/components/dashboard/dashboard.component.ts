import { Component, OnInit } from '@angular/core';
import { ApiService, ActivityLog, Stats } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  users: User[] = [];
  stats: Stats | null = null;
  activityLog: ActivityLog[] = [];
  loading = false;
  showForm = false;
  editUser: User | null = null;
  deleteConfirmId: number | null = null;
  currentUser: User | null = null;
  searchTerm = '';
  activeTab: 'users' | 'activity' = 'users';

  constructor(
    private api: ApiService,
    public auth: AuthService,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.currentUser = this.auth.getCurrentUser();
    this.loadAll();
  }

  loadAll(): void {
    this.loadUsers();
    this.loadStats();
    this.loadActivity();
  }

  loadUsers(): void {
    this.loading = true;
    this.api.getUsers().subscribe({
      next: (users) => { this.users = users; this.loading = false; },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to load users');
        this.loading = false;
      }
    });
  }

  loadStats(): void {
    this.api.getStats().subscribe({
      next: (s) => this.stats = s,
      error: () => {}
    });
  }

  loadActivity(): void {
    this.api.getActivityLog(30).subscribe({
      next: (log) => this.activityLog = log,
      error: () => {}
    });
  }

  get filteredUsers(): User[] {
    if (!this.searchTerm) return this.users;
    const s = this.searchTerm.toLowerCase();
    return this.users.filter(u =>
      u.name.toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      u.role.toLowerCase().includes(s)
    );
  }

  openAddForm(): void { this.editUser = null; this.showForm = true; }

  openEditForm(user: User): void { this.editUser = { ...user }; this.showForm = true; }

  onFormSaved(isEdit: boolean): void {
    this.showForm = false;
    this.toast.success(isEdit ? 'User updated successfully' : 'User created successfully');
    this.loadAll();
  }

  onFormCancelled(): void { this.showForm = false; this.editUser = null; }

  confirmDelete(id: number): void { this.deleteConfirmId = id; }

  deleteUser(): void {
    if (!this.deleteConfirmId) return;
    const id = this.deleteConfirmId;
    this.deleteConfirmId = null;
    this.api.deleteUser(id).subscribe({
      next: () => { this.toast.success('User deleted'); this.loadAll(); },
      error: (err) => this.toast.error(err.error?.error || 'Delete failed')
    });
  }

  getRoleClass(role: string): string {
    return role === 'admin' ? 'badge-admin' : 'badge-user';
  }

  getMethodClass(method: string): string {
    const map: Record<string, string> = { GET: 'method-get', POST: 'method-post', PUT: 'method-put', DELETE: 'method-delete' };
    return map[method] || '';
  }

  getStatusClass(status: number): string {
    if (status >= 500) return 'status-error';
    if (status >= 400) return 'status-warn';
    return 'status-ok';
  }
}
