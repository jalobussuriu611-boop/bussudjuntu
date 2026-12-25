import {
  Check,
  CheckCheck,
  Image,
  Image as ImageIcon,
  Mic,
  Plus,
  Send,
  Smile,
  Square,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db, handleFirestoreError, isValidSafeUrl, OperationType, uploadMediaFile } from '../lib/firebase';
import { formatRelativeTime, getT } from '../lib/i18n';
import {
  createGroupConversation,
  markMessageRead,
  sendMessage,
  startOrGetDirectConversation,
} from '../lib/socialApi';
import { wsClient } from '../lib/wsClient';
import type { ConversationItem, Language, MessageItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';

interface Props {
  me: UserProfile;
  users: UserProfile[];
  conversations: ConversationItem[];
  onlineUids: string[];
  initialConvId?: string | null;
  language: Language;
  dataSaver?: boolean;
  onToast: (msg: string) => void;
}

export const MessagesView: React.FC<Props> = ({
  me,
  users,
  conversations,
  onlineUids,
  initialConvId,
  language,
  dataSaver = false,
  onToast,
}) => {
  const t = getT(language);
  const [activeId, setActiveId] = useState<string | null>(initialConvId || conversations[0]?.id || null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [typingUid, setTypingUid] = useState<string | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // New chat modal
  const [showNew, setShowNew] = useState(false);
  const [newKind, setNewKind] = useState<'direct' | 'group'>('direct');
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialConvId) setActiveId(initialConvId);
  }, [initialConvId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const activeConv = conversations.find((c) => c.id === activeId) || null;
  const otherUsers = users.filter((u) => u.uid !== me.uid);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    const roomKey = `conv:${activeId}`;
    wsClient.joinRoom(roomKey);

    const q = query(
      collection(db, 'conversations', activeId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MessageItem, 'id'>),
        }));
        setMessages(list);
        for (const m of list) {
          if (m.senderUid !== me.uid && !m.readBy?.includes(me.uid)) {
            void markMessageRead(activeId, m.id, me.uid);
          }
        }
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${activeId}/messages`),
    );

    const wsUnsub = wsClient.subscribe((evt) => {
      if (evt.type === 'typing' && evt.roomId === roomKey && evt.payload?.uid !== me.uid) {
        setTypingUid(evt.payload?.active ? String(evt.payload.uid) : null);
      }
    });

    return () => {
      unsub();
      wsUnsub();
      wsClient.leaveRoom(roomKey);
    };
  }, [activeId, me.uid]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!text.trim() && !file)) return;
    setSending(true);
    try {
      let mediaUrl = '';
      let mediaType: 'none' | 'image' | 'video' | 'audio' = 'none';
      if (file) {
        const up = await uploadMediaFile(file, dataSaver);
        mediaUrl = up.url;
        mediaType = up.mediaType;
      }
      await sendMessage(activeConv, me, text, mediaUrl, mediaType);
      setText('');
      setFile(null);
      wsClient.send({ type: 'typing', roomId: `conv:${activeConv.id}`, payload: { active: false } });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecording = async () => {
    if (!activeConv) return;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onToast('Gravação de áudio não suportada neste navegador.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blobType = recorder.mimeType || 'audio/webm';
        const baseMime = blobType.split(';')[0];
        const ext = baseMime === 'audio/mp4' ? 'm4a' : baseMime === 'audio/ogg' ? 'ogg' : 'webm';
        const blob = new Blob(chunksRef.current, { type: baseMime });
        setRecordSeconds(0);
        if (blob.size < 256 || !activeConv) return;

        setSending(true);
        try {
          const audioFile = new File([blob], `voz_${Date.now()}.${ext}`, { type: baseMime });
          const up = await uploadMediaFile(audioFile, dataSaver);
          await sendMessage(activeConv, me, '', up.url, 'audio');
          onToast('Nota de voz enviada.');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Erro ao enviar áudio.');
        } finally {
          setSending(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 119) {
            recorder.stop();
            setRecording(false);
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      onToast('Permissão de microfone negada.');
    }
  };

  const stopVoiceRecording = () => {
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (newKind === 'direct') {
        const target = otherUsers.find((u) => u.uid === selectedUids[0]);
        if (!target) return;
        const id = await startOrGetDirectConversation(me, target);
        setActiveId(id);
      } else {
        if (!groupTitle.trim() || selectedUids.length === 0) return;
        const members = otherUsers.filter((u) => selectedUids.includes(u.uid));
        const id = await createGroupConversation(me, groupTitle, members);
        setActiveId(id);
      }
      setShowNew(false);
      setGroupTitle('');
      setSelectedUids([]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao criar conversa.');
    }
  };

  const getConvLabel = (conv: ConversationItem) => {
    if (conv.kind === 'group') return conv.title || 'Grupo';
    const otherUid = conv.memberUids.find((u) => u !== me.uid);
    if (otherUid && conv.memberNames?.[otherUid]) return conv.memberNames[otherUid];
    const user = users.find((u) => u.uid === otherUid);
    return user?.displayName || conv.title;
  };

  const getOtherUid = (conv: ConversationItem) => conv.memberUids.find((u) => u !== me.uid);

  const fmtTimer = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[68vh]">
      {/* Thread list */}
      <div className={`md:col-span-4 border-r border-zinc-200 dark:border-white/8 flex flex-col ${activeConv ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-zinc-200 dark:border-white/8 flex items-center justify-between">
          <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
            {t.nav.messages}
          </h1>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            aria-label="Nova conversa"
            className="p-2 rounded-lg bg-[#dc2626] text-white hover:bg-[#b91c1c]"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Ainda sem conversas iniciadas.
              </p>
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
              >
                Iniciar conversa
              </button>
            </div>
          ) : (
            conversations.map((conv) => {
              const other = getOtherUid(conv);
              const isOnline = conv.kind === 'direct' && Boolean(other && onlineUids.includes(other));
              const active = conv.id === activeId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full px-4 py-3.5 flex items-center gap-3 text-left border-b border-zinc-100 dark:border-white/5 transition-colors ${
                    active ? 'bg-zinc-100 dark:bg-white/6' : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  {conv.kind === 'group' ? (
                    <div className="w-10 h-10 rounded-full bg-zinc-900 dark:bg-zinc-800 text-white flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                  ) : (
                    <Avatar name={getConvLabel(conv)} size="md" online={isOnline} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {getConvLabel(conv)}
                      </p>
                      <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                        {formatRelativeTime(conv.updatedAt?.toMillis(), language)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {conv.lastMessageText === '[audio]'
                        ? `🎤 ${t.common.voiceNote}`
                        : conv.lastMessageText || 'Sem mensagens ainda'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat pane */}
      <div className={`md:col-span-8 flex flex-col ${activeConv ? 'flex' : 'hidden md:flex'}`}>
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Selecione uma conversa
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Mensagens privadas, grupos e notas de voz leves (32 kbps Opus).
            </p>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-zinc-200 dark:border-white/8 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="md:hidden text-xs font-medium text-[#dc2626]"
                >
                  {t.common.back}
                </button>
                <Avatar
                  name={getConvLabel(activeConv)}
                  size="sm"
                  online={
                    activeConv.kind === 'direct' &&
                    Boolean(getOtherUid(activeConv) && onlineUids.includes(getOtherUid(activeConv)!))
                  }
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                    {getConvLabel(activeConv)}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {typingUid
                      ? 'A escrever...'
                      : activeConv.kind === 'group'
                        ? `${activeConv.memberUids.length} participantes`
                        : onlineUids.includes(getOtherUid(activeConv) || '')
                          ? 'Online agora'
                          : 'Conversa privada'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[54vh]">
              {messages.map((m) => {
                const mine = m.senderUid === me.uid;
                const readByOthers = (m.readBy || []).some((u) => u !== me.uid);
                const gateMedia = dataSaver && !revealedIds[m.id] && (m.mediaType === 'image' || m.mediaType === 'video');
                return (
                  <div key={m.id} className={`flex flex-col animate-card-in ${mine ? 'items-end' : 'items-start'}`}>
                    {!mine && activeConv.kind === 'group' && (
                      <span className="text-[11px] text-zinc-400 mb-0.5 px-1">{m.senderName}</span>
                    )}
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm break-words ${
                        mine
                          ? 'bg-[#dc2626] text-white'
                          : 'bg-zinc-100 dark:bg-[#18181c] text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-white/8'
                      }`}
                    >
                      {gateMedia && (
                        <button
                          type="button"
                          onClick={() => setRevealedIds((prev) => ({ ...prev, [m.id]: true }))}
                          className={`mb-1 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
                            mine ? 'bg-black/25 text-white' : 'bg-zinc-200 dark:bg-white/10 text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{m.mediaType === 'video' ? t.feed.loadVideo : t.feed.loadImage}</span>
                        </button>
                      )}
                      {!gateMedia && m.mediaType === 'image' && isValidSafeUrl(m.mediaUrl) && (
                        <img
                          src={m.mediaUrl}
                          alt="Anexo"
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="rounded-lg mb-2 max-h-56 object-cover"
                        />
                      )}
                      {!gateMedia && m.mediaType === 'video' && isValidSafeUrl(m.mediaUrl) && (
                        <video
                          src={m.mediaUrl}
                          controls
                          playsInline
                          preload="none"
                          className="rounded-lg mb-2 max-h-56"
                        />
                      )}
                      {m.mediaType === 'audio' && isValidSafeUrl(m.mediaUrl) && (
                        <div className="flex flex-col gap-1 min-w-[200px]">
                          <span className="text-[11px] opacity-85 inline-flex items-center gap-1">
                            <Mic className="w-3 h-3" />
                            {t.common.voiceNote}
                          </span>
                          <audio
                            src={m.mediaUrl}
                            controls
                            preload="none"
                            className="w-full h-8"
                          />
                        </div>
                      )}
                      {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                    </div>
                    <div className="flex items-center gap-1 mt-1 px-1 text-[10px] font-mono text-zinc-400">
                      <span>{formatRelativeTime(m.createdAt?.toMillis(), language)}</span>
                      {mine &&
                        (readByOthers ? (
                          <CheckCheck className="w-3 h-3 text-[#dc2626]" aria-label="Lida" />
                        ) : (
                          <Check className="w-3 h-3" aria-label="Enviada" />
                        ))}
                    </div>
                  </div>
                );
              })}
              {typingUid && (
                <div className="flex items-center gap-2 px-1 py-1 animate-card-in">
                  <div className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-zinc-100 dark:bg-[#17171b] border border-zinc-200 dark:border-white/8">
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-500" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-500" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-500" />
                  </div>
                  <span className="text-[11px] text-zinc-400">A escrever...</span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {showEmoji && (
              <div className="px-3 py-2 border-t border-zinc-200/70 dark:border-white/6 flex flex-wrap items-center gap-1 bg-zinc-50/70 dark:bg-[#141418] animate-card-in">
                {['😊', '❤️', '🔥', '🙌', '👏', '😂', '🎉', '🇬🇼', '✨', '👍'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setText((prev) => `${prev}${em}`)}
                    className="btn-press w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-white/10 text-base flex items-center justify-center"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-zinc-200 dark:border-white/8 flex items-center gap-1.5"
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*,audio/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {!recording ? (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Anexar multimédia"
                    className="btn-press p-2 rounded-lg text-zinc-500 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    <Image className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void startVoiceRecording()}
                    disabled={sending}
                    aria-label={t.common.voiceNote}
                    title={t.common.voiceNote}
                    className="btn-press p-2 rounded-lg text-zinc-500 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-40"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmoji((s) => !s)}
                    aria-label="Inserir emoji"
                    className={`btn-press p-2 rounded-lg transition-colors ${
                      showEmoji ? 'text-[#dc2626] bg-[#dc2626]/10' : 'text-zinc-500 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                  <input
                    value={text}
                    maxLength={2000}
                    onChange={(e) => {
                      setText(e.target.value);
                      wsClient.send({
                        type: 'typing',
                        roomId: `conv:${activeConv.id}`,
                        payload: { active: e.target.value.length > 0 },
                      });
                    }}
                    placeholder={file ? `Anexo: ${file.name}` : 'Escreva uma mensagem...'}
                    className="flex-1 rounded-xl bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
                  />
                  <button
                    type="submit"
                    disabled={sending || (!text.trim() && !file)}
                    className="btn-crimson p-2.5 rounded-xl disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#dc2626]/10 border border-[#dc2626]/40">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#dc2626]">
                    <span className="w-2 h-2 rounded-full bg-[#dc2626] animate-pulse" />
                    <span>A gravar áudio · {fmtTimer(recordSeconds)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    className="btn-crimson inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Enviar</span>
                  </button>
                </div>
              )}
            </form>
          </>
        )}
      </div>

      {/* New Conversation Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-backdrop-in">
          <form
            onSubmit={handleStartChat}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 p-6 space-y-4 animate-modal-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                Nova conversa
              </h3>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#18181c]">
              <button
                type="button"
                onClick={() => {
                  setNewKind('direct');
                  setSelectedUids([]);
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                  newKind === 'direct' ? 'bg-white dark:bg-[#09090b] text-zinc-950 dark:text-white' : 'text-zinc-500'
                }`}
              >
                Privada
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewKind('group');
                  setSelectedUids([]);
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                  newKind === 'group' ? 'bg-white dark:bg-[#09090b] text-zinc-950 dark:text-white' : 'text-zinc-500'
                }`}
              >
                Grupo
              </button>
            </div>
            {newKind === 'group' && (
              <input
                required
                maxLength={80}
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Nome do grupo..."
                className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
            )}
            <div className="max-h-56 overflow-y-auto space-y-1">
              {otherUsers.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Quando outros utilizadores criarem conta no BussuDjuntu, aparecerão aqui.
                </p>
              ) : (
                otherUsers.map((u) => {
                  const checked = selectedUids.includes(u.uid);
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => {
                        if (newKind === 'direct') setSelectedUids([u.uid]);
                        else {
                          setSelectedUids((prev) =>
                            checked ? prev.filter((id) => id !== u.uid) : [...prev, u.uid],
                          );
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-left ${
                        checked ? 'bg-[#dc2626]/10 border border-[#dc2626]' : 'hover:bg-zinc-100 dark:hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {u.displayName}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500">@{u.handle}</p>
                        </div>
                      </div>
                      {checked && <Check className="w-4 h-4 text-[#dc2626]" />}
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="px-4 py-2 rounded-lg text-xs text-zinc-500"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={selectedUids.length === 0 || (newKind === 'group' && !groupTitle.trim())}
                className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold disabled:opacity-40"
              >
                {t.common.create}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
