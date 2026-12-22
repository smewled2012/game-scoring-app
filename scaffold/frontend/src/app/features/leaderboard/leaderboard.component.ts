import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Standing } from '../../core/models/models';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <table class="leaderboard">
      <thead>
        <tr>
          <th>#</th>
          <th>Player</th>
          <th>Wins</th>
          <th>Points</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let s of standings">
          <td>{{ s.rank }}</td>
          <td>{{ s.user_name }}</td>
          <td>{{ s.total_wins }}</td>
          <td>{{ s.total_points }}</td>
        </tr>
      </tbody>
    </table>
  `,
})
export class LeaderboardComponent implements OnChanges {
  @Input() sessionId?: number;
  @Input() refreshKey = 0;

  standings: Standing[] = [];

  constructor(private api: ApiService) {}

  ngOnChanges(): void {
    if (this.sessionId !== undefined && this.sessionId !== null) {
      this.api.getStandings(this.sessionId).subscribe({
        next: (data) => (this.standings = data),
        error: () => (this.standings = []),
      });
    }
  }
}
