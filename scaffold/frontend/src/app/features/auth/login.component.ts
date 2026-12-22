import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PressAnimateDirective } from '../../shared/press-animate.directive';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, PressAnimateDirective],
  template: `
    <div class="auth-card">
      <h3>Login</h3>
      <form #form="ngForm" (ngSubmit)="submit(form)">
        <label>
          Email
          <input type="email" [(ngModel)]="email" name="email" required #emailRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="emailRef.invalid && emailRef.touched">Enter a valid email.</div>

        <label>
          Password
          <input type="password" [(ngModel)]="password" name="password" required minlength="8" #pwdRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="pwdRef.touched && pwdRef.invalid">
          <div *ngIf="pwdRef.errors?.['required']">Password is required.</div>
          <div *ngIf="pwdRef.errors?.['minlength']">Minimum 8 characters.</div>
        </div>

        <div style="margin-top:0.5rem">
          <button class="btn" pressAnimate type="submit" [disabled]="form.invalid">Sign in</button>
          <span style="margin-left:0.5rem">{{ status }}</span>
        </div>
      </form>
    </div>
  `,
})
export class LoginComponent {
  email = '';
  password = '';
  status = '';
  @Output() authenticated = new EventEmitter<void>();

  constructor(private api: ApiService) {}

  submit(form: any) {
    if (form.invalid) return;
    this.status = 'Signing in...';
    this.api.login(this.email, this.password).subscribe(
      (r: any) => {
        const token = r?.access_token;
        if (token) {
          localStorage.setItem('token', token);
          this.status = 'Signed in';
          this.authenticated.emit();
        } else {
          this.status = 'no-token';
        }
      },
      () => (this.status = 'error')
    );
  }
}
