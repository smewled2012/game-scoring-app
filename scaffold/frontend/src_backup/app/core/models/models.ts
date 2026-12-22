export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface GameType {
  id: number;
  name: string;
  scoring_rules: Record<string, unknown>;
}

export type SessionType = 'casual' | 'competition';
export type SessionStatus = 'active' | 'completed';

export interface GameSession {
  id: number;
  game_type_id: number;
  created_by: number;
  name?: string;
  session_type: SessionType;
  start_date: string;
  end_date?: string;
  status: SessionStatus;
  created_at: string;
}

export interface SessionCreateRequest {
  game_type_id: number;
  name?: string;
  session_type: SessionType;
  start_date?: string;
  end_date?: string;
  participant_user_ids: number[];
}

export interface Participant {
  id: number;
  user_id: number;
  running_total_score: number;
}

export interface Standing {
  participant_id: number;
  user_id: number;
  user_name: string;
  total_wins: number;
  total_points: number;
  rank: number;
}

export interface MatchResult {
  participant_id: number;
  score: number;
  is_winner: boolean;
}

export interface Match {
  id: number;
  session_id: number;
  played_at: string;
  notes?: string;
  results: MatchResult[];
}

export interface MatchCreateRequest {
  session_id: number;
  notes?: string;
  results: MatchResult[];
}
