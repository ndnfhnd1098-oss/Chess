import { useEffect, useState } from 'react';
import { ArrowLeft, Copy, Search, Trophy, UserPlus, Users, Check, Swords } from 'lucide-react';
import { onlineClient, OnlineRoomSnapshot } from '../game/onlineClient';
import { TIME_CONTROLS } from '../game/themes';
import { getCopy } from '../i18n/translations';
import {
  AppSettings,
  OnlinePlayerSummary,
  PieceColor,
  PlayerProfile,
  TournamentSummary,
} from '../game/types';

interface SocialViewProps {
  settings: AppSettings;
  profile: PlayerProfile;
  initialTab?: 'leaderboard' | 'friends' | 'tournaments';
  navTick?: number;
  onBack?: () => void;
  onEnterOnlineGame: (room: OnlineRoomSnapshot, color: PieceColor) => void;
}

export function SocialView({ settings, profile, initialTab, navTick, onBack, onEnterOnlineGame }: SocialViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const [connected, setConnected] = useState(onlineClient.connected);
  const [selectedTc, setSelectedTc] = useState('rapid-10-0');
  const [searching, setSearching] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [createdRoom, setCreatedRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [leaderboard, setLeaderboard] = useState<OnlinePlayerSummary[]>([]);
  const [friends, setFriends] = useState<OnlinePlayerSummary[]>([]);
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OnlinePlayerSummary[]>([]);
  const [socialTab, setSocialTab] = useState<'leaderboard' | 'friends' | 'tournaments'>(initialTab ?? 'leaderboard');

  useEffect(() => {
    if (initialTab) setSocialTab(initialTab);
  }, [initialTab, navTick]);

  // Sync profile + connect WebSocket + load REST social data
  useEffect(() => {
    fetch('/api/profile/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: profile.id,
        name: profile.name,
        elo: profile.elo,
        wins: profile.wins,
        losses: profile.losses,
        draws: profile.draws,
      }),
    })
      .then(() => fetch('/api/leaderboard'))
      .then((r) => r.json())
      .then((d) => setLeaderboard(d.players ?? []))
      .catch(() => {});

    fetch(`/api/friends/${encodeURIComponent(profile.id)}`)
      .then((r) => r.json())
      .then((d) => setFriends(d.friends ?? []))
      .catch(() => {});

    fetch('/api/tournaments')
      .then((r) => r.json())
      .then((d) => setTournaments(d.tournaments ?? []))
      .catch(() => {});

    onlineClient.connect({ playerId: profile.id, name: profile.name, elo: profile.elo });
    const unsub = onlineClient.subscribe((msg) => {
      if (msg.type === 'connection') {
        setConnected(Boolean(msg.connected));
      } else if (msg.type === 'searching') {
        setSearching(true);
        setRoomError(null);
      } else if (msg.type === 'search_cancelled') {
        setSearching(false);
      } else if (msg.type === 'room_created') {
        setCreatedRoom(msg.room as OnlineRoomSnapshot);
        setRoomError(null);
      } else if (msg.type === 'match_found' || msg.type === 'room_joined') {
        setSearching(false);
        setCreatedRoom(null);
        onEnterOnlineGame(msg.room as OnlineRoomSnapshot, msg.color as PieceColor);
      } else if (msg.type === 'error') {
        setRoomError(String(msg.message || 'Error'));
      }
    });
    return unsub;
  }, [profile.id, profile.name, profile.elo, profile.wins, profile.losses, profile.draws, onEnterOnlineGame]);

  // Search players
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/players/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setSearchResults(d.players ?? []))
        .catch(() => {});
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const handleAddFriend = async (friendId: string) => {
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: profile.id, friendId }),
      });
      const data = await res.json();
      if (data.friends) setFriends(data.friends);
    } catch {
      // ignore
    }
  };

  const handleJoinTournament = async (id: string) => {
    try {
      const res = await fetch(`/api/tournaments/${id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: profile.id }),
      });
      const data = await res.json();
      if (data.tournament) {
        setTournaments((prev) => prev.map((x) => (x.id === id ? data.tournament : x)));
      }
    } catch {
      // ignore
    }
  };

  const friendIds = new Set(friends.map((f) => f.id));

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-6 animate-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="h-9 px-2.5 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--surface-elevated)]"
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              <span>{t.back}</span>
            </button>
          )}
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.socialTitle}</h1>
        </div>
        <span className={`text-xs font-medium ${connected ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'}`}>
          {connected ? t.connected : t.offlineNotice}
        </span>
      </div>

      {/* Live Matchmaking & Private Room Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <Swords className="w-4 h-4 text-[var(--accent-emerald)]" />
            {t.quickMatch}
          </div>
          <select
            aria-label={t.timeControl}
            value={selectedTc}
            onChange={(e) => setSelectedTc(e.target.value)}
            className="h-10 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-sm"
          >
            {TIME_CONTROLS.filter((x) => x.category !== 'unlimited').map((tc) => (
              <option key={tc.id} value={tc.id}>
                {isAr ? tc.labelAr : tc.label}
              </option>
            ))}
          </select>
          {searching ? (
            <button
              type="button"
              onClick={() => onlineClient.send({ type: 'cancel_match' })}
              className="h-11 rounded-md bg-red-600/15 text-red-400 font-semibold text-sm cursor-pointer"
            >
              {t.searching} · {t.cancelSearch}
            </button>
          ) : (
            <button
              type="button"
              disabled={!connected}
              onClick={() => onlineClient.send({ type: 'find_match', timeControlId: selectedTc })}
              className="h-11 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] disabled:opacity-45 text-white font-bold text-sm cursor-pointer"
            >
              {t.findMatch}
            </button>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <Users className="w-4 h-4 text-[var(--accent-emerald)]" />
            {t.privateRoom}
          </div>
          {createdRoom ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-[var(--text-secondary)]">{t.waitingOpponent}</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-11 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center font-mono-num text-xl font-bold tracking-widest">
                  {createdRoom.id}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(createdRoom.id).catch(() => {});
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="h-11 px-4 rounded-md bg-[var(--accent-emerald)] text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedCode ? t.copied : 'Copy'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder={t.roomCodePlaceholder}
                  maxLength={6}
                  className="flex-1 h-10 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!connected || roomCodeInput.trim().length < 4}
                  onClick={() => onlineClient.send({ type: 'join_room', roomId: roomCodeInput.trim() })}
                  className="px-4 h-10 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/50 border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {t.joinRoom}
                </button>
              </div>
              <button
                type="button"
                disabled={!connected}
                onClick={() => onlineClient.send({ type: 'create_room', timeControlId: selectedTc })}
                className="h-11 rounded-md bg-[var(--text-primary)] text-[var(--surface-canvas)] font-bold text-sm cursor-pointer disabled:opacity-45"
              >
                {t.createRoom}
              </button>
            </>
          )}
          {roomError && <p className="text-xs text-red-400">{roomError}</p>}
        </div>
      </div>

      {/* Player Search */}
      <div className="flex flex-col gap-2">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlayers}
            className="w-full h-10 ps-9 pe-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent-emerald)]"
          />
        </div>
        {searchResults.length > 0 && (
          <div className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl divide-y divide-[var(--border-subtle)] max-w-md">
            {searchResults.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <div>
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-xs text-[var(--text-secondary)] ms-2 tabular-nums">{p.elo} ELO</span>
                </div>
                {p.id !== profile.id && (
                  <button
                    type="button"
                    disabled={friendIds.has(p.id)}
                    onClick={() => handleAddFriend(p.id)}
                    className="px-2.5 py-1.5 rounded bg-[var(--surface-elevated)] text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {friendIds.has(p.id) ? t.joined : t.addFriend}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Community Tabs: Leaderboard / Friends / Tournaments */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-elevated)] w-fit">
          {(['leaderboard', 'friends', 'tournaments'] as const).map((tabId) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setSocialTab(tabId)}
              className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                socialTab === tabId ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t[tabId]}
            </button>
          ))}
        </div>

        {socialTab === 'leaderboard' && (
          <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <th className="py-3 px-4 text-start">#</th>
                  <th className="py-3 px-4 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
                  <th className="py-3 px-4 text-end">ELO</th>
                  <th className="py-3 px-4 text-end">{isAr ? 'ف / خ / ت' : 'W / L / D'}</th>
                  <th className="py-3 px-4 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {leaderboard.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[var(--surface-elevated)]/40">
                    <td className="py-3 px-4 font-mono-num text-[var(--text-secondary)]">{idx + 1}</td>
                    <td className="py-3 px-4 font-semibold">
                      {p.name}
                      {p.id === profile.id && (
                        <span className="text-xs text-[var(--accent-emerald)] ms-2">
                          {isAr ? '(أنت)' : '(You)'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-end font-mono-num font-bold">{p.elo}</td>
                    <td className="py-3 px-4 text-end font-mono-num text-xs text-[var(--text-secondary)]">
                      {p.wins} / {p.losses} / {p.draws}
                    </td>
                    <td className="py-3 px-4 text-end">
                      {p.id !== profile.id && (
                        <button
                          type="button"
                          disabled={friendIds.has(p.id)}
                          onClick={() => handleAddFriend(p.id)}
                          className="px-2.5 py-1 rounded bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/50 text-xs font-medium cursor-pointer disabled:opacity-45"
                        >
                          {friendIds.has(p.id) ? t.joined : t.addFriend}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {socialTab === 'friends' && (
          <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {friends.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
                {isAr ? 'استخدم البحث بالأعلى لإضافة أصدقاء.' : 'Use the search bar above or leaderboard to add friends.'}
              </div>
            ) : (
              friends.map((f) => (
                <div key={f.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <div className="font-semibold">{f.name}</div>
                    <div className="text-xs text-[var(--text-secondary)] font-mono-num">{f.elo} ELO</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onlineClient.send({ type: 'create_room', timeControlId: selectedTc });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.challenge}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {socialTab === 'tournaments' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tournaments.map((trn) => {
              const isJoined = trn.joinedPlayerIds.includes(profile.id);
              return (
                <div
                  key={trn.id}
                  className="p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-xs text-[var(--accent-emerald)] font-medium">
                      <Trophy className="w-3.5 h-3.5" />
                      {trn.status === 'live' ? (isAr ? 'مباشر' : 'Live') : isAr ? 'قادمة' : 'Upcoming'}
                    </div>
                    <h3 className="text-base font-bold">{isAr ? trn.nameAr : trn.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {isAr ? trn.startsInLabelAr : trn.startsInLabel}
                    </p>
                    <p className="text-xs font-mono-num text-[var(--text-secondary)]">
                      {trn.playersCount} / {trn.maxPlayers} players · {trn.timeControlId}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isJoined}
                    onClick={() => handleJoinTournament(trn.id)}
                    className={`h-10 rounded-md text-xs font-semibold cursor-pointer ${
                      isJoined
                        ? 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                        : 'bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white'
                    }`}
                  >
                    {isJoined ? t.joined : t.joinTournament}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
