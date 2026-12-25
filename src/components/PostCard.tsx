import {
  BadgeCheck,
  BarChart3,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CornerDownRight,
  Flag,
  Flame,
  Heart,
  Image as ImageIcon,
  Languages,
  Maximize2,
  MessageCircle,
  Play,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { isValidSafeUrl } from '../lib/firebase';
import { formatRelativeTime, getT } from '../lib/i18n';
import {
  addPostComment,
  callAISummarize,
  callAITranslate,
  deletePost,
  fetchPollVotes,
  incrementPostShare,
  listPostComments,
  reactToPost,
  repostPost,
  toggleSavePost,
  voteOnPoll,
} from '../lib/socialApi';
import type { Language, PostComment, PostItem, ReactionType, UserProfile } from '../types/models';
import { Avatar } from './Avatar';
import { MediaLightbox } from './MediaLightbox';

interface Props {
  post: PostItem;
  me: UserProfile;
  isAdmin: boolean;
  isSaved: boolean;
  language: Language;
  dataSaver?: boolean;
  onOpenProfile: (uid: string) => void;
  onReport: (post: PostItem) => void;
  onHashtagClick?: (tag: string) => void;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

const REACTION_OPTIONS: Array<{ type: ReactionType; label: string; emoji: string }> = [
  { type: 'like', label: 'Gosto', emoji: '👍' },
  { type: 'love', label: 'Amo', emoji: '❤️' },
  { type: 'fire', label: 'Forte', emoji: '🔥' },
  { type: 'clap', label: 'Aplauso', emoji: '👏' },
];

export const PostCard: React.FC<Props> = ({
  post,
  me,
  isAdmin,
  isSaved,
  language,
  dataSaver = false,
  onOpenProfile,
  onReport,
  onHashtagClick,
  onToast,
  onMutated,
}) => {
  const t = getT(language);
  const [slideIdx, setSlideIdx] = useState(0);
  const [activeReaction, setActiveReaction] = useState<ReactionType | null>(null);
  const [showReactions, setShowReactions] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [savedLocal, setSavedLocal] = useState(isSaved);
  const [likesDelta, setLikesDelta] = useState(0);
  const [repostsDelta, setRepostsDelta] = useState(0);
  const [popKey, setPopKey] = useState(0);
  const [heartBurst, setHeartBurst] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  // Data Saver click-to-load media
  const [mediaRevealed, setMediaRevealed] = useState(false);

  // Poll state
  const hasPoll = Boolean(post.pollQuestion && post.pollOptions && post.pollOptions.length >= 2);
  const [pollCounts, setPollCounts] = useState<Record<number, number>>({});
  const [pollTotal, setPollTotal] = useState(0);
  const [myVote, setMyVote] = useState<number | null>(null);
  const [voting, setVoting] = useState(false);

  // Comments + reply threads
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const [sendingComment, setSendingComment] = useState(false);

  // AI utilities
  const [translated, setTranslated] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ summary: string; keyPoints: string[] } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    setSavedLocal(isSaved);
  }, [isSaved]);

  useEffect(() => {
    if (!hasPoll) return;
    let active = true;
    void fetchPollVotes(post.id, me.uid).then((res) => {
      if (!active) return;
      setPollCounts(res.counts);
      setPollTotal(res.total);
      setMyVote(res.myVote);
    });
    return () => {
      active = false;
    };
  }, [hasPoll, post.id, me.uid]);

  const safeMedia = (post.mediaUrls || []).filter(isValidSafeUrl);
  const currentUrl = safeMedia[slideIdx];
  const isVideoSlide = post.type === 'video' || Boolean(currentUrl?.match(/\.(mp4|webm|mov)$/i));

  const handleVote = async (optionIdx: number) => {
    if (voting) return;
    setVoting(true);
    try {
      const nextVote = await voteOnPoll(post.id, me.uid, optionIdx, myVote);
      const updated = { ...pollCounts };
      let nextTotal = pollTotal;
      if (myVote !== null) {
        updated[myVote] = Math.max(0, (updated[myVote] || 1) - 1);
        nextTotal = Math.max(0, nextTotal - 1);
      }
      if (nextVote !== null) {
        updated[nextVote] = (updated[nextVote] || 0) + 1;
        nextTotal += 1;
      }
      setPollCounts(updated);
      setPollTotal(nextTotal);
      setMyVote(nextVote);
    } catch {
      onToast('Erro ao registar voto.');
    } finally {
      setVoting(false);
    }
  };

  const handleReact = async (type: ReactionType = 'love') => {
    setShowReactions(false);
    const prev = activeReaction;
    const isToggleOff = prev === type;
    setActiveReaction(isToggleOff ? null : type);
    setPopKey((k) => k + 1);
    if (isToggleOff) setLikesDelta((d) => d - 1);
    else if (!prev) setLikesDelta((d) => d + 1);

    try {
      const nowActive = await reactToPost(post, me, type);
      setActiveReaction(nowActive ? type : null);
    } catch {
      setActiveReaction(prev);
      setLikesDelta(0);
      onToast('Erro ao reagir.');
    }
  };

  const handleDoubleTapMedia = () => {
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 780);
    if (!activeReaction) void handleReact('love');
  };

  const handleRepost = async () => {
    const prev = reposted;
    setReposted(!prev);
    setRepostsDelta((d) => d + (prev ? -1 : 1));
    try {
      const nowActive = await repostPost(post, me);
      if (nowActive !== !prev) {
        setReposted(nowActive);
        setRepostsDelta(0);
      }
      onToast(nowActive ? 'Repostado no seu feed.' : 'Repost removido.');
    } catch {
      setReposted(prev);
      setRepostsDelta(0);
    }
  };

  const handleSave = async () => {
    const next = !savedLocal;
    setSavedLocal(next);
    try {
      await toggleSavePost(me.uid, post.id, !next);
      onToast(next ? 'Guardado nos favoritos.' : 'Removido dos favoritos.');
    } catch {
      setSavedLocal(!next);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/?post=${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      void incrementPostShare(post.id);
      onToast('Ligação copiada.');
    } catch {
      onToast('Partilhe o endereço desta publicação.');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(post.text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
      onToast('Texto copiado.');
    } catch {
      onToast('Não foi possível copiar.');
    }
  };

  const toggleComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && !commentsLoaded) {
      try {
        const list = await listPostComments(post.id);
        setComments(list);
        setCommentsLoaded(true);
      } catch {
        onToast('Erro ao carregar comentários.');
      }
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSendingComment(true);
    try {
      await addPostComment(post, me, commentText, replyTo?.id);
      const list = await listPostComments(post.id);
      setComments(list);
      setCommentText('');
      setReplyTo(null);
      onMutated();
    } catch {
      onToast('Erro ao publicar comentário.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleTranslate = async () => {
    if (translated) {
      setTranslated(null);
      return;
    }
    setAiBusy(true);
    try {
      const res = await callAITranslate(post.text, language);
      setTranslated(res.translatedText);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao traduzir.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSummarize = async () => {
    if (summary) {
      setSummary(null);
      return;
    }
    setAiBusy(true);
    try {
      const res = await callAISummarize(post.text, language);
      setSummary(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao resumir.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deletePost(post.id, post.authorUid);
      onToast('Publicação eliminada.');
      onMutated();
    } catch {
      onToast('Sem permissão para eliminar.');
    }
  };

  const canDelete = post.authorUid === me.uid || isAdmin;
  const shouldGateMedia = dataSaver && !mediaRevealed;

  // Group comments into root comments + replies map
  const rootComments = comments.filter((c) => !c.parentId);
  const repliesByParent: Record<string, PostComment[]> = {};
  for (const c of comments) {
    if (c.parentId) {
      if (!repliesByParent[c.parentId]) repliesByParent[c.parentId] = [];
      repliesByParent[c.parentId].push(c);
    }
  }

  const renderReactionIcon = () => {
    if (activeReaction === 'fire') return <Flame className="w-4 h-4 fill-current" />;
    if (activeReaction === 'like') return <ThumbsUp className="w-4 h-4 fill-current" />;
    if (activeReaction === 'clap') return <span className="text-sm leading-none">👏</span>;
    return <Heart className={`w-4 h-4 ${activeReaction === 'love' ? 'fill-current' : ''}`} />;
  };

  return (
    <>
      <article className="py-5 border-b border-zinc-200 dark:border-white/8 animate-card-in group/post">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => onOpenProfile(post.authorUid)}
            className="btn-press shrink-0 focus:outline-none"
          >
            <Avatar src={post.authorAvatar} name={post.authorName} size="md" />
          </button>

          <div className="flex-1 min-w-0">
            {/* Header metadata */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-sm">
                <button
                  type="button"
                  onClick={() => onOpenProfile(post.authorUid)}
                  className="font-semibold text-zinc-950 dark:text-zinc-50 hover:underline inline-flex items-center gap-1 truncate max-w-[200px]"
                >
                  <span className="truncate">{post.authorName}</span>
                  {post.authorVerified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[#dc2626] shrink-0" aria-label={t.common.verified} />
                  )}
                </button>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono truncate">
                  @{post.authorHandle}
                </span>
                <span aria-hidden="true" className="text-xs text-zinc-400">·</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  {formatRelativeTime(post.createdAt?.toMillis(), language)}
                </span>
                {post.communityName && (
                  <>
                    <span aria-hidden="true" className="text-xs text-zinc-400">·</span>
                    <span className="text-xs font-medium text-[#dc2626] dark:text-[#f87171]">
                      {post.communityName}
                    </span>
                  </>
                )}
                {post.isSponsored && (
                  <>
                    <span aria-hidden="true" className="text-xs text-zinc-400">·</span>
                    <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      {t.feed.sponsored}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover/post:opacity-100 transition-opacity">
                {post.text && (
                  <button
                    type="button"
                    onClick={handleCopyText}
                    aria-label="Copiar texto"
                    title="Copiar texto"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    aria-label={t.common.delete}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {post.authorUid !== me.uid && (
                  <button
                    type="button"
                    onClick={() => onReport(post)}
                    aria-label={t.feed.report}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-500 hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Post Copy */}
            {post.text && (
              <p className="mt-2 text-[15px] text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words leading-relaxed">
                {post.text}
              </p>
            )}

            {/* Hashtags */}
            {post.hashtags && post.hashtags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1">
                {post.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onHashtagClick?.(tag)}
                    className="text-xs font-mono text-[#dc2626] dark:text-[#f87171] hover:underline"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            {/* Interactive Poll */}
            {hasPoll && post.pollOptions && (
              <div className="mt-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#151519] border border-zinc-200 dark:border-white/8 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <BarChart3 className="w-3.5 h-3.5 text-[#dc2626]" />
                  <span>{post.pollQuestion}</span>
                </div>
                <div className="space-y-1.5">
                  {post.pollOptions.map((opt, idx) => {
                    const votes = pollCounts[idx] || 0;
                    const pct = pollTotal > 0 ? Math.round((votes / pollTotal) * 100) : 0;
                    const selected = myVote === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={voting}
                        onClick={() => void handleVote(idx)}
                        className={`relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          selected
                            ? 'border-[#dc2626] bg-[#dc2626]/5 text-zinc-950 dark:text-white'
                            : 'border-zinc-200 dark:border-white/10 bg-white dark:bg-[#111114] text-zinc-800 dark:text-zinc-200 hover:border-[#dc2626]/60'
                        }`}
                      >
                        <div
                          className={`absolute inset-y-0 left-0 transition-[width] duration-300 ${
                            selected ? 'bg-[#dc2626]/20' : 'bg-zinc-200/70 dark:bg-white/8'
                          }`}
                          style={{ width: `${myVote !== null || pollTotal > 0 ? pct : 0}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-2">
                          <span className="font-medium truncate">
                            {selected ? '✓ ' : ''}
                            {opt}
                          </span>
                          {(myVote !== null || pollTotal > 0) && (
                            <span className="font-mono tabular-nums text-[11px] shrink-0">
                              {pct}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                  {pollTotal} {pollTotal === 1 ? 'voto' : 'votos'}
                </p>
              </div>
            )}

            {/* Media (Data Saver click-to-load gate or full lazy media) */}
            {safeMedia.length > 0 && (
              <div
                onDoubleClick={shouldGateMedia ? undefined : handleDoubleTapMedia}
                className="mt-3 relative rounded-xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-white/10 group/media"
              >
                {shouldGateMedia ? (
                  <button
                    type="button"
                    onClick={() => setMediaRevealed(true)}
                    className="w-full py-10 px-4 flex flex-col items-center justify-center gap-2 bg-zinc-100 dark:bg-[#15151a] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-[#1b1b22] transition-colors"
                  >
                    <span className="w-10 h-10 rounded-full bg-[#dc2626]/12 text-[#dc2626] flex items-center justify-center">
                      {isVideoSlide ? <Play className="w-4 h-4 fill-current" /> : <ImageIcon className="w-4 h-4" />}
                    </span>
                    <span className="text-xs font-semibold">
                      {isVideoSlide ? t.feed.loadVideo : t.feed.loadImage}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {t.common.dataSaverOn}
                      {safeMedia.length > 1 ? ` · ${safeMedia.length} ficheiros` : ''}
                    </span>
                  </button>
                ) : isVideoSlide ? (
                  <video
                    src={currentUrl}
                    controls
                    playsInline
                    preload={dataSaver ? 'none' : 'metadata'}
                    className="w-full max-h-[480px] object-contain bg-black"
                  />
                ) : (
                  <>
                    <img
                      src={currentUrl}
                      alt={post.text.slice(0, 80) || 'Publicação multimédia'}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onClick={() => setLightboxOpen(true)}
                      className="w-full max-h-[480px] object-cover cursor-zoom-in transition-transform duration-300 group-hover/media:scale-[1.015]"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="Ampliar imagem"
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover/media:opacity-100 transition-opacity hover:bg-black/80"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {heartBurst && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <Heart className="w-20 h-20 text-[#dc2626] fill-[#dc2626] drop-shadow-xl animate-heart-burst" />
                  </div>
                )}

                {!shouldGateMedia && safeMedia.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Anterior"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIdx((i) => (i === 0 ? safeMedia.length - 1 : i - 1));
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/60 text-white hover:bg-[#dc2626] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Seguinte"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideIdx((i) => (i + 1) % safeMedia.length);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/60 text-white hover:bg-[#dc2626] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-mono tabular-nums">
                      {slideIdx + 1}/{safeMedia.length}
                    </span>
                  </>
                )}
              </div>
            )}

            {/* AI Translated / Summary Output */}
            {translated && (
              <div className="mt-3 p-3.5 rounded-xl bg-zinc-100 dark:bg-[#17171b] border border-zinc-200 dark:border-white/8 animate-card-in">
                <p className="text-[11px] font-medium text-[#dc2626] dark:text-[#f87171]">
                  Tradução automática
                </p>
                <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                  {translated}
                </p>
              </div>
            )}

            {summary && (
              <div className="mt-3 p-3.5 rounded-xl bg-zinc-100 dark:bg-[#17171b] border border-zinc-200 dark:border-white/8 animate-card-in">
                <p className="text-[11px] font-medium text-[#dc2626] dark:text-[#f87171]">
                  Resumo BussuDjuntu AI
                </p>
                <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">{summary.summary}</p>
                {summary.keyPoints.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-zinc-600 dark:text-zinc-400 list-disc pl-4">
                    {summary.keyPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 sm:gap-2">
                <div
                  className="relative"
                  onMouseEnter={() => setShowReactions(true)}
                  onMouseLeave={() => setShowReactions(false)}
                >
                  {showReactions && (
                    <div className="absolute bottom-full left-0 pb-2 z-20 animate-modal-in">
                      <div className="flex items-center gap-1 p-1.5 rounded-full bg-white dark:bg-[#18181c] border border-zinc-200 dark:border-white/12 shadow-xl">
                        {REACTION_OPTIONS.map((opt) => (
                          <button
                            key={opt.type}
                            type="button"
                            onClick={() => void handleReact(opt.type)}
                            title={opt.label}
                            aria-label={opt.label}
                            className={`btn-press w-8 h-8 rounded-full flex items-center justify-center text-base transition-transform hover:scale-125 ${
                              activeReaction === opt.type ? 'bg-[#dc2626]/15' : 'hover:bg-zinc-100 dark:hover:bg-white/10'
                            }`}
                          >
                            {opt.emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleReact(activeReaction || 'love')}
                    className={`btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                      activeReaction
                        ? 'text-[#dc2626] bg-[#dc2626]/10'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <span key={popKey} className={popKey > 0 ? 'animate-pop inline-flex' : 'inline-flex'}>
                      {renderReactionIcon()}
                    </span>
                    <span>{Math.max(0, post.likesCount + likesDelta)}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={toggleComments}
                  className={`btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                    showComments
                      ? 'text-zinc-950 dark:text-white bg-zinc-100 dark:bg-white/10'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{Math.max(comments.length, post.commentsCount)}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRepost}
                  className={`btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                    reposted
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-emerald-500 hover:bg-zinc-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Repeat2 className="w-4 h-4" />
                  <span>{Math.max(0, post.repostsCount + repostsDelta)}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label={t.feed.share}
                  className="btn-press inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {post.text.length > 15 && (
                  <button
                    type="button"
                    onClick={handleTranslate}
                    disabled={aiBusy}
                    aria-label={t.feed.translate}
                    title={t.feed.translate}
                    className="btn-press p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-40"
                  >
                    <Languages className="w-4 h-4" />
                  </button>
                )}
                {post.text.length > 120 && (
                  <button
                    type="button"
                    onClick={handleSummarize}
                    disabled={aiBusy}
                    aria-label={t.feed.summarize}
                    title={t.feed.summarize}
                    className="btn-press p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-40"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  aria-label={savedLocal ? t.feed.saved : t.feed.save}
                  className={`btn-press p-1.5 rounded-lg transition-colors ${
                    savedLocal
                      ? 'text-[#dc2626]'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-[#dc2626] hover:bg-zinc-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${savedLocal ? 'fill-current animate-pop' : ''}`} />
                </button>
              </div>
            </div>

            {/* Threaded Comments Panel */}
            {showComments && (
              <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-white/8 space-y-3 animate-card-in">
                {rootComments.map((c) => {
                  const replies = repliesByParent[c.id] || [];
                  return (
                    <div key={c.id} className="space-y-2">
                      <div className="flex items-start gap-2.5 text-sm">
                        <Avatar src={c.authorAvatar} name={c.authorName} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {c.authorName}
                            </span>
                            <span className="text-zinc-400 font-mono">@{c.authorHandle}</span>
                          </div>
                          <p className="text-zinc-700 dark:text-zinc-300 text-xs sm:text-sm mt-0.5 break-words">
                            {c.text}
                          </p>
                          <button
                            type="button"
                            onClick={() => setReplyTo(c)}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-[#dc2626] transition-colors"
                          >
                            <CornerDownRight className="w-3 h-3" />
                            <span>{t.feed.reply}</span>
                          </button>
                        </div>
                      </div>

                      {replies.length > 0 && (
                        <div className="ml-7 pl-3 border-l border-zinc-200 dark:border-white/10 space-y-2">
                          {replies.map((r) => (
                            <div key={r.id} className="flex items-start gap-2 text-xs">
                              <Avatar src={r.authorAvatar} name={r.authorName} size="xs" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                    {r.authorName}
                                  </span>
                                  <span className="text-zinc-400 font-mono">@{r.authorHandle}</span>
                                </div>
                                <p className="text-zinc-700 dark:text-zinc-300 mt-0.5 break-words">
                                  {r.text}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {commentsLoaded && comments.length === 0 && (
                  <p className="text-xs text-zinc-500">Seja o primeiro a comentar.</p>
                )}

                {replyTo && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#17171b] text-[11px] text-zinc-600 dark:text-zinc-300">
                    <span className="truncate">
                      A responder a <strong>@{replyTo.authorHandle}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="text-zinc-400 hover:text-[#dc2626]"
                      aria-label="Cancelar resposta"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={submitComment} className="flex items-center gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={800}
                    placeholder={
                      replyTo
                        ? `Responder a @${replyTo.authorHandle}...`
                        : t.feed.commentPlaceholder
                    }
                    className="flex-1 rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
                  />
                  <button
                    type="submit"
                    disabled={sendingComment || !commentText.trim()}
                    className="btn-crimson p-2 rounded-lg disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </article>

      {lightboxOpen && safeMedia.length > 0 && (
        <MediaLightbox
          urls={safeMedia}
          initialIndex={slideIdx}
          caption={post.text}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
};
