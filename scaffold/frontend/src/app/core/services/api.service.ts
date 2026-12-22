import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  GameSession,
  GameType,
  Match,
  MatchCreateRequest,
  SessionCreateRequest,
  Standing,
  User,
  LeaderboardEntry,
  GameHistory,
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  private authOptions() {
    const token = localStorage.getItem('token');
    return token
      ? { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) }
      : {};
  }

  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/users/me`, this.authOptions());
  }

  // Game types
  listGameTypes(): Observable<GameType[]> {
    return this.http.get<GameType[]>(`${this.baseUrl}/game-types`);
  }

  // Sessions
  createSession(payload: SessionCreateRequest): Observable<GameSession> {
    return this.http.post<GameSession>(`${this.baseUrl}/sessions`, payload, this.authOptions());
  }

  finishSession(sessionId: number): Observable<GameSession> {
    return this.http.post<GameSession>(
      `${this.baseUrl}/sessions/${sessionId}/finish`,
      {},
      this.authOptions(),
    );
  }

  createGameType(payload: { name: string; scoring_rules: Record<string, unknown> }): Observable<GameType> {
    return this.http.post<GameType>(`${this.baseUrl}/game-types`, payload, this.authOptions());
  }

  getSession(sessionId: number): Observable<GameSession> {
    return this.http.get<GameSession>(`${this.baseUrl}/sessions/${sessionId}`);
  }

  getStandings(sessionId: number): Observable<Standing[]> {
    return this.http.get<Standing[]>(
      `${this.baseUrl}/sessions/${sessionId}/standings`
    );
  }

  listMatches(sessionId: number): Observable<Match[]> {
    return this.http.get<Match[]>(
      `${this.baseUrl}/sessions/${sessionId}/matches`
    );
  }

  // Matches
  logMatch(payload: MatchCreateRequest): Observable<Match> {
    return this.http.post<Match>(`${this.baseUrl}/matches`, payload, this.authOptions());
  }

  updateMatchResult(resultId: number, score: number, isWinner: boolean): Observable<unknown> {
    return this.http.put(
      `${this.baseUrl}/match-results/${resultId}`,
      { score, is_winner: isWinner },
      this.authOptions(),
    );
  }

  replaceRoundPlayers(matchId: number, results: Array<{ participant_id: number; score: number; is_winner: boolean }>): Observable<Match> {
    return this.http.put<Match>(
      `${this.baseUrl}/matches/${matchId}/players`,
      { results },
      this.authOptions(),
    );
  }

  // Health
  healthCheck(): Observable<{ status: string }> {
    return this.http.get<{ status: string }>(`${this.baseUrl}/health`);
  }

  // Admin - guests
  listGuests() {
    return this.http.get<{ id: number; name: string; email: string; created_at: string }[]>(
      `${this.baseUrl}/admin/guests`, this.authOptions()
    );
  }

  deleteGuest(userId: number) {
    return this.http.delete(`${this.baseUrl}/admin/guests/${userId}`, this.authOptions());
  }

  // Auth
  register(payload: { name: string; email: string; password: string }) {
    return this.http.post(`${this.baseUrl}/auth/register`, payload);
  }

  login(email: string, password: string) {
    const body = new URLSearchParams();
    body.set('username', email);
    body.set('password', password);
    return this.http.post(`${this.baseUrl}/auth/login`, body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
  }

  // Leaderboards
  getLeaderboard(gameTypeId?: number | null): Observable<LeaderboardEntry[]> {
    const suffix = gameTypeId ? `?game_type_id=${gameTypeId}` : '';
    return this.http.get<LeaderboardEntry[]>(`${this.baseUrl}/leaderboard${suffix}`);
  }

  getCompletedHistory(gameTypeId?: number | null): Observable<GameHistory[]> {
    const suffix = gameTypeId ? `?game_type_id=${gameTypeId}` : '';
    return this.http.get<GameHistory[]>(`${this.baseUrl}/sessions/history/completed${suffix}`);
  }

  getCompletedGame(sessionId: number): Observable<GameHistory> {
    return this.http.get<GameHistory>(`${this.baseUrl}/sessions/history/completed/${sessionId}`);
  }

  listActiveSessions(gameTypeId?: number | null): Observable<GameSession[]> {
    const suffix = gameTypeId ? `?game_type_id=${gameTypeId}` : '';
    return this.http.get<GameSession[]>(`${this.baseUrl}/sessions${suffix}`);
  }
}
