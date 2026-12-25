import { Heart, MessageCircle, Play, Share2, Video } from 'lucide-react';
import React, { useState } from 'react';
import { isValidSafeUrl } from '../lib/firebase';
import { getT } from '../lib/i18n';
import { addPostComment, incrementPostShare, reactToPost } from '../lib/socialApi';
import type { CommunityItem, Language, PostItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';
import { PostComposer } from './PostComposer';

interface Props {
  videos: PostItem[];
  me: UserProfile;
  communities: CommunityItem[];
  language: Language;
  dataSaver?: boolean;
  onOpenProfile: (uid: string) => void;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

export const VideosView: React.FC<Props> = ({
  videos,
  me,
  communities,
  language,
  dataSaver = false,
  onOpenProfile,
  onToast,
  onMutated,
}) => {
  const t = getT(language);
  const [showUpload, setShowUpload] = useState(false);
  const [commentTarget, setCommentTarget] = useState<PostItem | null>(null);
  const [commentText, setCommentText] = useState('');
  const [burstVideoId, setBurstVideoId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});

  const handleLike = async (post: PostItem, forceBurst = false) => {
    if (forceBurst) {
      setBurstVideoId(post.id);
      setTimeout(() => setBurstVideoId(null), 760);
    }
    setLikedIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }));
    try {
      const nowActive = await reactToPost(post, me, 'love');
      setLikedIds((prev) => ({ ...prev, [post.id]: nowActive }));
      onMutated();
    } catch {
      setLikedIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }));
      onToast('Erro ao curtir vídeo.');
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentTarget || !commentText.trim()) return;
    try {
      await addPostComment(commentTarget, me, commentText);
      setCommentText('');
      setCommentTarget(null);
      onToast('Comentário enviado.');
      onMutated();
    } catch {
      onToast('Erro ao comentar.');
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
            {t.nav.videos}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {dataSaver
              ? 'Modo economia ativo: vídeos só carregam quando tocar em reproduzir.'
              : 'Feed vertical com duplo toque para gostar e partilha instantânea.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUpload((s) => !s)}
          className="btn-crimson px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
        >
          {showUpload ? 'Fechar compositor' : 'Publicar vídeo'}
        </button>
      </div>

      {showUpload && (
        <div className="animate-card-in">
          <PostComposer
            me={me}
            communities={communities}
            language={language}
            dataSaver={dataSaver}
            defaultVideoOnly
            onCreated={() => {
              setShowUpload(false);
              onMutated();
            }}
            onToast={onToast}
          />
        </div>
      )}

      {videos.length === 0 ? (
        <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 min-h-[440px] flex items-end bg-zinc-950 group">
          <img
            src="/src/assets/images/short_video_poster_1798123745841.jpg"
            alt="Palco vertical BussuDjuntu Vídeos"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80 animate-slow-zoom"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-transparent" />
          <div className="relative z-10 p-6 sm:p-8 max-w-md">
            <Video className="w-6 h-6 text-[#dc2626]" />
            <h2 className="mt-3 font-display text-2xl font-bold text-white">
              O palco vertical está pronto
            </h2>
            <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
              Carregue o primeiro vídeo curto (MP4, WEBM ou MOV até 25 MB) para inaugurar o feed vertical do BussuDjuntu.
            </p>
            <button
              type="button"
              onClick={() => setShowUpload(true)}
              className="btn-crimson mt-5 px-5 py-2.5 rounded-lg text-xs font-semibold"
            >
              Carregar primeiro vídeo
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 snap-y snap-mandatory">
          {videos.map((v) => {
            const url = v.mediaUrls.find(isValidSafeUrl);
            const liked = Boolean(likedIds[v.id]);
            const gated = dataSaver && !unlockedIds[v.id];
            return (
              <div
                key={v.id}
                onDoubleClick={gated ? undefined : () => void handleLike(v, true)}
                className="relative w-full max-w-[400px] aspect-[9/16] max-h-[76vh] rounded-2xl overflow-hidden bg-black border border-white/10 snap-center flex flex-col justify-end shadow-2xl animate-card-in"
              >
                {gated ? (
                  <button
                    type="button"
                    onClick={() => setUnlockedIds((prev) => ({ ...prev, [v.id]: true }))}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-zinc-900 to-black text-white px-6 text-center"
                  >
                    <span className="w-16 h-16 rounded-full bg-[#dc2626] flex items-center justify-center shadow-lg">
                      <Play className="w-7 h-7 fill-current ml-0.5" />
                    </span>
                    <span className="text-sm font-semibold">{t.feed.loadVideo}</span>
                    <span className="text-xs text-zinc-400">{t.common.dataSaverOn}</span>
                  </button>
                ) : (
                  url && (
                    <video
                      src={url}
                      controls
                      playsInline
                      loop
                      preload={dataSaver ? 'none' : 'metadata'}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )
                )}
                {burstVideoId === v.id && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                    <Heart className="w-24 h-24 text-[#dc2626] fill-[#dc2626] drop-shadow-xl animate-heart-burst" />
                  </div>
                )}
                <div className="relative z-10 p-4 bg-gradient-to-t from-black/88 via-black/45 to-transparent flex items-end justify-between gap-3 pointer-events-none">
                  <div className="min-w-0 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(v.authorUid)}
                      className="flex items-center gap-2 text-white hover:underline"
                    >
                      <Avatar src={v.authorAvatar} name={v.authorName} size="sm" />
                      <span className="text-sm font-semibold truncate">{v.authorName}</span>
                    </button>
                    {v.text && (
                      <p className="mt-2 text-xs text-zinc-200 line-clamp-3 leading-relaxed">
                        {v.text}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-center gap-3 shrink-0 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => void handleLike(v, true)}
                      className="btn-press flex flex-col items-center gap-1 text-white"
                    >
                      <span className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center transition-colors ${
                        liked ? 'bg-[#dc2626]' : 'bg-black/55 hover:bg-[#dc2626]'
                      }`}>
                        <Heart className={`w-5 h-5 ${liked ? 'fill-current animate-pop' : ''}`} />
                      </span>
                      <span className="text-[11px] font-mono tabular-nums">{v.likesCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommentTarget(v)}
                      className="btn-press flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-mono tabular-nums">{v.commentsCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${window.location.origin}/?post=${v.id}`).catch(() => {});
                        void incrementPostShare(v.id);
                        onToast('Ligação do vídeo copiada.');
                      }}
                      className="btn-press w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center hover:bg-white/20 transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {commentTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-backdrop-in"
          onClick={() => setCommentTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSendComment}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 p-6 space-y-4 animate-modal-in"
          >
            <h3 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Comentar vídeo de {commentTarget.authorName}
            </h3>
            <input
              autoFocus
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={800}
              placeholder="Escreva um comentário..."
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCommentTarget(null)}
                className="px-4 py-2 rounded-lg text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="btn-crimson px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
              >
                Enviar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
