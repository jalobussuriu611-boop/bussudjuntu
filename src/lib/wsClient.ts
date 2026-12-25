import { getAuthToken } from './firebase';

export interface WSMessage {
  type: string;
  roomId?: string;
  targetUid?: string;
  id?: string;
  payload?: Record<string, unknown>;
  timestamp?: number;
}

type Listener = (msg: WSMessage) => void;

class BussuWSClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private joinedRooms = new Set<string>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;
  private connected = false;
  private onlineUids = new Set<string>();

  isConnected(): boolean {
    return this.connected;
  }

  getOnlineUids(): string[] {
    return Array.from(this.onlineUids);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(msg: WSMessage) {
    for (const listener of this.listeners) {
      listener(msg);
    }
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.connect();
  }

  stop() {
    this.active = false;
    this.connected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private async connect() {
    if (!this.active) return;
    let token: string;
    try {
      token = await getAuthToken();
    } catch {
      this.scheduleReconnect();
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token }));
    };

    ws.onmessage = (event) => {
      let msg: WSMessage;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.type === 'auth:ok') {
        this.connected = true;
        const list = (msg.payload?.onlineUids as string[]) || [];
        this.onlineUids = new Set(list);
        for (const roomId of this.joinedRooms) {
          this.send({ type: 'room:join', roomId });
        }
      } else if (msg.type === 'presence:update') {
        const list = (msg.payload?.onlineUids as string[]) || [];
        this.onlineUids = new Set(list);
      }
      this.emit(msg);
    };

    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      this.emit({ type: 'ws:disconnected' });
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private scheduleReconnect() {
    if (!this.active || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  send(data: WSMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  joinRoom(roomId: string) {
    this.joinedRooms.add(roomId);
    this.send({ type: 'room:join', roomId });
  }

  leaveRoom(roomId: string) {
    this.joinedRooms.delete(roomId);
    this.send({ type: 'room:leave', roomId });
  }
}

export const wsClient = new BussuWSClient();
