import { Radio, Send, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createLiveRoom, endLiveRoom } from '../lib/socialApi';
import { wsClient } from '../lib/wsClient';
import type { LiveRoomItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';

interface Props {
  me: UserProfile;
  rooms: LiveRoomItem[];
  onToast: (msg: string) => void;
  onMutated: () => void;
}

interface ChatMsg {
  id: string;
  senderName: string;
  text: string;
}

export const LiveView: React.FC<Props> = ({ me, rooms, onToast, onMutated }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Cultura');
  const [activeRoom, setActiveRoom] = useState<LiveRoomItem | null>(null);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');

  const liveRooms = rooms.filter((r) => r.status === 'live');
  const pastRooms = rooms.filter((r) => r.status === 'ended');

  useEffect(() => {
    if (!activeRoom) return;
    const roomKey = `live:${activeRoom.id}`;
    wsClient.joinRoom(roomKey);
    const unsub = wsClient.subscribe((evt) => {
      if (evt.type === 'live:chat' && evt.roomId === roomKey) {
        const id = evt.id || `${Date.now()}-${Math.random()}`;
        setChatMsgs((prev) => {
          if (prev.some((m) => m.id === id)) return prev;
          return [
            ...prev.slice(-60),
            {
              id,
              senderName: String(evt.payload?.senderName || 'Utilizador'),
              text: String(evt.payload?.text || ''),
            },
          ];
        });
      }
    });
    return () => {
      unsub();
      wsClient.leaveRoom(roomKey);
      setChatMsgs([]);
    };
  }, [activeRoom?.id]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const id = await createLiveRoom(me, title, category);
      setTitle('');
      setShowCreate(false);
      onMutated();
      setActiveRoom({
        id,
        hostUid: me.uid,
        hostName: me.displayName,
        hostHandle: me.handle,
        hostAvatar: me.avatarUrl,
        title: title.trim(),
        category,
        status: 'live',
        viewersCount: 1,
      });
      onToast('Transmissão em direto iniciada.');
    } catch {
      onToast('Erro ao iniciar sala em direto.');
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatInput.trim()) return;
    const id = `${me.uid}-${Date.now()}`;
    const txt = chatInput.trim();
    wsClient.send({
      type: 'live:chat',
      roomId: `live:${activeRoom.id}`,
      id,
      payload: { senderName: me.displayName, text: txt },
    });
    setChatMsgs((prev) => [...prev.slice(-60), { id, senderName: me.displayName, text: txt }]);
    setChatInput('');
  };

  const handleEnd = async () => {
    if (!activeRoom) return;
    try {
      await endLiveRoom(activeRoom.id);
      setActiveRoom(null);
      onMutated();
      onToast('Transmissão encerrada.');
    } catch {
      onToast('Sem permissão para encerrar.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
            Transmissões em Direto
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Salas em direto com chat em tempo real via WebSockets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c]"
        >
          <Radio className="w-4 h-4" />
          <span>Iniciar direto</span>
        </button>
      </div>

      {activeRoom && (
        <div className="rounded-2xl overflow-hidden bg-zinc-950 border border-white/10 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 relative min-h-[280px] flex flex-col justify-between p-6">
            <img
              src="/src/assets/images/hero_landing_bissau_1798123744540.jpg"
              alt={activeRoom.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/60" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                <span className="w-2 h-2 rounded-full bg-[#dc2626] animate-pulse" />
                EM DIRETO · {activeRoom.category}
              </span>
              <button
                type="button"
                onClick={activeRoom.hostUid === me.uid ? handleEnd : () => setActiveRoom(null)}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium"
              >
                {activeRoom.hostUid === me.uid ? 'Encerrar' : 'Sair'}
              </button>
            </div>
            <div className="relative z-10">
              <h2 className="font-display text-2xl font-bold text-white">{activeRoom.title}</h2>
              <div className="mt-2 flex items-center gap-2 text-zinc-200 text-xs">
                <Avatar src={activeRoom.hostAvatar} name={activeRoom.hostName} size="xs" />
                <span>{activeRoom.hostName}</span>
                <span className="font-mono text-zinc-400">@{activeRoom.hostHandle}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#121215] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col h-[320px]">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-zinc-300">
              Chat da sala
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
              {chatMsgs.length === 0 ? (
                <p className="text-zinc-500">Envie a primeira mensagem nesta transmissão.</p>
              ) : (
                chatMsgs.map((m) => (
                  <p key={m.id} className="text-zinc-200 break-words">
                    <strong className="text-[#f87171]">{m.senderName}: </strong>
                    {m.text}
                  </p>
                ))
              )}
            </div>
            <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Comentar em direto..."
                className="flex-1 rounded-lg bg-[#18181c] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#dc2626]"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[#dc2626] text-white hover:bg-[#b91c1c]"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {liveRooms.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-white/8 bg-white dark:bg-[#121215] p-8 text-center">
          <Radio className="w-7 h-7 text-[#dc2626] mx-auto" />
          <p className="mt-3 font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Nenhuma transmissão ativa neste momento
          </p>
          <p className="mt-1 text-xs text-zinc-500 max-w-sm mx-auto">
            Abra uma sala em direto para conversar com seguidores em tempo real via WebSockets.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {liveRooms.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setActiveRoom(r)}
              className="p-4 rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 text-left hover:border-[#dc2626] transition-colors"
            >
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#dc2626]">
                <span className="w-2 h-2 rounded-full bg-[#dc2626] animate-pulse" />
                DIRETO · {r.category}
              </p>
              <p className="mt-1 font-display font-bold text-zinc-950 dark:text-zinc-50 truncate">
                {r.title}
              </p>
              <p className="mt-1 text-xs text-zinc-500 font-mono">{r.hostName} (@{r.hostHandle})</p>
            </button>
          ))}
        </div>
      )}

      {pastRooms.length > 0 && (
        <div className="pt-4 border-t border-zinc-200 dark:border-white/8 space-y-2">
          <h2 className="text-xs font-semibold text-zinc-500">Transmissões anteriores</h2>
          <div className="divide-y divide-zinc-200 dark:divide-white/8">
            {pastRooms.slice(0, 6).map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                <span className="text-zinc-800 dark:text-zinc-200 font-medium">{r.title}</span>
                <span className="text-zinc-400 font-mono">{r.hostName} · encerrado</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
          <form
            onSubmit={handleStart}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                Iniciar transmissão em direto
              </h2>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1.5 text-zinc-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título da transmissão..."
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value="Cultura">Cultura</option>
              <option value="Música">Música</option>
              <option value="Tecnologia">Tecnologia</option>
              <option value="Atualidade">Atualidade</option>
              <option value="Educação">Educação</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs text-zinc-500">
                Cancelar
              </button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold">
                Entrar em direto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
