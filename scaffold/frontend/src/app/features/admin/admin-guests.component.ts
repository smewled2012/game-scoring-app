import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { PressAnimateDirective } from '../../shared/press-animate.directive';

@Component({
  selector: 'app-admin-guests',
  standalone: true,
  imports: [CommonModule, PressAnimateDirective],
  template: `
    <section class="card admin-guests">
      <h2>Guest Users</h2>
      <div *ngIf="!guests.length">No guest users found.</div>
      <table *ngIf="guests.length" class="guest-table">
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Created</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let g of guests">
            <td>{{ g.id }}</td>
            <td>{{ g.name }}</td>
            <td>{{ g.email }}</td>
            <td>{{ g.created_at | date:'short' }}</td>
            <td><button class="btn small" pressAnimate (click)="remove(g.id)">Remove</button></td>
          </tr>
        </tbody>
      </table>
    </section>
  `,
})
export class AdminGuestsComponent implements OnInit {
  guests: Array<{ id: number; name: string; email: string; created_at: string }> = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    if (localStorage.getItem('token')) this.load();
  }

  load(): void {
    this.api.listGuests().subscribe({
      next: (guests) => (this.guests = guests || []),
      error: () => (this.guests = []),
    });
  }

  remove(id: number): void {
    if (!confirm('Remove guest user and related participant data?')) return;
    this.api.deleteGuest(id).subscribe(() => this.load(), () => alert('Failed to delete'));
  }
}
