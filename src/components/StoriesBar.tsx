import { ChevronLeft, ChevronRight, Pause, Play, Plus, Send, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isValidSafeUrl, uploadMediaFile } from '../lib/firebase';
import { formatRelativeTime, getT } from '../lib/i18n';
import {
  createStory,
  reactToStory,
  sendMessage,
  startOrGetDirectConversation,
} from '../lib/socialApi';
import type { ConversationItem, Language, ReactionType, StoryItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';

interface Props {
  stories: StoryItem[];
  me: UserProfile;
  usersMap: Record<string, UserProfile>;
  language: Language;
  dataSaver?: boolean;
  onToast: (msg: string) => void;
  onStoryCreated: () => void;
}

const ACCENTS = ['#dc2626', '#18181b', '#7f1d1d', '#27272a', '#b91c1c'];

export const StoriesBar: React.FC<Props> = ({
  stories,
  me,
  usersMap,
  language,
  dataSaver = false,
  onToast,
  onStoryCreated,
}) => {
  const t = getT(language);
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [showCreator, setShowCreator] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);

  // Creator state
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [bgAccent, setBgAccent] = useState(ACCENTS[0]);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const visibleStories = stories.filter((s) => s.expiresAtMs > Date.now());
  const activeIndex = activeStory ? visibleStories.findIndex((s) => s.id === activeStory.id) : -1;

  const previewUrl = useMemo(() => (mediaFile ? URL.createObjectURL(mediaFile) : null), [mediaFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const goPrev = () => {
    if (activeIndex > 0) {
      setActiveStory(visibleStories[activeIndex - 1]);
      setProgress(0);
    }
  };

  const goNext = () => {
    if (activeIndex >= 0 && activeIndex < visibleStories.length - 1) {
      setActiveStory(visibleStories[activeIndex + 1]);
      setProgress(0);
    } else {
      setActiveStory(null);
    }
  };

  // Keyboard navigation inside story viewer
  useEffect(() => {
    if (!activeStory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveStory(null);
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!activeStory || paused) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          goNext();
          return 0;
        }
        return prev + 2;
      });
    }, 120);
    return () => clearInterval(interval);
  }, [activeStory?.id, paused, visibleStories.length]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaFile) return;
    setSaving(true);
    try {
      let mediaUrl = '';
      let mediaType: 'image' | 'video' | 'text' = 'text';
      if (mediaFile) {
        const uploaded = await uploadMediaFile(mediaFile, dataSaver);
        if (uploaded.mediaType === 'audio') {
          throw new Error('Stories aceitam apenas imagem ou vídeo.');
        }
        mediaUrl = uploaded.url;
        mediaType = uploaded.mediaType;
      }
      await createStory({
        author: me,
        mediaType,
        mediaUrl,
        caption,
        bgAccent,
        visibility,
      });
      setCaption('');
      setMediaFile(null);
      setShowCreator(false);
      onStoryCreated();
      onToast('Story publicado por 24 horas.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao publicar story.');
    } finally {
      setSaving(false);
    }
  };

  const handleReact = async (type: ReactionType, emoji: string) => {
    if (!activeStory) return;
    setBurstEmoji(emoji);
    setTimeout(() => setBurstEmoji(null), 700);
    try {
      await reactToStory(activeStory.id, me.uid, type);
      onToast('Reação enviada ao story.');
    } catch {
      onToast('Não foi possível reagir ao story.');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !replyText.trim() || activeStory.authorUid === me.uid) return;
    try {
      const target = usersMap[activeStory.authorUid] || {
        ...me,
        uid: activeStory.authorUid,
        displayName: activeStory.authorName,
        handle: activeStory.authorHandle,
      };
      const convId = await startOrGetDirectConversation(me, target);
      const conv: ConversationItem = {
        id: convId,
        kind: 'direct',
        title: `${me.displayName} · ${target.displayName}`,
        memberUids: [me.uid, target.uid].sort(),
        lastMessageText: '',
        lastSenderUid: me.uid,
        createdBy: me.uid,
      };
      await sendMessage(conv, me, `[Story] ${replyText.trim()}`);
      setReplyText('');
      onToast('Resposta enviada por mensagem.');
    } catch {
      onToast('Erro ao responder ao story.');
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2">
        {/* Add Story Button */}
        <button
          type="button"
          onClick={() => setShowCreator(true)}
          className="btn-press flex flex-col items-center gap-1.5 shrink-0 group min-w-[70px]"
        >
          <div className="relative w-14 h-14 rounded-full p-0.5 border border-dashed border-[#dc2626] flex items-center justify-center bg-zinc-100 dark:bg-[#111114] group-hover:bg-zinc-200 dark:group-hover:bg-[#17171b] transition-colors">
            <Avatar src={me.avatarUrl} name={me.displayName} size="md" className="opacity-90" />
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#dc2626] text-white flex items-center justify-center ring-2 ring-[#f8f8fa] dark:ring-[#08080a] transition-transform group-hover:scale-110">
              <Plus className="w-3.5 h-3.5" />
            </span>
          </div>
          <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-[70px]">
            {t.feed.createStory}
          </span>
        </button>

        {visibleStories.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => {
              setProgress(0);
              setPaused(false);
              setActiveStory(story);
            }}
            className="btn-press flex flex-col items-center gap-1.5 shrink-0 group min-w-[70px]"
          >
            <div className="w-14 h-14 rounded-full p-[2px] story-ring transition-transform duration-200 group-hover:scale-105">
              <div className="w-full h-full rounded-full p-[2px] bg-[#f8f8fa] dark:bg-[#08080a] flex items-center justify-center overflow-hidden">
                <Avatar src={story.authorAvatar} name={story.authorName} size="md" className="w-full h-full" />
              </div>
            </div>
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate max-w-[70px] group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
              {story.authorName.split(' ')[0]}
            </span>
          </button>
        ))}

        {visibleStories.length === 0 && (
          <div className="pl-2 text-xs text-zinc-500 dark:text-zinc-500 whitespace-nowrap">
            Stories temporários de 24h aparecem aqui.
          </div>
        )}
      </div>

      {/* Story Creator Modal */}
      {showCreator && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-backdrop-in"
          onClick={() => setShowCreator(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 p-6 animate-modal-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {t.feed.createStory}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreator(false)}
                className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div
                className="relative rounded-xl overflow-hidden min-h-[180px] flex items-center justify-center text-center text-white font-display text-lg font-semibold"
                style={{ backgroundColor: mediaFile ? '#09090b' : bgAccent }}
              >
                {previewUrl && mediaFile?.type.startsWith('video/') ? (
                  <video src={previewUrl} muted autoPlay loop playsInline className="w-full h-56 object-cover" />
                ) : previewUrl ? (
                  <img src={previewUrl} alt="Pré-visualização do story" className="w-full h-56 object-cover" />
                ) : (
                  <span className="p-6">{caption || 'Pré-visualização do seu story'}</span>
                )}
              </div>
              <textarea
                rows={2}
                maxLength={280}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Legenda ou mensagem do story..."
                className="w-full rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626] resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {ACCENTS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgAccent(c)}
                      aria-label={`Cor ${c}`}
                      className={`btn-press w-6 h-6 rounded-full border-2 ${
                        bgAccent === c ? 'border-zinc-900 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
                  className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs text-zinc-800 dark:text-zinc-200"
                >
                  <option value="public">Público</option>
                  <option value="followers">Seguidores</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="btn-press px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
                >
                  {mediaFile ? 'Trocar foto/vídeo' : 'Adicionar foto/vídeo'}
                </button>
                <button
                  type="submit"
                  disabled={saving || (!caption.trim() && !mediaFile)}
                  className="btn-crimson px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'A publicar...' : 'Publicar story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Story Fullscreen Viewer */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/94 backdrop-blur-md p-4 animate-backdrop-in"
          onClick={() => setActiveStory(null)}
        >
          {activeIndex > 0 && (
            <button
              type="button"
              aria-label="Story anterior"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              className="hidden sm:flex mr-4 p-2.5 rounded-full bg-white/10 hover:bg-[#dc2626] text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm h-[84vh] max-h-[740px] rounded-2xl overflow-hidden flex flex-col justify-between border border-white/15 animate-modal-in shadow-2xl"
            style={{ backgroundColor: activeStory.mediaType === 'text' ? activeStory.bgAccent || '#dc2626' : '#09090b' }}
          >
            {/* Multi-segment progress bar */}
            <div className="relative z-20 p-4 space-y-3 bg-gradient-to-b from-black/75 to-transparent">
              <div className="flex items-center gap-1">
                {visibleStories.map((s, i) => (
                  <div key={s.id} className="flex-1 h-0.5 bg-white/25 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white transition-[width] duration-100"
                      style={{
                        width: i < activeIndex ? '100%' : i === activeIndex ? `${progress}%` : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={activeStory.authorAvatar} name={activeStory.authorName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{activeStory.authorName}</p>
                    <p className="text-[11px] text-zinc-300 font-mono">
                      @{activeStory.authorHandle} · {formatRelativeTime(activeStory.createdAt?.toMillis(), language)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={paused ? 'Retomar' : 'Pausar'}
                    onClick={() => setPaused((p) => !p)}
                    className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10"
                  >
                    {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Fechar"
                    onClick={() => setActiveStory(null)}
                    className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Media Body */}
            <div className="absolute inset-0 flex items-center justify-center">
              {activeStory.mediaType === 'image' && isValidSafeUrl(activeStory.mediaUrl) && (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || activeStory.authorName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              {activeStory.mediaType === 'video' && isValidSafeUrl(activeStory.mediaUrl) && (
                <video
                  src={activeStory.mediaUrl}
                  autoPlay
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              )}
              {activeStory.mediaType === 'text' && (
                <p className="px-8 text-center font-display text-2xl font-bold text-white leading-snug">
                  {activeStory.caption}
                </p>
              )}

              {burstEmoji && (
                <span className="pointer-events-none text-6xl animate-heart-burst select-none">
                  {burstEmoji}
                </span>
              )}
            </div>

            {/* Mobile tap zones */}
            <button
              type="button"
              aria-label="Anterior"
              onClick={goPrev}
              className="sm:hidden absolute left-0 top-20 bottom-36 w-1/4 z-10"
            />
            <button
              type="button"
              aria-label="Seguinte"
              onClick={goNext}
              className="sm:hidden absolute right-0 top-20 bottom-36 w-1/4 z-10"
            />

            {/* Footer Controls */}
            <div className="relative z-20 p-4 space-y-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
              {activeStory.mediaType !== 'text' && activeStory.caption && (
                <p className="text-sm text-white leading-snug">{activeStory.caption}</p>
              )}
              <div className="flex items-center justify-between gap-2">
                {([
                  { r: 'like' as ReactionType, emoji: '👍', label: 'Gosto' },
                  { r: 'love' as ReactionType, emoji: '❤️', label: 'Amo' },
                  { r: 'fire' as ReactionType, emoji: '🔥', label: 'Forte' },
                  { r: 'clap' as ReactionType, emoji: '👏', label: 'Aplauso' },
                ]).map((item) => (
                  <button
                    key={item.r}
                    type="button"
                    onClick={() => void handleReact(item.r, item.emoji)}
                    className="btn-press flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                  >
                    {item.emoji} {item.label}
                  </button>
                ))}
              </div>
              {activeStory.authorUid !== me.uid && (
                <form onSubmit={handleReply} className="flex items-center gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Responder por mensagem..."
                    className="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-zinc-300 focus:outline-none focus:border-[#dc2626]"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar resposta"
                    className="btn-crimson p-2 rounded-lg"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>

          {activeIndex >= 0 && activeIndex < visibleStories.length - 1 && (
            <button
              type="button"
              aria-label="Próximo story"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className="hidden sm:flex ml-4 p-2.5 rounded-full bg-white/10 hover:bg-[#dc2626] text-white transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </>
  );
};
