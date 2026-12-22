import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PressAnimateDirective } from '../../shared/press-animate.directive';
import { ApiService } from '../../core/services/api.service';
import { GameSession, Match, Standing } from '../../core/models/models';

interface RoundEditPlayer {
  resultId: number;
  participantId: number;
  playerName: string;
  score: number;
  isWinner: boolean;
  selected: boolean;
}

interface MatchParticipantResult {
  participant_id: number;
  user_name?: string;
  score: number;
  is_winner: boolean;
}

@Component({
  selector: 'app-match-log',
  standalone: true,
  imports: [CommonModule, FormsModule, PressAnimateDirective],
  template: `
    <div class="match-log scoreboard-panel">
      <div class="scoreboard-heading">
        <div>
          <p class="eyebrow">{{ gameTypeName || 'GAME' }} · {{ sessionType || 'casual' }}</p>
          <h3>{{ gameName || 'Game scoreboard' }}</h3>
        </div>
        <div class="round-status">
          <span>Current round</span>
          <strong>{{ matches.length + 1 }}</strong>
        </div>
      </div>

      <div class="scoring-rule" *ngIf="scoringRule">{{ scoringRule }}</div>

      <div class="scoreboard-table-wrap" *ngIf="participants.length">
        <table class="scoreboard-table">
          <thead>
            <tr>
              <th>Player</th>
              <th *ngFor="let match of matches; let roundIndex = index">Round {{ roundIndex + 1 }}</th>
              <th>{{ matches.length ? 'Total' : 'Next round' }}</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let participant of participants" [class.leader-row]="isLeader(participant.participant_id)">
              <th>
                {{ participant.user_name || ('Participant ' + participant.participant_id) }}
                <span class="leader-badge" *ngIf="isLeader(participant.participant_id)">Leader{{ leaders.length > 1 ? ' / Tie' : '' }}</span>
              </th>
              <td *ngFor="let match of matches">
                {{ scoreFor(match, participant.participant_id) }}
              </td>
              <td class="total-score"><strong>{{ totalFor(participant.participant_id) }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="!sessionId">Select a session first.</div>
      <form *ngIf="sessionId" class="round-entry" (ngSubmit)="submit()">
        <div class="round-entry-header">
          <h3>Enter round {{ matches.length + 1 }} scores</h3>
          <p>Scores must be zero or greater.</p>
        </div>

        <label class="notes-field">
          Round notes
          <input type="text" [(ngModel)]="notes" name="notes" placeholder="Optional" />
        </label>

        <div class="round-score-grid" *ngIf="participants.length">
          <div *ngFor="let participant of participants" class="round-score-row">
            <div>
              <strong>{{ participant.user_name || ('Participant ' + participant.participant_id) }}</strong>
            </div>
            <label>
              Score
              <input
                class="form-input"
                type="number"
                min="0"
                [(ngModel)]="participant.score"
                name="score_{{ participant.participant_id }}"
                required
              />
            </label>
            <label class="winner-control">
              <input
                type="checkbox"
                [(ngModel)]="participant.is_winner"
                name="winner_{{ participant.participant_id }}"
              />
              Winner
            </label>
          </div>
        </div>

        <div *ngIf="participants.length === 0">No participants found for this session.</div>
        <button type="submit" class="btn save-round-button" pressAnimate [disabled]="participants.length < 2 || saving">
          {{ saving ? 'Saving round...' : 'Save round scores' }}
        </button>
        <span class="score-status" *ngIf="status" role="status">{{ status }}</span>
      </form>

      <section class="round-history" *ngIf="matches.length">
        <div class="round-history-heading">
          <h3>Saved rounds</h3>
          <button
            type="button"
            class="text-button"
            *ngIf="canCorrect && editRound === null"
            (click)="beginRoundEdit()"
          >Edit selected round players</button>
        </div>

        <div class="round-edit-panel" *ngIf="editRound !== null">
          <div class="round-entry-header">
            <h3>Edit Round {{ editRound }}</h3>
            <button type="button" class="text-button" (click)="cancelRoundEdit()">Cancel</button>
          </div>
          <label class="round-select-label">
            Selected round
            <select [(ngModel)]="editRound" name="edit_round" (ngModelChange)="loadRoundForEdit($event)">
              <option *ngFor="let match of matches" [ngValue]="match.round_number">Round {{ match.round_number }}</option>
            </select>
          </label>
          <div class="round-edit-grid">
            <div *ngFor="let player of roundEditPlayers" class="round-edit-player">
              <label class="player-select-control">
                <input type="checkbox" [(ngModel)]="player.selected" name="edit_selected_{{player.participantId}}" />
                <strong>{{ player.playerName }}</strong>
              </label>
              <label *ngIf="player.selected">
                Score
                <input class="form-input" type="number" min="0" [(ngModel)]="player.score" name="edit_score_{{player.participantId}}" />
              </label>
              <label class="winner-control" *ngIf="player.selected">
                <input type="checkbox" [(ngModel)]="player.isWinner" name="edit_winner_{{player.participantId}}" />
                Winner
              </label>
            </div>
          </div>
          <button type="button" class="btn save-round-button" (click)="saveRoundEdit()">Save player edits</button>
          <span class="score-status" *ngIf="roundEditStatus" role="status">{{ roundEditStatus }}</span>
        </div>

        <ol>
          <li *ngFor="let match of matches; let roundIndex = index">
            <div class="round-heading">
              <strong>Round {{ roundIndex + 1 }}</strong>
              <time>{{ match.played_at | date: 'short' }}</time>
            </div>
            <ul>
              <li *ngFor="let result of match.results">
                <span>{{ participantName(result.participant_id) }}</span>
                <strong>{{ result.score }} pts</strong>
                <span *ngIf="result.is_winner" class="winner-label">Winner</span>

                <ng-container *ngIf="canCorrect && editResultId !== result.id">
                  <button type="button" class="correct-button" (click)="beginCorrection(result)">Correct</button>
                </ng-container>

                <div class="correction-row" *ngIf="canCorrect && editResultId === result.id">
                  <label>
                    Score
                    <input class="form-input" type="number" min="0" [(ngModel)]="correctionScore" name="correction_{{ result.id }}" />
                  </label>
                  <label>
                    <input type="checkbox" [(ngModel)]="correctionWinner" name="correction_winner_{{ result.id }}" />
                    Winner
                  </label>
                  <button type="button" class="btn small" (click)="saveCorrection(result.id)">Save</button>
                  <button type="button" class="text-button" (click)="cancelCorrection()">Cancel</button>
                </div>
              </li>
            </ul>
            <p *ngIf="match.notes">{{ match.notes }}</p>
          </li>
        </ol>
      </section>
    </div>
  `,
})
export class MatchLogComponent implements OnChanges {
  @Input() sessionId?: number;
  @Input() gameName = '';
  @Input() gameTypeName = '';
  @Input() sessionType = '';
  @Output() matchLogged = new EventEmitter<void>();

  notes = '';
  status = '';
  participants: MatchParticipantResult[] = [];
  matches: Match[] = [];
  standings: Standing[] = [];
  leaders: number[] = [];
  scoringRule = '';
  saving = false;
  canCorrect = false;
  editResultId: number | null = null;
  correctionScore = 0;
  correctionWinner = false;
  editRound: number | null = null;
  roundEditPlayers: RoundEditPlayer[] = [];
  roundEditStatus = '';

  constructor(private api: ApiService) {}

  ngOnChanges(): void {
    if (!this.sessionId) return;

    this.canCorrect = Boolean(localStorage.getItem('token'));
    this.loadSessionDetails();
    this.loadParticipants();
    this.loadMatches();
  }

  private loadSessionDetails(): void {
    if (!this.sessionId) return;
    this.api.getSession(this.sessionId).subscribe({
      next: (session: GameSession) => {
        this.sessionType = session.session_type;
        this.api.listGameTypes().subscribe((types) => {
          const gameType = types.find((type) => type.id === session.game_type_id);
          this.gameTypeName = gameType?.name || this.gameTypeName;
          this.scoringRule = this.formatScoringRule(gameType?.scoring_rules);
        });
      },
    });
  }

  private formatScoringRule(rules: Record<string, unknown> | undefined): string {
    if (!rules || Object.keys(rules).length === 0) return 'Scoring rule: Highest total points wins';
    const winCondition = String(rules['win_condition'] || 'highest_score');
    const raceTo = rules['race_to'];
    if (winCondition === 'lowest_score') return 'Scoring rule: Lowest total points wins';
    if (raceTo) return `Scoring rule: First to ${raceTo} points`;
    return 'Scoring rule: Highest total points wins';
  }

  private loadParticipants(): void {
    if (!this.sessionId) return;
    this.api.getStandings(this.sessionId).subscribe({
      next: (standings) => {
        this.standings = standings;
        this.participants = standings.map((standing) => ({
          participant_id: standing.participant_id,
          user_name: standing.user_name,
          score: 0,
          is_winner: false,
        }));
        this.calculateLeaders();
      },
      error: (error) => {
        this.participants = [];
        this.status = error.error?.detail || 'Could not load session participants';
      },
    });
  }

  private loadMatches(): void {
    if (!this.sessionId) return;
    this.api.listMatches(this.sessionId).subscribe({
      next: (matches) => {
        this.matches = matches;
        this.calculateLeaders();
      },
      error: () => (this.matches = []),
    });
  }

  participantName(participantId: number): string {
    return this.participants.find((participant) => participant.participant_id === participantId)?.user_name
      || `Participant ${participantId}`;
  }

  scoreFor(match: Match, participantId: number): number {
    return match.results.find((result) => result.participant_id === participantId)?.score ?? 0;
  }

  totalFor(participantId: number): number {
    return this.matches.reduce(
      (total, match) => total + this.scoreFor(match, participantId),
      0,
    );
  }

  isLeader(participantId: number): boolean {
    return this.leaders.includes(participantId);
  }

  private calculateLeaders(): void {
    if (!this.participants.length) {
      this.leaders = [];
      return;
    }

    const totals = this.participants.map((participant) => ({
      participantId: participant.participant_id,
      total: this.totalFor(participant.participant_id),
    }));
    const highest = Math.max(...totals.map((entry) => entry.total));
    this.leaders = totals
      .filter((entry) => entry.total === highest)
      .map((entry) => entry.participantId);
  }

  submit(): void {
    if (!this.sessionId || this.participants.length < 2) return;

    const invalid = this.participants.find((participant) =>
      !Number.isInteger(participant.score) || participant.score < 0,
    );
    if (invalid) {
      this.status = 'Round scores must be whole numbers of zero or greater.';
      return;
    }

    this.saving = true;
    this.status = '';
    const payload = {
      session_id: this.sessionId,
      notes: this.notes,
      results: this.participants.map(({ participant_id, score, is_winner }) => ({
        participant_id,
        score,
        is_winner,
      })),
    };

    this.api.logMatch(payload).subscribe({
      next: () => {
        this.status = 'Round saved';
        this.notes = '';
        for (const participant of this.participants) {
          participant.score = 0;
          participant.is_winner = false;
        }
        this.saving = false;
        this.loadMatches();
        this.loadParticipants();
        this.matchLogged.emit();
      },
      error: (error) => {
        this.saving = false;
        this.status = error.error?.detail || 'Could not save round. Sign in and try again.';
      },
    });
  }

  beginCorrection(result: any): void {
    this.editResultId = result.id;
    this.correctionScore = result.score;
    this.correctionWinner = result.is_winner;
  }

  cancelCorrection(): void {
    this.editResultId = null;
  }

  saveCorrection(resultId: number): void {
    if (!Number.isInteger(this.correctionScore) || this.correctionScore < 0) {
      this.status = 'Corrected scores must be whole numbers of zero or greater.';
      return;
    }

    this.api.updateMatchResult(resultId, this.correctionScore, this.correctionWinner).subscribe({
      next: () => {
        this.editResultId = null;
        this.status = 'Score corrected';
        this.loadMatches();
        this.loadParticipants();
        this.matchLogged.emit();
      },
      error: (error) => {
        this.status = error.error?.detail || 'Could not correct the score.';
      },
    });
  }

  beginRoundEdit(): void {
    if (!this.matches.length) return;
    this.editRound = this.matches[this.matches.length - 1].round_number;
    this.loadRoundForEdit(this.editRound);
  }

  loadRoundForEdit(roundNumber: number): void {
    const selectedMatch = this.matches.find((match) => match.round_number === roundNumber);
    if (!selectedMatch) {
      this.roundEditPlayers = [];
      return;
    }

    const existingResults = new Map(
      selectedMatch.results.map((result) => [result.participant_id, result]),
    );

    this.roundEditPlayers = this.participants.map((participant) => {
      const existing = existingResults.get(participant.participant_id);
      return {
        resultId: existing?.id || 0,
        participantId: participant.participant_id,
        playerName: participant.user_name || `Participant ${participant.participant_id}`,
        score: existing?.score || 0,
        isWinner: existing?.is_winner || false,
        selected: Boolean(existing),
      };
    });
    this.roundEditStatus = '';
  }

  cancelRoundEdit(): void {
    this.editRound = null;
    this.roundEditPlayers = [];
    this.roundEditStatus = '';
  }

  saveRoundEdit(): void {
    const selectedPlayers = this.roundEditPlayers.filter((player) => player.selected);
    if (selectedPlayers.length < 2) {
      this.roundEditStatus = 'Select at least two players for this round.';
      return;
    }

    const invalid = selectedPlayers.find((player) =>
      !Number.isInteger(player.score) || player.score < 0,
    );
    if (invalid) {
      this.roundEditStatus = 'Player scores must be whole numbers of zero or greater.';
      return;
    }

    const match = this.matches.find((candidate) => candidate.round_number === this.editRound);
    if (!match) {
      this.roundEditStatus = 'Could not find the selected round.';
      return;
    }

    const results = selectedPlayers.map((player) => ({
      participant_id: player.participantId,
      score: player.score,
      is_winner: player.isWinner,
    }));

    this.roundEditStatus = 'Saving selected round players...';
    this.api.replaceRoundPlayers(match.id, results).subscribe({
      next: () => {
        this.roundEditStatus = 'Selected round players saved';
        this.loadMatches();
        this.loadParticipants();
        this.matchLogged.emit();
        setTimeout(() => this.cancelRoundEdit(), 350);
      },
      error: (error) => {
        this.roundEditStatus = error.error?.detail || 'Could not save selected round players.';
      },
    });
  }
}
