import { Directive, HostBinding, HostListener } from '@angular/core';

@Directive({
  selector: '[pressAnimate]',
  standalone: true,
})
export class PressAnimateDirective {
  @HostBinding('class.pressed') pressed = false;
  @HostBinding('class.hovered') hovered = false;

  @HostListener('mousedown') onDown() {
    this.pressed = true;
  }

  @HostListener('mouseup') onUp() {
    this.pressed = false;
  }

  @HostListener('mouseleave') onLeave() {
    this.pressed = false;
    this.hovered = false;
  }

  @HostListener('mouseenter') onEnter() {
    this.hovered = true;
  }
}
