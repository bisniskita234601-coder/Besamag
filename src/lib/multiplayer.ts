import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { MultiplayerPlayerState, RoomChatMessage } from '../../shared/types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export type MultiplayerEvent =
  | { type: 'connected' }
  | { type: 'disconnected' }
  | {
      type: 'room:state';
      roomId: string;
      selfId: string;
      players: MultiplayerPlayerState[];
      chat: RoomChatMessage[];
    }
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

function sanitizeRoomId(roomId: string): string {
  const cleaned = roomId.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 40);
  return cleaned || 'lobby-umum';
}

function randomMsgId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `msg_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

export class MultiplayerClient {
  private listeners = new Set<Listener>();
  private currentRoom = 'lobby-umum';
  private chatUnsub: Unsubscribe | null = null;
  private knownChatIds = new Set<string>();
  private activeProfile: { displayName: string; kelas: string } | null = null;

  setProfile(profile: { displayName: string; kelas: string } | null) {
    this.activeProfile = profile;
  }

  connect(roomId: string) {
    this.switchRoom(roomId);
  }

  switchRoom(roomId: string) {
    const safeRoom = sanitizeRoomId(roomId);
    this.currentRoom = safeRoom;
    this.stopChatSubscription();

    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      // Offline/local static mode: emit empty room state cleanly without failing WebSocket errors
      this.emit({
        type: 'room:state',
        roomId: safeRoom,
        selfId: 'local',
        players: [],
        chat: [],
      });
      return;
    }

    this.emit({ type: 'connected' });
    this.knownChatIds.clear();

    const path = `rooms/${safeRoom}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    let isInitial = true;

    this.chatUnsub = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              roomId: safeRoom,
              senderId: String(data.uid || ''),
              displayName: String(data.displayName || 'Siswa'),
              kelas: String(data.kelas || ''),
              text: String(data.text || ''),
              timestamp: String(data.timestamp || new Date().toISOString()),
            } satisfies RoomChatMessage;
          })
          .reverse();

        if (isInitial) {
          isInitial = false;
          for (const m of docs) this.knownChatIds.add(m.id);
          this.emit({
            type: 'room:state',
            roomId: safeRoom,
            selfId: fbUser.uid,
            players: [],
            chat: docs,
          });
        } else {
          for (const m of docs) {
            if (!this.knownChatIds.has(m.id)) {
              this.knownChatIds.add(m.id);
              this.emit({ type: 'chat:message', message: m });
            }
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  }

  sendMove(_payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    moving: boolean;
    jumping: boolean;
  }) {
    // High-frequency 3D position sync is skipped in free Firestore mode to protect daily free-tier write quotas.
  }

  sendEmote(_emote: 'wave' | 'cheer' | 'idea') {
    // Handled locally in GameStage animation
  }

  sendStatus(_status: MultiplayerPlayerState['status']) {
    // Handled locally
  }

  sendChat(text: string) {
    const clean = text.trim().slice(0, 160);
    if (!clean) return;
    const nowIso = new Date().toISOString();
    const fbUser = auth.currentUser;
    const displayName = (this.activeProfile?.displayName || fbUser?.displayName || 'Siswa').slice(0, 40);
    const kelas = (this.activeProfile?.kelas || 'MTsN 1').slice(0, 30);

    if (!fbUser || !fbUser.emailVerified) {
      this.emit({
        type: 'chat:message',
        message: {
          id: randomMsgId(),
          roomId: this.currentRoom,
          senderId: 'local',
          displayName,
          kelas,
          text: clean,
          timestamp: nowIso,
        },
      });
      return;
    }

    const msgId = randomMsgId();
    const path = `rooms/${this.currentRoom}/messages/${msgId}`;
    setDoc(doc(db, 'rooms', this.currentRoom, 'messages', msgId), {
      uid: fbUser.uid,
      roomId: this.currentRoom,
      displayName,
      kelas,
      text: clean,
      timestamp: nowIso,
      createdAt: serverTimestamp(),
    }).catch((error) => {
      handleFirestoreError(error, OperationType.CREATE, path);
    });
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  disconnect() {
    this.stopChatSubscription();
    this.emit({ type: 'disconnected' });
  }

  private stopChatSubscription() {
    if (this.chatUnsub) {
      this.chatUnsub();
      this.chatUnsub = null;
    }
  }

  private emit(event: MultiplayerEvent) {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}

export const mpClient = new MultiplayerClient();
