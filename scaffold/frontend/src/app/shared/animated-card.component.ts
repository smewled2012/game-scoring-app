import { Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, state, style, animate, transition } from '@angular/animations';

@Component({
  selector: 'app-animated-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="card" [@fadeIn]>
      <h2 (click)="toggle()">{{ title }}</h2>
      <div class="card-body" [@collapse]="collapsed() ? 'closed' : 'open'">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  animations: [
    trigger('fadeIn', [transition(':enter', [style({ opacity: 0 }), animate('360ms ease-out', style({ opacity: 1 }))])]),
    trigger('collapse', [
      state('open', style({ height: '*', opacity: 1, overflow: 'hidden' })),
      state('closed', style({ height: '0px', opacity: 0, overflow: 'hidden' })),
      transition('open <=> closed', [animate('250ms ease-in-out')]),
    ]),
  ],
})
export class AnimatedCardComponent {
  @Input() title = '';
  collapsed = signal(false);

  toggle() {
    this.collapsed.set(!this.collapsed());
  }
}
