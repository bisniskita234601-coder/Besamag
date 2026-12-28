import { MultiplayerPlayerState, RoomChatMessage } from '../../shared/types';
import { getSessionToken } from './api';

export type MultiplayerEvent =
  | { type: 'connected' }
  | { type: 'disconnected' }
  | { type: 'room:state'; roomId: string; selfId: string; players: MultiplayerPlayerState[]; chat: RoomChatMessage[] }
  | { type: 'player:joined'; player: MultiplayerPlayerState }
  | { type: 'player:updated'; player: MultiplayerPlayerState }
  | { type: 'player:left'; playerId: string; roomId: string }
  | {
      type: 'player:moved';
      playerId: string;
      x: number;
      y: number;
      z: number;
      rotY: number;
      moving: boolean;
      jumping: boolean;
    }
  | { type: 'player:emoted'; playerId: string; emote: 'wave' | 'cheer' | 'idea'; emoteAt: number }
  | { type: 'player:status_changed'; playerId: string; status: MultiplayerPlayerState['status'] }
  | { type: 'chat:message'; message: RoomChatMessage }
  | { type: 'leaderboard:updated' }
  | { type: 'error'; error: string };

type Listener = (event: MultiplayerEvent) => void;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private currentRoom = 'lobby-umum';
  private shouldReconnect = true;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;

  connect(roomId: string) {
    this.currentRoom = roomId;
    this.shouldReconnect = true;
    const token = getSessionToken();
    if (!token) return;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'join', token, roomId });
      }
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempts = 0;
      this.emit({ type: 'connected' });
      const activeToken = getSessionToken();
      if (activeToken) {
        this.send({ type: 'join', token: activeToken, roomId: this.currentRoom });
      }
    };

    socket.onmessage = (evt) => {
      try {
        const data = JSON.parse(String(evt.data)) as MultiplayerEvent;
        this.emit(data);
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      this.ws = null;
      this.emit({ type: 'disconnected' });
      if (this.shouldReconnect && getSessionToken()) {
        const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = window.setTimeout(() => {
          this.connect(this.currentRoom);
        }, delay);
      }
    };

    socket.onerror = () => {
      // Handled gracefully by onclose reconnect
    };
  }

  switchRoom(roomId: string) {
    this.currentRoom = roomId;
    const token = getSessionToken();
    if (this.ws && this.ws.readyState === WebSocket.OPEN && token) {
      this.send({ type: 'join', token, roomId });
    } else {
      this.connect(roomId);
    }
  }

  sendMove(payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    moving: boolean;
    jumping: boolean;
  }) {
    this.send({ type: 'player:move', ...payload });
  }

  sendEmote(emote: 'wave' | 'cheer' | 'idea') {
    this.send({ type: 'player:emote', emote });
  }

  sendStatus(status: MultiplayerPlayerState['status']) {
    this.send({ type: 'player:status', status });
  }

  sendChat(text: string) {
    this.send({ type: 'chat:send', text });
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private send(obj: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  private emit(event: MultiplayerEvent) {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}

export const mpClient = new MultiplayerClient();
