import type { Server } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyIdTokenString } from './auth.ts';

interface ClientMeta {
  ws: WebSocket;
  uid: string;
  rooms: Set<string>;
}

export interface WSEventPayload {
  type: string;
  roomId?: string;
  targetUid?: string;
  payload?: Record<string, unknown>;
  id?: string;
  timestamp?: number;
}

export function attachWebSocketHub(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Map<WebSocket, ClientMeta>();
  const userSockets = new Map<string, Set<WebSocket>>();

  function getOnlineUids(): string[] {
    return Array.from(userSockets.keys());
  }

  function sendJson(ws: WebSocket, data: WSEventPayload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  function broadcastAll(data: WSEventPayload) {
    for (const ws of clients.keys()) {
      sendJson(ws, data);
    }
  }

  function broadcastToRoom(roomId: string, data: WSEventPayload, exclude?: WebSocket) {
    for (const [ws, meta] of clients.entries()) {
      if (ws === exclude) continue;
      if (meta.rooms.has(roomId)) {
        sendJson(ws, data);
      }
    }
  }

  function broadcastToUser(uid: string, data: WSEventPayload) {
    const sockets = userSockets.get(uid);
    if (!sockets) return;
    for (const ws of sockets) {
      sendJson(ws, data);
    }
  }

  function registerPresence(meta: ClientMeta) {
    let set = userSockets.get(meta.uid);
    if (!set) {
      set = new Set();
      userSockets.set(meta.uid, set);
    }
    set.add(meta.ws);
    broadcastAll({
      type: 'presence:update',
      payload: { onlineUids: getOnlineUids() },
      timestamp: Date.now(),
    });
  }

  function unregisterClient(ws: WebSocket) {
    const meta = clients.get(ws);
    if (!meta) return;
    clients.delete(ws);
    const set = userSockets.get(meta.uid);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        userSockets.delete(meta.uid);
      }
    }
    broadcastAll({
      type: 'presence:update',
      payload: { onlineUids: getOnlineUids() },
      timestamp: Date.now(),
    });
  }

  wss.on('connection', (ws) => {
    const authTimer = setTimeout(() => {
      if (!clients.has(ws)) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 10000);

    ws.on('message', async (raw) => {
      let msg: { type?: string; token?: string; roomId?: string; targetUid?: string; payload?: Record<string, unknown>; id?: string };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        const decoded = await verifyIdTokenString(typeof msg.token === 'string' ? msg.token : '');
        if (!decoded) {
          sendJson(ws, { type: 'auth:error', payload: { message: 'Invalid token' } });
          ws.close(4003, 'Invalid auth token');
          return;
        }
        clearTimeout(authTimer);
        const meta: ClientMeta = { ws, uid: decoded.uid, rooms: new Set() };
        clients.set(ws, meta);
        sendJson(ws, {
          type: 'auth:ok',
          payload: { uid: decoded.uid, onlineUids: getOnlineUids() },
          timestamp: Date.now(),
        });
        registerPresence(meta);
        return;
      }

      const meta = clients.get(ws);
      if (!meta) {
        sendJson(ws, { type: 'error', payload: { message: 'Authenticate first' } });
        return;
      }

      switch (msg.type) {
        case 'room:join': {
          if (typeof msg.roomId === 'string' && msg.roomId.length <= 160) {
            meta.rooms.add(msg.roomId);
          }
          break;
        }
        case 'room:leave': {
          if (typeof msg.roomId === 'string') {
            meta.rooms.delete(msg.roomId);
          }
          break;
        }
        case 'message:created': {
          if (typeof msg.roomId === 'string') {
            broadcastToRoom(msg.roomId, {
              type: 'message:created',
              roomId: msg.roomId,
              id: msg.id,
              payload: { ...(msg.payload || {}), senderUid: meta.uid },
              timestamp: Date.now(),
            }, ws);
          }
          break;
        }
        case 'message:read': {
          if (typeof msg.roomId === 'string') {
            broadcastToRoom(msg.roomId, {
              type: 'message:read',
              roomId: msg.roomId,
              payload: { ...(msg.payload || {}), readerUid: meta.uid },
              timestamp: Date.now(),
            }, ws);
          }
          break;
        }
        case 'typing': {
          if (typeof msg.roomId === 'string') {
            broadcastToRoom(msg.roomId, {
              type: 'typing',
              roomId: msg.roomId,
              payload: { uid: meta.uid, active: Boolean(msg.payload?.active) },
              timestamp: Date.now(),
            }, ws);
          }
          break;
        }
        case 'notification:new': {
          if (typeof msg.targetUid === 'string') {
            broadcastToUser(msg.targetUid, {
              type: 'notification:new',
              id: msg.id,
              payload: { ...(msg.payload || {}), actorUid: meta.uid },
              timestamp: Date.now(),
            });
          }
          break;
        }
        case 'live:chat': {
          if (typeof msg.roomId === 'string') {
            broadcastToRoom(msg.roomId, {
              type: 'live:chat',
              roomId: msg.roomId,
              id: msg.id,
              payload: { ...(msg.payload || {}), senderUid: meta.uid },
              timestamp: Date.now(),
            });
          }
          break;
        }
        case 'feed:new': {
          broadcastAll({
            type: 'feed:new',
            id: msg.id,
            payload: { ...(msg.payload || {}), authorUid: meta.uid },
            timestamp: Date.now(),
          });
          break;
        }
        case 'ping': {
          sendJson(ws, { type: 'pong', timestamp: Date.now() });
          break;
        }
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimer);
      unregisterClient(ws);
    });

    ws.on('error', () => {
      clearTimeout(authTimer);
      unregisterClient(ws);
    });
  });

  return wss;
}
