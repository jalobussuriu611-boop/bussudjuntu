import { BadgeCheck, Hash, Search, Sparkles, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getT } from '../lib/i18n';
import { callAISemanticSearch } from '../lib/socialApi';
import type { CommunityItem, Language, PostItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';

interface Props {
  me: UserProfile;
  isAdmin: boolean;
  users: UserProfile[];
  posts: PostItem[];
  communities: CommunityItem[];
  savedIds: string[];
  followingUids: string[];
  language: Language;
  dataSaver?: boolean;
  initialQuery?: string;
  onOpenProfile: (uid: string) => void;
  onReport: (post: PostItem) => void;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

export const DiscoverView: React.FC<Props> = ({
  me,
  isAdmin,
  users,
  posts,
  communities,
  savedIds,
  language,
  dataSaver = false,
  initialQuery = '',
  onOpenProfile,
  onReport,
  onToast,
  onMutated,
}) => {
  const t = getT(language);
  const [queryText, setQueryText] = useState(initialQuery);
  const [tab, setTab] = useState<'all' | 'people' | 'posts' | 'videos' | 'communities'>('all');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiRankedIds, setAiRankedIds] = useState<string[] | null>(null);

  const q = queryText.trim().toLowerCase();

  const hashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const h of p.hashtags || []) {
        counts.set(h, (counts.get(h) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [posts]);

  const matchedUsers = users.filter(
    (u) => !q || u.displayName.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q) || (u.bio || '').toLowerCase().includes(q),
  );

  const matchedCommunities = communities.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.category.toLowerCase().includes(q),
  );

  const matchedPosts = useMemo(() => {
    if (aiRankedIds) {
      const rankMap = new Map(aiRankedIds.map((id, i) => [id, i]));
      return posts
        .filter((p) => rankMap.has(p.id))
        .sort((a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999));
    }
    return posts.filter(
      (p) =>
        !q ||
        p.text.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.hashtags || []).some((h) => h.toLowerCase().includes(q)),
    );
  }, [posts, q, aiRankedIds]);

  const matchedVideos = matchedPosts.filter((p) => p.type === 'video');

  const runSemanticSearch = async () => {
    if (!queryText.trim()) return;
    setAiBusy(true);
    setAiExplanation('');
    try {
      const candidates = posts.slice(0, 40).map((p) => ({
        id: p.id,
        kind: p.type,
        text: `${p.authorName}: ${p.text} ${(p.hashtags || []).join(' ')}`,
      }));
      const res = await callAISemanticSearch(queryText.trim(), candidates, language);
      setAiRankedIds(res.rankedIds);
      setAiExplanation(res.explanation);
      setTab('posts');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro na pesquisa semântica.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          Descobrir
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Pesquise pessoas, publicações, vídeos, comunidades, hashtags e tendências.
        </p>
      </div>

      {/* Search bar + Semantic AI button */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              if (aiRankedIds) {
                setAiRankedIds(null);
                setAiExplanation('');
              }
            }}
            placeholder={t.common.search}
            className="w-full rounded-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 pl-10 pr-9 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setAiRankedIds(null);
                setAiExplanation('');
              }}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={runSemanticSearch}
          disabled={aiBusy || !queryText.trim()}
          className="btn-crimson inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Sparkles className={`w-3.5 h-3.5 ${aiBusy ? 'animate-spin' : ''}`} />
          <span>{aiBusy ? 'A analisar...' : 'Busca semântica IA'}</span>
        </button>
      </div>

      {aiExplanation && (
        <p className="text-xs text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/8 pb-3">
          <strong className="text-[#dc2626] dark:text-[#f87171]">BussuDjuntu AI:</strong> {aiExplanation}
        </p>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-zinc-200 dark:border-white/8">
        {(['all', 'people', 'posts', 'videos', 'communities'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === k
                ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            {k === 'all' ? 'Tudo' : k === 'people' ? 'Pessoas' : k === 'posts' ? 'Publicações' : k === 'videos' ? 'Vídeos' : 'Comunidades'}
          </button>
        ))}
      </div>

      {/* Hashtag Trends */}
      {hashtags.length > 0 && !q && (tab === 'all' || tab === 'posts') && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-[#dc2626]" />
            Tendências reais
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {hashtags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQueryText(tag)}
                className="card-interactive p-3 rounded-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 text-left"
              >
                <p className="text-sm font-mono font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                  {tag}
                </p>
                <p className="text-[11px] font-mono text-zinc-500 tabular-nums mt-0.5">
                  {count} publicação(ões)
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* People */}
      {(tab === 'all' || tab === 'people') && matchedUsers.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-zinc-500">Pessoas</h2>
          <div className="divide-y divide-zinc-200 dark:divide-white/8 border-y border-zinc-200 dark:border-white/8">
            {matchedUsers.slice(0, 12).map((u) => (
              <button
                key={u.uid}
                type="button"
                onClick={() => onOpenProfile(u.uid)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-100/60 dark:hover:bg-white/[0.02] px-2 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={u.avatarUrl} name={u.displayName} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 inline-flex items-center gap-1 truncate">
                      <span>{u.displayName}</span>
                      {u.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#dc2626]" />}
                    </p>
                    <p className="text-xs font-mono text-zinc-500 truncate">
                      @{u.handle} · {u.followersCount} seguidores
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#dc2626] shrink-0">Ver perfil</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Communities */}
      {(tab === 'all' || tab === 'communities') && matchedCommunities.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-zinc-500">Comunidades</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {matchedCommunities.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8"
              >
                <p className="font-display font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                  {c.name}
                </p>
                <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{c.description}</p>
                <p className="text-[11px] font-mono text-zinc-400 mt-2">
                  {c.category} · {c.membersCount} membro(s)
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Posts / Videos */}
      {(tab === 'all' || tab === 'posts' || tab === 'videos') && (
        <div>
          {(tab === 'videos' ? matchedVideos : matchedPosts).length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {t.common.noResults}
            </p>
          ) : (
            (tab === 'videos' ? matchedVideos : matchedPosts).map((p) => (
              <PostCard
                key={p.id}
                post={p}
                me={me}
                isAdmin={isAdmin}
                isSaved={savedIds.includes(p.id)}
                language={language}
                dataSaver={dataSaver}
                onOpenProfile={onOpenProfile}
                onReport={onReport}
                onHashtagClick={(tag) => setQueryText(tag)}
                onToast={onToast}
                onMutated={onMutated}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
};
