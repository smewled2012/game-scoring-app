import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { GameHistory, GameSession, GameType, LeaderboardEntry, SessionType, User } from './core/models/models';
import { ApiService } from './core/services/api.service';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { GameTypesComponent } from './features/game-types/game-types.component';
import { LeaderboardComponent } from './features/leaderboard/leaderboard.component';
import { MatchLogComponent } from './features/match-log/match-log.component';
import { PressAnimateDirective } from './shared/press-animate.directive';

type AppView = 'home' | 'games' | 'auth' | 'participants' | 'scores' | 'leaderboard' | 'history';

interface GameCardDetails {
  icon: string;
  description: string;
}

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    GameTypesComponent,
    LeaderboardComponent,
    MatchLogComponent,
    LoginComponent,
    RegisterComponent,
    PressAnimateDirective,
  ],
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
})
export class App implements OnInit {
  protected readonly title = signal('Game Score Tracker');
  protected readonly view = signal<AppView>('home');
  protected readonly gameTypes = signal<GameType[]>([]);
  protected readonly selectedGameType = signal<GameType | null>(null);
  protected readonly selectedSessionType = signal<SessionType | null>(null);
  protected readonly selectedSessionId = signal<number | undefined>(undefined);
  protected readonly authTab = signal<'register' | 'login'>('register');
  protected readonly profile = signal<User | null>(null);
  protected readonly profileLoading = signal(false);
  protected readonly loadStatus = signal('');
  protected readonly finishStatus = signal('');
  protected readonly completionNotice = signal('');
  protected readonly health = signal('');
  protected readonly standingsRefreshKey = signal(0);
  protected readonly history = signal<GameHistory[]>([]);
  protected readonly leaderboard = signal<LeaderboardEntry[]>([]);
  protected readonly isLoadingHistory = signal(false);
  protected readonly isLoadingLeaderboard = signal(false);
  protected readonly leaderboardEntries = signal<LeaderboardEntry[]>([]);
  protected readonly leaderboardFilter = signal<number | null>(null);
  protected readonly leaderboardLoading = signal(false);
  protected readonly leaderboardStatus = signal('');
  protected readonly historyEntries = signal<GameHistory[]>([]);
  protected readonly historyFilter = signal<number | null>(null);
  protected readonly historyLoading = signal(false);
  protected readonly historyStatus = signal('');
  protected readonly historyDetail = signal<GameHistory | null>(null);

  private readonly gameCardDetails: Record<string, GameCardDetails> = {
    Darts: { icon: '🎯', description: 'Log dart scores, rounds, and winners.' },
    Billiards: { icon: '🎱', description: 'Track frames, player points, and match winners.' },
    Basketball: { icon: '🏀', description: 'Record team or player scores across rounds.' },
    'Board Game': { icon: '🎲', description: 'Manage board-game rounds and final rankings.' },
    'Card Game': { icon: '♠', description: 'Track deals, hands, points, and winners.' },
    'Table Tennis': { icon: '🏓', description: 'Record matches, games, and table-tennis scores.' },
    Other: { icon: '🏆', description: 'Create a flexible scoring session for any game.' },
  };

  private readonly api = inject(ApiService);

  ngOnInit(): void {
    this.loadGameTypes();
    if (localStorage.getItem('token')) {
      this.loadProfile();
    }
  }

  gameCard(gameType: GameType): GameCardDetails {
    return this.gameCardDetails[gameType.name] || {
      icon: '🏆',
      description: `Create and score a ${gameType.name} session.`,
    };
  }

  navigate(view: AppView): void {
    if (view === 'games') {
      this.startGameFlow();
      return;
    }
    if (view === 'leaderboard') {
      if (!this.gameTypes().length) this.loadGameTypes();
      this.loadLeaderboard();
    }
    if (view === 'history') {
      if (!this.gameTypes().length) this.loadGameTypes();
      this.loadHistory();
    }
    this.view.set(view);
  }

  startGameFlow(): void {
    this.completionNotice.set('');
    this.view.set('games');
    this.loadGameTypes();
  }

  loadGameTypes(): void {
    this.loadStatus.set('Loading game types...');
    this.api.listGameTypes().subscribe({
      next: (gameTypes) => {
        this.gameTypes.set(gameTypes);
        this.loadStatus.set(gameTypes.length ? '' : 'No game types are available yet.');
      },
      error: () => this.loadStatus.set('Could not load game types. Check that the API is running.'),
    });
  }

  chooseGameType(gameType: GameType): void {
    this.selectedGameType.set(gameType);
    this.view.set(this.profile() ? 'participants' : 'auth');
  }

  onAuthenticated(): void {
    this.loadProfile();
    this.view.set('participants');
  }

  loadProfile(): void {
    this.profileLoading.set(true);
    this.api.getCurrentUser().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.profileLoading.set(false);
      },
      error: () => {
        localStorage.removeItem('token');
        this.profile.set(null);
        this.profileLoading.set(false);
      },
    });
  }

  logout(): void {
    localStorage.removeItem('token');
    this.profile.set(null);
    this.selectedSessionId.set(undefined);
    this.view.set('home');
  }

  onSessionCreated(session: GameSession): void {
    this.selectedSessionId.set(session.id);
    this.selectedSessionType.set(session.session_type);
    this.view.set('scores');
  }

  finishSession(): void {
    const sessionId = this.selectedSessionId();
    if (!sessionId) return;

    this.finishStatus.set('Finishing session...');
    this.api.finishSession(sessionId).subscribe({
      next: (session) => {
        this.completionNotice.set(
          `${this.selectedGameType()?.name || 'Game'} ${session.session_type} session finished. Scores saved.`,
        );
        this.finishStatus.set('');
        this.selectedSessionId.set(undefined);
        this.selectedSessionType.set(null);
        this.selectedGameType.set(null);
        this.view.set('home');
      },
      error: (error) => {
        this.finishStatus.set(error.error?.detail || 'Could not finish this session.');
      },
    });
  }

  onMatchLogged(): void {
    this.standingsRefreshKey.update((key) => key + 1);
  }

  setAuthTab(tab: 'register' | 'login'): void {
    this.authTab.set(tab);
  }

  back(): void {
    if (this.view() === 'leaderboard' || this.view() === 'history') {
      this.view.set('home');
    } else if (this.view() === 'auth' || this.view() === 'participants') {
      this.view.set('games');
    } else if (this.view() === 'scores') {
      this.view.set('participants');
    } else {
      this.view.set('home');
    }
  }

  checkHealth(): void {
    this.api.healthCheck().subscribe({
      next: (response) => this.health.set(response.status),
      error: () => this.health.set('API unavailable'),
    });
  }

  loadHistory(): void {
    this.historyLoading.set(true);
    this.historyStatus.set('');
    this.api.getCompletedHistory(this.historyFilter()).subscribe({
      next: (history) => {
        this.historyEntries.set(history);
        this.historyLoading.set(false);
        if (!history.length) this.historyStatus.set('No completed games found for this filter.');
      },
      error: () => {
        this.historyLoading.set(false);
        this.historyStatus.set('Could not load game history.');
      },
    });
  }

  setHistoryFilter(gameTypeId: number | null): void {
    this.historyFilter.set(gameTypeId);
    this.loadHistory();
  }

  openHistoryGame(sessionId: number): void {
    this.historyLoading.set(true);
    this.api.getCompletedGame(sessionId).subscribe({
      next: (game) => {
        this.historyDetail.set(game);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyStatus.set('Could not open this completed game.');
        this.historyLoading.set(false);
      },
    });
  }

  closeHistoryDetail(): void {
    this.historyDetail.set(null);
  }

  loadLeaderboard(): void {
    this.leaderboardLoading.set(true);
    this.leaderboardStatus.set('');
    this.api.getLeaderboard(this.leaderboardFilter()).subscribe({
      next: (entries) => {
        this.leaderboardEntries.set(entries);
        this.leaderboardLoading.set(false);
        if (!entries.length) this.leaderboardStatus.set('No ranked players found for this filter.');
      },
      error: () => {
        this.leaderboardLoading.set(false);
        this.leaderboardStatus.set('Could not load the leaderboard.');
      },
    });
  }

  setLeaderboardFilter(gameTypeId: number | null): void {
    this.leaderboardFilter.set(gameTypeId);
    this.loadLeaderboard();
  }
}
