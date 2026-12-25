import {
  BadgeCheck,
  Ban,
  Camera,
  Globe,
  MapPin,
  MessageSquare,
  X,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { isValidSafeUrl, uploadMediaFile } from '../lib/firebase';
import { getT } from '../lib/i18n';
import {
  startOrGetDirectConversation,
  toggleBlockUser,
  toggleFollow,
  updateUserProfile,
} from '../lib/socialApi';
import type { AccountType, Language, PostItem, UserProfile } from '../types/models';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';

interface Props {
  profile: UserProfile;
  me: UserProfile;
  isAdmin: boolean;
  isFollowing: boolean;
  isBlocked: boolean;
  posts: PostItem[];
  savedIds: string[];
  language: Language;
  dataSaver?: boolean;
  onBack?: () => void;
  onOpenMessage: (convId: string) => void;
  onOpenProfile: (uid: string) => void;
  onReport: (post: PostItem) => void;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

export const ProfileView: React.FC<Props> = ({
  profile,
  me,
  isAdmin,
  isFollowing,
  isBlocked,
  posts,
  savedIds,
  language,
  dataSaver = false,
  onOpenMessage,
  onOpenProfile,
  onReport,
  onToast,
  onMutated,
}) => {
  const t = getT(language);
  const isMe = profile.uid === me.uid;
  const [tab, setTab] = useState<'posts' | 'media' | 'saved'>('posts');
  const [editing, setEditing] = useState(false);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio || '');
  const [location, setLocation] = useState(profile.location || '');
  const [website, setWebsite] = useState(profile.website || '');
  const [accountType, setAccountType] = useState<AccountType>(profile.accountType);
  const [privacy, setPrivacy] = useState<'public' | 'followers'>(profile.privacy);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(profile.coverUrl || '');
  const [saving, setSaving] = useState(false);

  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const userPosts = posts.filter((p) => p.authorUid === profile.uid);
  const mediaPosts = userPosts.filter((p) => p.mediaUrls.length > 0);
  const savedPosts = posts.filter((p) => savedIds.includes(p.id));
  const displayed = tab === 'posts' ? userPosts : tab === 'media' ? mediaPosts : savedPosts;

  const totalReactions = userPosts.reduce((acc, p) => acc + (p.likesCount || 0), 0);
  const totalComments = userPosts.reduce((acc, p) => acc + (p.commentsCount || 0), 0);
  const totalReposts = userPosts.reduce((acc, p) => acc + (p.repostsCount || 0), 0);
  const totalShares = userPosts.reduce((acc, p) => acc + (p.sharesCount || 0), 0);

  const handleUpload = async (file: File | undefined, kind: 'avatar' | 'cover') => {
    if (!file) return;
    try {
      const up = await uploadMediaFile(file, dataSaver);
      if (kind === 'avatar') setAvatarUrl(up.url);
      else setCoverUrl(up.url);
      onToast('Imagem carregada.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro no carregamento.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile(me.uid, {
        displayName,
        handle,
        bio,
        location,
        website,
        accountType,
        privacy,
        avatarUrl,
        coverUrl,
      });
      setEditing(false);
      onMutated();
      onToast('Perfil atualizado.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleFollowToggle = async () => {
    try {
      await toggleFollow(me, profile, isFollowing);
      onMutated();
      onToast(isFollowing ? 'Deixou de seguir.' : `A seguir ${profile.displayName}.`);
    } catch {
      onToast('Erro ao atualizar seguidor.');
    }
  };

  const handleBlockToggle = async () => {
    try {
      await toggleBlockUser(me.uid, profile, isBlocked);
      onMutated();
      onToast(isBlocked ? 'Utilizador desbloqueado.' : 'Utilizador bloqueado.');
    } catch {
      onToast('Erro ao atualizar bloqueio.');
    }
  };

  const handleMessage = async () => {
    try {
      const convId = await startOrGetDirectConversation(me, profile);
      onOpenMessage(convId);
    } catch {
      onToast('Erro ao iniciar conversa.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8">
        {/* Cover */}
        <div className="relative h-40 sm:h-52 bg-zinc-900 overflow-hidden">
          {isValidSafeUrl(profile.coverUrl) ? (
            <img
              src={profile.coverUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src="/src/assets/images/brand_emblem_banner_1798123744697.jpg"
              alt="Capa BussuDjuntu"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        {/* Profile Info */}
        <div className="px-5 pb-6">
          <div className="-mt-12 relative z-10 flex flex-wrap items-end justify-between gap-4">
            <div className="rounded-full ring-4 ring-white dark:ring-[#121215]">
              <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isMe ? (
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName(profile.displayName);
                    setHandle(profile.handle);
                    setBio(profile.bio || '');
                    setLocation(profile.location || '');
                    setWebsite(profile.website || '');
                    setAccountType(profile.accountType);
                    setPrivacy(profile.privacy);
                    setAvatarUrl(profile.avatarUrl || '');
                    setCoverUrl(profile.coverUrl || '');
                    setEditing(true);
                  }}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/15 text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5"
                >
                  Editar perfil
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleFollowToggle}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      isFollowing
                        ? 'border border-zinc-200 dark:border-white/15 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5'
                        : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                    }`}
                  >
                    {isFollowing ? t.common.following : t.common.follow}
                  </button>
                  <button
                    type="button"
                    onClick={handleMessage}
                    className="p-2 rounded-lg border border-zinc-200 dark:border-white/15 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
                    aria-label="Enviar mensagem"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleBlockToggle}
                    className={`p-2 rounded-lg border transition-colors ${
                      isBlocked
                        ? 'border-[#dc2626] text-[#dc2626]'
                        : 'border-zinc-200 dark:border-white/15 text-zinc-500 hover:text-[#dc2626]'
                    }`}
                    aria-label={isBlocked ? 'Desbloquear' : 'Bloquear'}
                    title={isBlocked ? 'Desbloquear' : 'Bloquear'}
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                {profile.displayName}
              </h1>
              {profile.isVerified && (
                <BadgeCheck className="w-5 h-5 text-[#dc2626]" aria-label={t.common.verified} />
              )}
              {profile.accountType !== 'personal' && (
                <span className="text-xs text-[#dc2626] dark:text-[#f87171] font-medium">
                  · {profile.accountType === 'creator' ? 'Criador' : 'Empresa'}
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
              @{profile.handle} · {profile.privacy === 'public' ? 'Perfil público' : 'Apenas seguidores'}
              {profile.isSuspended ? ' · Suspenso' : ''}
            </p>
            {profile.bio && (
              <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-2xl">
                {profile.bio}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </span>
              )}
              {profile.website && isValidSafeUrl(profile.website) && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#dc2626] dark:text-[#f87171] hover:underline"
                >
                  <Globe className="w-3.5 h-3.5" />
                  {profile.website.replace(/^https?:\/\//, '')}
                </a>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-zinc-200 dark:border-white/8 flex items-center gap-6 text-sm font-mono tabular-nums">
              <span>
                <strong className="text-zinc-950 dark:text-white">{profile.postsCount}</strong>{' '}
                <span className="font-sans text-xs text-zinc-500">publicações</span>
              </span>
              <span>
                <strong className="text-zinc-950 dark:text-white">{profile.followersCount}</strong>{' '}
                <span className="font-sans text-xs text-zinc-500">seguidores</span>
              </span>
              <span>
                <strong className="text-zinc-950 dark:text-white">{profile.followingCount}</strong>{' '}
                <span className="font-sans text-xs text-zinc-500">a seguir</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Real creator engagement strip (own profile or creator/business accounts) */}
      {(isMe || profile.accountType !== 'personal') && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-card-in">
          {[
            { label: 'Reações', value: totalReactions },
            { label: 'Comentários', value: totalComments },
            { label: 'Repostagens', value: totalReposts },
            { label: 'Partilhas', value: totalShares },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 p-3.5"
            >
              <p className="text-[11px] text-zinc-500">{stat.label}</p>
              <p className="mt-1 font-mono text-xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200 dark:border-white/8">
        {(['posts', 'media', ...(isMe ? ['saved'] : [])] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k as 'posts' | 'media' | 'saved')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === k
                ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            {k === 'posts' ? 'Publicações' : k === 'media' ? 'Multimédia' : 'Guardados'}
          </button>
        ))}
      </div>

      <div>
        {displayed.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Nenhum conteúdo nesta secção ainda.
          </div>
        ) : (
          displayed.map((p) => (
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
              onToast={onToast}
              onMutated={onMutated}
            />
          ))
        )}
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm animate-backdrop-in">
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 p-6 animate-modal-in">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                Editar perfil
              </h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={avatarInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0], 'avatar')}
                />
                <input
                  ref={coverInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0], 'cover')}
                />
                <button
                  type="button"
                  onClick={() => avatarInput.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  <Camera className="w-3.5 h-3.5 text-[#dc2626]" />
                  <span>Foto de perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => coverInput.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  <Camera className="w-3.5 h-3.5 text-[#dc2626]" />
                  <span>Imagem de capa</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Nome</label>
                  <input
                    required
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">@handle</label>
                  <input
                    required
                    maxLength={24}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm font-mono text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Biografia</label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 resize-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Localização</label>
                  <input
                    maxLength={80}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Website</label>
                  <input
                    maxLength={200}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://"
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Tipo de conta</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="personal">Pessoal</option>
                    <option value="creator">Criador profissional</option>
                    <option value="business">Página empresarial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Privacidade</label>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as 'public' | 'followers')}
                    className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="public">Público</option>
                    <option value="followers">Apenas seguidores</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c] disabled:opacity-50"
                >
                  {saving ? 'A guardar...' : 'Guardar alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
