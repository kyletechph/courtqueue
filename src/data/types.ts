export type Sport = 'badminton' | 'pickleball';
export type Format = 'winners_losers' | 'mix' | 'fixed' | 'stay_on';
export type PlayerStatus = 'going' | 'waitlist' | 'here' | 'left';
export type Side = 'new' | 'winners' | 'losers';

export type Profile = { id: string; name: string; level: number; side: 'left' | 'right' | 'either'; days: string[]; show_record: boolean };
export type Venue = { id: string; name: string; area: string; lat: number; lng: number; courts: number; sports: Sport[] };
export type Club = { id: string; name: string; sport: Sport; venue_id: string; created_by: string };
export type ClubMember = { club_id: string; profile_id: string; role: 'host' | 'member' };
export type Session = {
  id: string; club_id: string; host_id: string; name: string; starts_at: string; ends_at: string;
  courts: number; player_limit: number; minutes_per_game: number; fee: number; format: Format;
};
export type SessionPlayer = { session_id: string; profile_id: string; status: PlayerStatus; paused: boolean; paid: boolean; joined_at: string };
export type Entry = { id: string; session_id: string; player1: string; player2: string | null; side: Side; state: 'waiting' | 'playing' | 'done'; seq: number };
export type Match = {
  id: string; session_id: string; court: number; entry_a: string; entry_b: string;
  a1: string; a2: string; b1: string; b2: string; on_my_way: string[];
  status: 'called' | 'playing' | 'done'; score_a: number | null; score_b: number | null;
  called_at: string; started_at: string | null; ended_at: string | null;
};
export type Message = { id: string; session_id: string; profile_id: string; body: string; created_at: string };
export type Alert = {
  id: string; profile_id: string; kind: string; title: string; body: string;
  session_id: string | null; match_id: string | null; read: boolean; created_at: string;
};

export type SessionSummary = Session & { club: Club; venue: Venue; going: number; waitlist: number; mine: PlayerStatus | null };
/** Everything one session screen needs, fetched together so it never disagrees with itself. */
export type Live = {
  session: SessionSummary; players: SessionPlayer[]; entries: Entry[]; matches: Match[];
  names: Record<string, string>; fetchedAt: string;
};
export type ClubSummary = Club & { venue: Venue; members: number; mine: 'host' | 'member' | null };
export type ClubDetail = ClubSummary & { people: (Profile & { role: 'host' | 'member' })[]; sessions: SessionSummary[] };
export type RankRow = { profile_id: string; name: string; wins: number; losses: number };
export type HistoryRow = { match: Match; partner: string; opponents: [string, string]; won: boolean; mine: number; theirs: number; session: string };
export type Teammate = Profile & { games: number; wins: number };
export type NewSession = Omit<Session, 'id' | 'host_id'>;

export interface Backend {
  readonly demo: boolean;
  /** Calls back with the signed-in player's id, or null. Returns an unsubscribe function. */
  onAuth(cb: (id: string | null) => void): () => void;
  sendCode(phone: string): Promise<void>;
  verifyCode(phone: string, code: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;

  profile(id: string): Promise<Profile>;
  saveProfile(p: Partial<Omit<Profile, 'id'>>): Promise<void>;
  stats(id: string): Promise<{ wins: number; losses: number }>;
  history(id: string): Promise<HistoryRow[]>;
  teammates(): Promise<Teammate[]>;

  sessions(): Promise<SessionSummary[]>;
  live(id: string): Promise<Live>;
  venues(): Promise<Venue[]>;
  clubs(): Promise<ClubSummary[]>;
  club(id: string): Promise<ClubDetail>;
  ranking(club: string): Promise<RankRow[]>;
  createClub(name: string, sport: Sport, venue: string): Promise<string>;
  joinClub(id: string): Promise<void>;
  createSession(s: NewSession): Promise<string>;

  joinSession(id: string): Promise<PlayerStatus>;
  leaveSession(id: string): Promise<void>;
  checkIn(id: string): Promise<void>;
  setPaused(session: string, player: string, paused: boolean): Promise<void>;
  removePlayer(session: string, player: string): Promise<void>;
  setPaid(session: string, player: string, paid: boolean): Promise<void>;
  setFormat(session: string, f: Format): Promise<void>;
  onMyWay(match: string): Promise<void>;
  startMatch(match: string): Promise<void>;
  noShow(match: string, player: string): Promise<void>;
  saveScore(match: string, a: number, b: number): Promise<void>;
  editScore(match: string, a: number, b: number): Promise<void>;
  invite(session: string, player: string): Promise<void>;

  messages(session: string): Promise<Message[]>;
  sendMessage(session: string, body: string): Promise<void>;
  alerts(): Promise<Alert[]>;
  markAlertsRead(): Promise<void>;
  savePushToken(token: string): Promise<void>;
  /** Fires when anything in the session changes. */
  watchSession(id: string, cb: () => void): () => void;
  /** Fires when the signed-in player gets a new alert. */
  watchAlerts(cb: (a: Alert) => void): () => void;
}
