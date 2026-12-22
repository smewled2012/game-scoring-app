import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PressAnimateDirective } from '../../shared/press-animate.directive';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, PressAnimateDirective],
  template: `
    <div class="auth-card">
      <h3>Register</h3>
      <form #form="ngForm" (ngSubmit)="submit(form)">
        <label>
          Name
          <input type="text" [(ngModel)]="name" name="name" required #nameRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="nameRef.touched && nameRef.invalid">Name is required.</div>

        <label>
          Email
          <input type="email" [(ngModel)]="email" name="email" required #emailRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="emailRef.touched && emailRef.invalid">Enter a valid email.</div>

        <label>
          Password
          <input type="password" [(ngModel)]="password" name="password" required minlength="8" pattern="(?=.*[0-9])(?=.*[A-Z]).*" #pwdRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="pwdRef.touched && pwdRef.invalid">
          <div *ngIf="pwdRef.errors?.['required']">Password is required.</div>
          <div *ngIf="pwdRef.errors?.['minlength']">Minimum 8 characters.</div>
          <div *ngIf="pwdRef.errors?.['pattern']">Include an uppercase letter and a number.</div>
        </div>

        <label>
          Confirm Password
          <input type="password" [(ngModel)]="confirmPassword" name="confirmPassword" required #confirmRef="ngModel" />
        </label>
        <div class="field-error" *ngIf="confirmRef.touched && password !== confirmPassword">Passwords do not match.</div>

        <div style="margin-top:0.5rem">
          <button class="btn" pressAnimate type="submit" [disabled]="form.invalid || password !== confirmPassword">Create account</button>
          <span style="margin-left:0.5rem">{{ status }}</span>
        </div>
      </form>
    </div>
  `,
})
export class RegisterComponent {
  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  status = '';
  @Output() authenticated = new EventEmitter<void>();

  constructor(private api: ApiService) {}

  submit(form: any) {
    if (form.invalid || this.password !== this.confirmPassword) return;
    this.status = 'Creating...';
    this.api.register({ name: this.name, email: this.email, password: this.password }).subscribe(
      () => {
        this.status = 'created - signing in...';
        // auto-login
        this.api.login(this.email, this.password).subscribe(
          (r: any) => {
            const token = r?.access_token;
            if (token) {
              localStorage.setItem('token', token);
              this.status = 'signed in';
              this.authenticated.emit();
            } else {
              this.status = 'created (no token)';
            }
          },
          () => (this.status = 'created, login failed')
        );
      },
      (err) => (this.status = 'error')
    );
  }
}
