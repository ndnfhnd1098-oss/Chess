import { PieceColor } from './types';

export interface OnlineRoomSnapshot {
  id: string;
  isPrivate: boolean;
  timeControlId: string;
  fen: string;
  pgn: string;
  turn: PieceColor;
  movesSan: string[];
  movesUci: string[];
  white: { id: string; name: string; elo: number } | null;
  black: { id: string; name: string; elo: number } | null;
  whiteMs: number;
  blackMs: number;
  status: 'waiting' | 'playing' | 'finished';
  result?: '1-0' | '0-1' | '1/2-1/2';
  termination?: string;
  drawOfferBy?: PieceColor | null;
  serverNow: number;
}

type Listener = (msg: Record<string, unknown>) => void;

class OnlineMultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  public connected = false;
  private pendingAuth: { playerId: string; name: string; elo: number } | null = null;
  private reconnectTimer: number | null = null;

  public connect(auth: { playerId: string; name: string; elo: number }) {
    this.pendingAuth = auth;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'auth', ...auth });
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.emit({ type: 'connection', connected: true });
        if (this.pendingAuth) {
          this.send({ type: 'auth', ...this.pendingAuth });
        }
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data)) as Record<string, unknown>;
          this.emit(data);
        } catch {
          // ignore malformed
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.emit({ type: 'connection', connected: false });
        this.ws = null;
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          if (this.pendingAuth) this.connect(this.pendingAuth);
        }, 3000);
      };

      ws.onerror = () => {
        // close event will handle reconnect
      };
    } catch {
      this.connected = false;
    }
  }

  public send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(msg: Record<string, unknown>) {
    this.listeners.forEach((fn) => fn(msg));
  }
}

export const onlineClient = new OnlineMultiplayerClient();
