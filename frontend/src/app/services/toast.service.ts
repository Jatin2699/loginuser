import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private counter = 0;
  toasts$ = new Subject<Toast[]>();
  private toasts: Toast[] = [];

  private emit() { this.toasts$.next([...this.toasts]); }

  show(message: string, type: Toast['type'] = 'info', duration = 3500): void {
    const toast: Toast = { id: ++this.counter, type, message, duration };
    this.toasts.push(toast);
    this.emit();
    setTimeout(() => this.dismiss(toast.id), duration);
  }

  success(msg: string) { this.show(msg, 'success'); }
  error(msg: string)   { this.show(msg, 'error', 5000); }
  info(msg: string)    { this.show(msg, 'info'); }
  warning(msg: string) { this.show(msg, 'warning'); }

  dismiss(id: number): void {
    this.toasts = this.toasts.filter(t => t.id !== id);
    this.emit();
  }
}
