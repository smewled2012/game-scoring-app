import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { Standing } from '../../core/models/models';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule, MatTableModule],
  template: `
    <table mat-table [dataSource]="standings" class="mat-elevation-z1">
      <ng-container matColumnDef="rank">
        <th mat-header-cell *matHeaderCellDef>#</th>
        <td mat-cell *matCellDef="let s">{{ s.rank }}</td>
      </ng-container>

      <ng-container matColumnDef="user_name">
        <th mat-header-cell *matHeaderCellDef>Player</th>
        <td mat-cell *matCellDef="let s">{{ s.user_name }}</td>
      </ng-container>

      <ng-container matColumnDef="total_wins">
        <th mat-header-cell *matHeaderCellDef>Wins</th>
        <td mat-cell *matCellDef="let s">{{ s.total_wins }}</td>
      </ng-container>

      <ng-container matColumnDef="total_points">
        <th mat-header-cell *matHeaderCellDef>Points</th>
        <td mat-cell *matCellDef="let s">{{ s.total_points }}</td>
      </ng-container>

      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let row; columns: columns"></tr>
    </table>
  `,
})
export class LeaderboardComponent implements OnChanges {
  @Input({ required: true }) sessionId!: number;

  standings: Standing[] = [];
  columns = ['rank', 'user_name', 'total_wins', 'total_points'];

  constructor(private api: ApiService) {}

  ngOnChanges(): void {
    if (this.sessionId) {
      this.api.getStandings(this.sessionId).subscribe((data) => {
        this.standings = data;
      });
    }
  }
}
