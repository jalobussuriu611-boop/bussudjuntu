import {
  BarChart3,
  Clock,
  Image,
  Save,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { uploadMediaFile } from '../lib/firebase';
import { getT } from '../lib/i18n';
import { formatBytes } from '../lib/mediaOptimize';
import { callAIDraft, callAIModerate, createPost } from '../lib/socialApi';
import type { CommunityItem, Language, PostType, UserProfile } from '../types/models';
import { Avatar } from './Avatar';

interface SavedDraft {
  id: string;
  text: string;
  pollQuestion?: string;
  pollOptions?: string[];
  scheduledFor?: string;
  savedAt: number;
}

interface Props {
  me: UserProfile;
  communities: CommunityItem[];
  users?: UserProfile[];
  language: Language;
  dataSaver?: boolean;
  defaultCommunityId?: string;
  defaultVideoOnly?: boolean;
  onCreated: () => void;
  onToast: (msg: string) => void;
}

const DRAFT_STORAGE_KEY = 'bussudjuntu:composer-draft';
const QUEUE_STORAGE_KEY = 'bussudjuntu:scheduled-drafts';
const MAX_CHARS = 2000;
const QUICK_EMOJIS = ['🔥', '❤️', '🙌', '🇬🇼', '✨', '👏', '💡', '🎉'];
const QUICK_TAGS = ['#Bissau', '#CulturaGB', '#TechGB', '#Diáspora', '#MúsicaGB', '#BussuDjuntu'];
const AI_TONES = ['autêntico', 'inspirador', 'profissional', 'educativo', 'criativo'];

export const PostComposer: React.FC<Props> = ({
  me,
  communities,
  users = [],
  language,
  dataSaver = false,
  defaultCommunityId = '',
  defaultVideoOnly = false,
  onCreated,
  onToast,
}) => {
  const t = getT(language);
  const [text, setText] = useState(() => {
    if (defaultCommunityId || defaultVideoOnly) return '';
    try {
      return localStorage.getItem(DRAFT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'community'>(
    defaultCommunityId ? 'community' : 'public',
  );
  const [communityId, setCommunityId] = useState(defaultCommunityId);
  const [isSponsored, setIsSponsored] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTone, setAiTone] = useState(AI_TONES[0]);
  const [showEmojis, setShowEmojis] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<{ captions: string[]; hashtags: string[] } | null>(null);
  const [modResult, setModResult] = useState<{ safe: boolean; reason: string; recommendation: string } | null>(null);

  // Poll creator
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  // Saved drafts / scheduled queue
  const [showQueue, setShowQueue] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>(() => {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedDraft[]) : [];
    } catch {
      return [];
    }
  });

  // Autocomplete (@mentions & #hashtags)
  const [cursorPos, setCursorPos] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (defaultCommunityId || defaultVideoOnly) return;
    try {
      if (text.trim()) localStorage.setItem(DRAFT_STORAGE_KEY, text);
      else localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore storage quota errors
    }
  }, [text, defaultCommunityId, defaultVideoOnly]);

  const persistQueue = (next: SavedDraft[]) => {
    setSavedDrafts(next);
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(next.slice(0, 12)));
    } catch {
      // ignore
    }
  };

  // Detect active @mention or #hashtag token before cursor
  const activeToken = useMemo(() => {
    const slice = text.slice(0, cursorPos);
    const match = slice.match(/(^|\s)([@#])([\p{L}\p{N}_]{0,24})$/u);
    if (!match) return null;
    return { trigger: match[2] as '@' | '#', query: match[3].toLowerCase(), startIndex: slice.length - match[3].length - 1 };
  }, [text, cursorPos]);

  const suggestions = useMemo(() => {
    if (!activeToken) return [];
    if (activeToken.trigger === '@') {
      return users
        .filter(
          (u) =>
            u.uid !== me.uid &&
            (!activeToken.query ||
              u.handle.toLowerCase().includes(activeToken.query) ||
              u.displayName.toLowerCase().includes(activeToken.query)),
        )
        .slice(0, 5)
        .map((u) => ({ key: u.uid, insert: `@${u.handle} `, label: u.displayName, sub: `@${u.handle}` }));
    }
    return QUICK_TAGS.filter((tag) => !activeToken.query || tag.toLowerCase().includes(activeToken.query))
      .slice(0, 5)
      .map((tag) => ({ key: tag, insert: `${tag} `, label: tag, sub: 'Hashtag' }));
  }, [activeToken, users, me.uid]);

  const applySuggestion = (insert: string) => {
    if (!activeToken) return;
    const before = text.slice(0, activeToken.startIndex);
    const after = text.slice(cursorPos);
    const next = `${before}${insert}${after}`;
    setText(next);
    const nextPos = before.length + insert.length;
    setCursorPos(nextPos);
    requestAnimationFrame(() => {
      textAreaRef.current?.focus();
      textAreaRef.current?.setSelectionRange(nextPos, nextPos);
    });
  };

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
        isVideo: file.type.startsWith('video/'),
      })),
    [files],
  );

  useEffect(() => {
    return () => {
      for (const p of previews) URL.revokeObjectURL(p.url);
    };
  }, [previews]);

  const handleFiles = (selected: FileList | null) => {
    if (!selected) return;
    const arr = Array.from(selected)
      .filter((f) =>
        defaultVideoOnly ? f.type.startsWith('video/') : f.type.startsWith('image/') || f.type.startsWith('video/'),
      )
      .slice(0, 6);
    if (arr.length === 0) return;
    setFiles((prev) => [...prev, ...arr].slice(0, 6));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleSaveDraft = () => {
    if (!text.trim() && !pollQuestion.trim()) {
      onToast('Escreva algo antes de guardar o rascunho.');
      return;
    }
    const item: SavedDraft = {
      id: `draft_${Date.now()}`,
      text: text.trim(),
      pollQuestion: showPoll ? pollQuestion.trim() : undefined,
      pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
      scheduledFor: scheduleAt || undefined,
      savedAt: Date.now(),
    };
    persistQueue([item, ...savedDrafts]);
    setScheduleAt('');
    setShowQueue(true);
    onToast(item.scheduledFor ? 'Rascunho agendado localmente.' : 'Rascunho guardado na fila.');
  };

  const handleRestoreDraft = (d: SavedDraft) => {
    setText(d.text);
    if (d.pollQuestion && d.pollOptions && d.pollOptions.length >= 2) {
      setShowPoll(true);
      setPollQuestion(d.pollQuestion);
      setPollOptions(d.pollOptions);
    }
    persistQueue(savedDrafts.filter((item) => item.id !== d.id));
    setShowQueue(false);
    onToast('Rascunho restaurado no compositor.');
  };

  const handleAIAssist = async () => {
    if (!text.trim()) {
      onToast('Escreva um rascunho ou tema curto primeiro.');
      return;
    }
    setAiBusy(true);
    try {
      const result = await callAIDraft(text.trim(), aiTone, language);
      setText(result.improvedText);
      setAiSuggestions({ captions: result.captions, hashtags: result.hashtags });
      onToast('Sugestões geradas pela BussuDjuntu AI.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'BussuDjuntu AI indisponível.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCheckModeration = async () => {
    if (!text.trim()) return;
    setAiBusy(true);
    try {
      const res = await callAIModerate(text.trim(), language);
      setModResult({ safe: res.safe && !res.isSpam, reason: res.reason, recommendation: res.recommendation });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro na análise de moderação.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    const hasPoll = showPoll && pollQuestion.trim().length > 0 && cleanPollOptions.length >= 2;
    if (!text.trim() && files.length === 0 && !hasPoll) return;
    if (me.isSuspended) {
      onToast('A sua conta encontra-se suspensa e não pode publicar.');
      return;
    }
    setPublishing(true);
    try {
      const mediaUrls: string[] = [];
      let hasVideo = false;
      let totalSavedBytes = 0;
      for (const file of files) {
        const up = await uploadMediaFile(file, dataSaver);
        mediaUrls.push(up.url);
        totalSavedBytes += Math.max(0, up.originalBytes - up.uploadedBytes);
        if (up.mediaType === 'video') hasVideo = true;
      }

      let type: PostType = 'text';
      if (hasVideo) type = 'video';
      else if (mediaUrls.length > 1) type = 'carousel';
      else if (mediaUrls.length === 1) type = 'photo';

      const selectedCommunity = communities.find((c) => c.id === communityId);

      await createPost({
        author: me,
        text: text.trim() || (hasPoll ? pollQuestion.trim() : ''),
        mediaUrls,
        type,
        visibility: selectedCommunity ? 'community' : visibility,
        communityId: selectedCommunity?.id,
        communityName: selectedCommunity?.name,
        isSponsored,
        pollQuestion: hasPoll ? pollQuestion.trim() : undefined,
        pollOptions: hasPoll ? cleanPollOptions : undefined,
      });

      setText('');
      setFiles([]);
      setAiSuggestions(null);
      setModResult(null);
      setIsSponsored(false);
      setShowEmojis(false);
      setShowPoll(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      onCreated();
      onToast(
        totalSavedBytes > 1024
          ? `Publicado! Poupou ${formatBytes(totalSavedBytes)} de rede.`
          : 'Publicação enviada com sucesso.',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao publicar.');
    } finally {
      setPublishing(false);
    }
  };

  const charRatio = Math.min(1, text.length / MAX_CHARS);
  const ringCircumference = 2 * Math.PI * 9;
  const ringDashOffset = ringCircumference * (1 - charRatio);

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-2xl bg-white dark:bg-[#111114] border p-4 sm:p-5 transition-all duration-200 ${
        dragging
          ? 'border-[#dc2626] ring-2 ring-[#dc2626]/20 bg-[#dc2626]/[0.03]'
          : 'border-zinc-200 dark:border-white/8'
      }`}
    >
      <div className="flex items-start gap-3">
        <Avatar src={me.avatarUrl} name={me.displayName} size="md" />
        <div className="flex-1 min-w-0 relative">
          <textarea
            ref={textAreaRef}
            rows={text.length > 140 ? 4 : 2}
            maxLength={MAX_CHARS}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setCursorPos(e.target.selectionStart || e.target.value.length);
              if (modResult) setModResult(null);
            }}
            onClick={(e) => setCursorPos((e.target as HTMLTextAreaElement).selectionStart || 0)}
            onKeyUp={(e) => setCursorPos((e.target as HTMLTextAreaElement).selectionStart || 0)}
            placeholder={
              defaultVideoOnly
                ? 'Descreva o seu vídeo curto e adicione #hashtags...'
                : t.feed.composerPlaceholder
            }
            className="w-full bg-transparent text-[15px] text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none resize-none leading-relaxed"
          />

          {/* @mentions / #hashtags autocomplete dropdown */}
          {suggestions.length > 0 && (
            <div className="mt-1 rounded-xl bg-white dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 shadow-xl overflow-hidden animate-modal-in z-20">
              {suggestions.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => applySuggestion(s.insert)}
                  className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-zinc-100 dark:hover:bg-white/8 transition-colors"
                >
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {s.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#dc2626] dark:text-[#f87171] shrink-0">
                    {s.sub}
                  </span>
                </button>
              ))}
            </div>
          )}

          {dragging && (
            <div className="mt-2 py-4 rounded-xl border border-dashed border-[#dc2626]/60 flex items-center justify-center gap-2 text-xs font-medium text-[#dc2626]">
              <Upload className="w-4 h-4" />
              <span>Largue aqui para anexar fotos ou vídeos</span>
            </div>
          )}

          {/* Quick tags */}
          {!text && !defaultVideoOnly && !showPoll && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {QUICK_TAGS.slice(0, 4).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setText(`${tag} `)}
                  className="font-mono text-zinc-400 hover:text-[#dc2626] transition-colors"
                >
                  {tag}
                </button>
              ))}
              <span className="text-[11px] text-zinc-400">· use @ para mencionar</span>
            </div>
          )}

          {/* Interactive Poll Builder */}
          {showPoll && !defaultVideoOnly && (
            <div className="mt-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 space-y-2.5 animate-card-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[#dc2626]" />
                  {t.feed.poll}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPoll(false);
                    setPollQuestion('');
                    setPollOptions(['', '']);
                  }}
                  className="text-xs text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  {t.common.close}
                </button>
              </div>
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                maxLength={160}
                placeholder="Faça uma pergunta à comunidade..."
                className="w-full rounded-lg bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                      }
                      maxLength={80}
                      placeholder={`Opção ${idx + 1}`}
                      className="flex-1 rounded-lg bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-zinc-400 hover:text-[#dc2626]"
                        aria-label="Remover opção"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="text-xs font-medium text-[#dc2626] dark:text-[#f87171] hover:underline"
                >
                  + Adicionar opção
                </button>
              )}
            </div>
          )}

          {/* Local Drafts & Scheduled Queue */}
          {showQueue && !defaultVideoOnly && (
            <div className="mt-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 space-y-2.5 animate-card-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#dc2626]" />
                  Rascunhos locais ({savedDrafts.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowQueue(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  {t.common.close}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="rounded-lg bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 px-2.5 py-1 text-[11px] text-zinc-700 dark:text-zinc-300"
                />
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="btn-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold"
                >
                  <Save className="w-3 h-3" />
                  <span>Guardar rascunho atual</span>
                </button>
              </div>
              {savedDrafts.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  Sem rascunhos guardados neste dispositivo.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {savedDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-white/8"
                    >
                      <button
                        type="button"
                        onClick={() => handleRestoreDraft(d)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p className="text-xs text-zinc-800 dark:text-zinc-200 truncate">
                          {d.text || d.pollQuestion}
                        </p>
                        <p className="text-[10px] font-mono text-zinc-400">
                          {d.scheduledFor
                            ? `Previsto: ${new Date(d.scheduledFor).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}`
                            : new Date(d.savedAt).toLocaleDateString('pt-PT')}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => persistQueue(savedDrafts.filter((x) => x.id !== d.id))}
                        className="p-1 text-zinc-400 hover:text-[#dc2626]"
                        aria-label="Eliminar rascunho"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live thumbnail previews with compression hint */}
          {previews.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {previews.map((item, i) => (
                  <div
                    key={`${item.file.name}-${i}`}
                    className="relative group rounded-xl overflow-hidden bg-zinc-950 aspect-[4/3] border border-zinc-200 dark:border-white/10 animate-card-in"
                  >
                    {item.isVideo ? (
                      <video
                        src={item.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={item.url}
                        alt={item.file.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label="Remover ficheiro"
                      className="btn-press absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-[#dc2626] transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-mono text-zinc-200">
                      {item.isVideo ? 'Vídeo' : formatBytes(item.file.size)}
                    </span>
                  </div>
                ))}
              </div>
              {previews.some((p) => !p.isVideo) && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  {dataSaver
                    ? 'Compressão reforçada ativa (máx. 800px WebP) para gastar menos mega.'
                    : 'As fotos são otimizadas automaticamente (WebP) antes do envio.'}
                </p>
              )}
            </div>
          )}

          {/* Emoji quick tray */}
          {showEmojis && (
            <div className="mt-3 flex flex-wrap items-center gap-1 p-2 rounded-xl bg-zinc-100/80 dark:bg-[#17171b] border border-zinc-200 dark:border-white/8 animate-card-in">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setText((prev) => `${prev}${emoji}`)}
                  className="btn-press w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-base"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* AI suggestions */}
          {aiSuggestions && (
            <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-white/8 space-y-2 animate-card-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#dc2626] dark:text-[#f87171]">
                  Sugestões BussuDjuntu AI ({aiTone})
                </span>
                <button
                  type="button"
                  onClick={() => setAiSuggestions(null)}
                  className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  {t.common.close}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {aiSuggestions.captions.slice(0, 3).map((cap, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setText(cap)}
                    className="btn-press text-left text-xs px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#17171b] text-zinc-700 dark:text-zinc-300 hover:border-[#dc2626] border border-transparent transition-colors"
                  >
                    {cap}
                  </button>
                ))}
              </div>
              {aiSuggestions.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {aiSuggestions.hashtags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setText((prev) => (prev.includes(tag) ? prev : `${prev.trim()} ${tag}`))
                      }
                      className="text-xs font-mono text-[#dc2626] dark:text-[#f87171] hover:underline"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {modResult && (
            <p
              className={`mt-2 text-xs animate-card-in ${
                modResult.safe
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {modResult.safe ? 'Aprovado pela revisão automática: ' : 'Atenção: '}
              {modResult.reason}
            </p>
          )}

          <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                multiple={!defaultVideoOnly}
                accept={defaultVideoOnly ? 'video/*' : 'image/*,video/*'}
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                {defaultVideoOnly ? <Video className="w-4 h-4 text-[#dc2626]" /> : <Image className="w-4 h-4 text-[#dc2626]" />}
                <span>{t.feed.addMedia}</span>
              </button>
              {!defaultVideoOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPoll((s) => !s)}
                    aria-label={t.feed.poll}
                    title={t.feed.poll}
                    className={`btn-press p-1.5 rounded-lg transition-colors ${
                      showPoll
                        ? 'bg-[#dc2626]/10 text-[#dc2626]'
                        : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <BarChart3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQueue((s) => !s)}
                    aria-label="Rascunhos e agendamento"
                    title="Rascunhos e agendamento"
                    className={`btn-press p-1.5 rounded-lg transition-colors relative ${
                      showQueue
                        ? 'bg-[#dc2626]/10 text-[#dc2626]'
                        : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    {savedDrafts.length > 0 && (
                      <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#dc2626]" />
                    )}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowEmojis((s) => !s)}
                aria-label="Inserir emoji"
                title="Inserir emoji"
                className={`btn-press p-1.5 rounded-lg transition-colors ${
                  showEmojis
                    ? 'bg-[#dc2626]/10 text-[#dc2626]'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleAIAssist}
                disabled={aiBusy}
                className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className={`w-4 h-4 text-[#dc2626] ${aiBusy ? 'animate-spin' : ''}`} />
                <span>{aiBusy ? 'IA...' : t.feed.aiAssist}</span>
              </button>
              {text.trim().length > 0 && (
                <select
                  aria-label="Tom da IA"
                  value={aiTone}
                  onChange={(e) => setAiTone(e.target.value)}
                  className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-1.5 py-1 text-[11px] text-zinc-600 dark:text-zinc-300 focus:outline-none cursor-pointer"
                >
                  {AI_TONES.map((tone) => (
                    <option key={tone} value={tone} className="bg-white dark:bg-zinc-900">
                      {tone}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={handleCheckModeration}
                disabled={aiBusy || !text.trim()}
                className="hidden sm:inline-flex btn-press items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t.feed.checkModeration}</span>
              </button>
              {communities.length > 0 && !defaultCommunityId && (
                <select
                  aria-label="Comunidade"
                  value={communityId}
                  onChange={(e) => setCommunityId(e.target.value)}
                  className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-2 py-1 text-xs text-zinc-700 dark:text-zinc-300 max-w-[130px]"
                >
                  <option value="">Feed geral</option>
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              {me.accountType === 'business' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSponsored}
                    onChange={(e) => setIsSponsored(e.target.checked)}
                    className="accent-[#dc2626]"
                  />
                  <span>{t.feed.sponsored}</span>
                </label>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {text.length > 0 && (
                <div className="flex items-center gap-1.5" title={`${text.length}/${MAX_CHARS}`}>
                  <svg className="w-5 h-5 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      className="text-zinc-200 dark:text-white/10"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      fill="none"
                      stroke={charRatio > 0.9 ? '#dc2626' : '#f87171'}
                      strokeWidth="2.2"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      strokeLinecap="round"
                      className="transition-[stroke-dashoffset] duration-150"
                    />
                  </svg>
                  {text.length > 1500 && (
                    <span className="text-[10px] font-mono tabular-nums text-zinc-400">
                      {MAX_CHARS - text.length}
                    </span>
                  )}
                </div>
              )}

              {!communityId && (
                <select
                  aria-label="Visibilidade"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
                  className="rounded-lg bg-transparent text-xs text-zinc-500 dark:text-zinc-400 focus:outline-none cursor-pointer"
                >
                  <option value="public" className="bg-white dark:bg-zinc-900">Público</option>
                  <option value="followers" className="bg-white dark:bg-zinc-900">Seguidores</option>
                </select>
              )}
              <button
                type="submit"
                disabled={
                  publishing ||
                  (!text.trim() &&
                    files.length === 0 &&
                    !(showPoll && pollQuestion.trim() && pollOptions.filter((o) => o.trim()).length >= 2))
                }
                className="btn-crimson px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {publishing ? t.feed.publishing : t.feed.publish}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
