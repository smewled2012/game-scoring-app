import { HttpClient } from '@angular/common/http';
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
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  // Game types
  listGameTypes(): Observable<GameType[]> {
    return this.http.get<GameType[]>(`${this.baseUrl}/game-types`);
  }

  // Sessions
  createSession(payload: SessionCreateRequest): Observable<GameSession> {
    return this.http.post<GameSession>(`${this.baseUrl}/sessions`, payload);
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
    return this.http.post<Match>(`${this.baseUrl}/matches`, payload);
  }
}
