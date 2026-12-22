import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PressAnimateDirective } from '../../shared/press-animate.directive';
import { ApiService } from '../../core/services/api.service';
import { GameSession, GameType } from '../../core/models/models';

@Component({
  selector: 'app-game-types',
  standalone: true,
  imports: [CommonModule, FormsModule, PressAnimateDirective],
  template: `
    <section class="game-types create-game-panel">
      <p class="selected-game">{{ selectedGameTypeName }}</p>

      <form class="session-form" (ngSubmit)="createSession()" novalidate>
        <div class="form-row">
          <label for="session-name">Game name <span class="required-mark">*</span></label>
          <input
            id="session-name"
            class="form-input"
            type="text"
            [(ngModel)]="form.name"
            name="name"
            placeholder="Enter a game name"
            required
          />
        </div>

        <div class="form-grid">
          <div class="form-row">
            <label for="game-type">Game type <span class="required-mark">*</span></label>
            <select
              id="game-type"
              class="form-input"
              [(ngModel)]="form.game_type_id"
              name="game_type_id"
              required
              (ngModelChange)="onGameTypeChange()"
            >
              <option [ngValue]="null" disabled>Select a game type</option>
              <option *ngFor="let gameType of gameTypes" [ngValue]="gameType.id">
                {{ gameType.name }}
              </option>
            </select>
          </div>

          <div class="form-row">
            <label for="game-date">Game date <span class="required-mark">*</span></label>
            <input
              id="game-date"
              class="form-input"
              type="date"
              [(ngModel)]="form.game_date"
              name="game_date"
              required
            />
          </div>
        </div>

        <div class="form-grid">
          <div class="form-row">
            <label for="player-count">Number of players <span class="required-mark">*</span></label>
            <input
              id="player-count"
              class="form-input"
              type="number"
              min="2"
              max="20"
              [(ngModel)]="form.player_count"
              name="player_count"
              (ngModelChange)="setPlayerCount()"
              required
            />
          </div>

          <div class="form-row">
            <label for="session-type">Session type</label>
            <select id="session-type" class="form-input" [(ngModel)]="form.session_type" name="session_type">
              <option value="casual">Casual</option>
              <option value="competition">Competition</option>
            </select>
          </div>
        </div>

        <div class="form-row" *ngIf="form.session_type === 'competition'">
          <label for="end-date">Competition end date <span class="required-mark">*</span></label>
          <input id="end-date" class="form-input" type="date" [(ngModel)]="form.end_date" name="end_date" required />
        </div>

        <div class="participants-rows">
          <div class="participant-heading">
            <label>Player names</label>
            <span>{{ form.participants.length }} players</span>
          </div>
          <div *ngFor="let p of form.participants; let i = index" class="participant-row">
            <span class="player-number">{{ i + 1 }}</span>
            <input
              class="form-input"
              type="text"
              [(ngModel)]="p.name"
              name="participant_name_{{ i }}"
              placeholder="Player {{ i + 1 }} name"
              required
            />
            <button
              type="button"
              class="btn small remove-player"
              pressAnimate
              [disabled]="form.participants.length <= 2"
              (click)="removeParticipant(i)"
            >Remove</button>
          </div>
          <button type="button" class="text-button" pressAnimate (click)="addParticipant()">
            + Add player
          </button>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn start-game-button" pressAnimate [disabled]="saving">
            {{ saving ? 'Starting game...' : 'Start Game' }}
          </button>
        </div>
      </form>

      <div *ngIf="validationError" class="form-error" role="alert">{{ validationError }}</div>
      <div *ngIf="sessionStatus" class="form-status" role="status">{{ sessionStatus }}</div>
    </section>
  `,
})
export class GameTypesComponent implements OnInit {
  @Input() selectedGameTypeId: number | null = null;
  @Input() selectedGameTypeName = '';
  @Input() gameTypes: GameType[] = [];
  @Output() sessionCreated = new EventEmitter<GameSession>();

  sessionStatus = '';
  validationError = '';
  saving = false;

  form: {
    name: string;
    game_type_id: number | null;
    game_date: string;
    player_count: number;
    session_type: 'casual' | 'competition';
    end_date: string;
    participants: { name: string }[];
  } = {
    name: '',
    game_type_id: null,
    game_date: new Date().toISOString().slice(0, 10),
    player_count: 2,
    session_type: 'casual',
    end_date: '',
    participants: [{ name: '' }, { name: '' }],
  };

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    if (this.selectedGameTypeId) {
      this.form.game_type_id = this.selectedGameTypeId;
    }
  }

  onGameTypeChange(): void {
    const selected = this.gameTypes.find((gameType) => gameType.id === this.form.game_type_id);
    if (selected) {
      this.selectedGameTypeName = selected.name;
    }
  }

  setPlayerCount(): void {
    const requested = Math.max(2, Math.min(20, Number(this.form.player_count) || 2));
    this.form.player_count = requested;

    while (this.form.participants.length < requested) {
      this.form.participants.push({ name: '' });
    }
    if (this.form.participants.length > requested) {
      this.form.participants.splice(requested);
    }
  }

  addParticipant(): void {
    if (this.form.participants.length >= 20) {
      this.validationError = 'A game can contain a maximum of 20 players.';
      return;
    }
    this.form.participants.push({ name: '' });
    this.form.player_count = this.form.participants.length;
  }

  removeParticipant(index: number): void {
    if (this.form.participants.length <= 2) return;
    this.form.participants.splice(index, 1);
    this.form.player_count = this.form.participants.length;
  }

  createSession(): void {
    this.validationError = '';
    this.sessionStatus = '';

    if (!this.form.name.trim()) {
      this.validationError = 'Game name is required.';
      return;
    }
    if (!this.form.game_type_id) {
      this.validationError = 'Please select a game type.';
      return;
    }
    if (!this.form.game_date) {
      this.validationError = 'Game date is required.';
      return;
    }

    const names = this.form.participants.map((participant) => participant.name.trim());
    if (names.length < 2) {
      this.validationError = 'A game requires at least two players.';
      return;
    }

    const emptyNameIndex = names.findIndex((name) => !name);
    if (emptyNameIndex !== -1) {
      this.validationError = `Enter a name for player ${emptyNameIndex + 1}.`;
      return;
    }

    const normalizedNames = names.map((name) => name.toLowerCase());
    if (new Set(normalizedNames).size !== normalizedNames.length) {
      this.validationError = 'Player names must be unique within this game.';
      return;
    }

    if (this.form.session_type === 'competition' && !this.form.end_date) {
      this.validationError = 'Choose an end date for the competition.';
      return;
    }

    const payload = {
      game_type_id: this.form.game_type_id,
      name: this.form.name.trim(),
      session_type: this.form.session_type,
      start_date: this.form.game_date,
      end_date: this.form.end_date || undefined,
      participants: names.map((name) => ({ name })),
    };

    this.saving = true;
    this.sessionStatus = 'Saving game...';
    this.api.createSession(payload).subscribe({
      next: (session) => {
        this.saving = false;
        this.sessionStatus = 'Game started';
        this.sessionCreated.emit(session);
      },
      error: (error) => {
        this.saving = false;
        this.validationError = error.error?.detail || 'Could not start the game. Check your details and try again.';
        this.sessionStatus = '';
      },
    });
  }
}
