import { Globe, Lock, Pin, Plus, Shield, Users, X } from 'lucide-react';
import React, { useState } from 'react';
import { isValidSafeUrl, uploadMediaFile } from '../lib/firebase';
import {
  createCommunity,
  joinOrLeaveCommunity,
  listCommunityMembers,
  togglePinCommunityPost,
  updateCommunityMemberRole,
} from '../lib/socialApi';
import type { CommunityItem, CommunityMember, Language, PostItem, UserProfile } from '../types/models';
import { PostComposer } from './PostComposer';

interface Props {
  me: UserProfile;
  communities: CommunityItem[];
  memberCommunityIds: string[];
  posts: PostItem[];
  language: Language;
  dataSaver?: boolean;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

const CATEGORIES = ['Todas', 'Cultura', 'Tecnologia', 'Negócios', 'Música', 'Desporto', 'Educação', 'Diáspora'];

export const CommunitiesView: React.FC<Props> = ({
  me,
  communities,
  memberCommunityIds,
  posts,
  language,
  dataSaver = false,
  onToast,
  onMutated,
}) => {
  const [category, setCategory] = useState('Todas');
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<CommunityItem | null>(null);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [showModPanel, setShowModPanel] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [newCategory, setNewCategory] = useState('Cultura');
  const [kind, setKind] = useState<'group' | 'page'>('group');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered =
    category === 'Todas' ? communities : communities.filter((c) => c.category === category);

  const handleOpenCommunity = async (c: CommunityItem) => {
    setSelected(c);
    setShowModPanel(false);
    try {
      const list = await listCommunityMembers(c.id);
      setMembers(list);
    } catch {
      setMembers([]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      let coverUrl = '';
      if (coverFile) {
        const up = await uploadMediaFile(coverFile, dataSaver);
        coverUrl = up.url;
      }
      await createCommunity({
        creator: me,
        name,
        description,
        category: newCategory,
        kind,
        visibility,
        coverUrl,
      });
      setName('');
      setDescription('');
      setCoverFile(null);
      setShowCreate(false);
      onMutated();
      onToast(`${kind === 'group' ? 'Grupo' : 'Página'} criado com sucesso.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao criar comunidade.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleJoin = async (c: CommunityItem) => {
    const isMember = memberCommunityIds.includes(c.id);
    try {
      await joinOrLeaveCommunity(c, me, isMember);
      onMutated();
      onToast(isMember ? `Saiu de ${c.name}.` : `Agora participa em ${c.name}.`);
    } catch {
      onToast(c.visibility === 'private' ? 'Este grupo é privado.' : 'Erro ao atualizar participação.');
    }
  };

  const handlePinPost = async (comm: CommunityItem, postId: string) => {
    const nextPin = comm.pinnedPostId === postId ? '' : postId;
    try {
      await togglePinCommunityPost(comm.id, nextPin);
      setSelected({ ...comm, pinnedPostId: nextPin });
      onMutated();
      onToast(nextPin ? 'Publicação fixada no topo.' : 'Publicação desafixada.');
    } catch {
      onToast('Sem permissão para fixar publicações.');
    }
  };

  const handleChangeMemberRole = async (
    comm: CommunityItem,
    member: CommunityMember,
    role: CommunityMember['role'],
  ) => {
    try {
      await updateCommunityMemberRole(comm.id, member.uid, role);
      setMembers((prev) => prev.map((m) => (m.uid === member.uid ? { ...m, role } : m)));
      onToast(`Cargo de ${member.displayName} atualizado para ${role}.`);
    } catch {
      onToast('Sem permissão para alterar cargo.');
    }
  };

  if (selected) {
    const isMember = memberCommunityIds.includes(selected.id);
    const liveSelected = communities.find((c) => c.id === selected.id) || selected;
    const isManager =
      liveSelected.creatorUid === me.uid || me.role === 'admin';
    const rawCommPosts = posts.filter((p) => p.communityId === liveSelected.id);
    const pinnedPost = liveSelected.pinnedPostId
      ? rawCommPosts.find((p) => p.id === liveSelected.pinnedPostId)
      : undefined;
    const commPosts = pinnedPost
      ? [pinnedPost, ...rawCommPosts.filter((p) => p.id !== pinnedPost.id)]
      : rawCommPosts;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="text-xs font-medium text-[#dc2626] hover:underline"
        >
          ← Voltar para comunidades
        </button>

        <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8">
          <div className="h-44 relative bg-zinc-900">
            <img
              src={
                isValidSafeUrl(liveSelected.coverUrl)
                  ? liveSelected.coverUrl
                  : liveSelected.category === 'Tecnologia'
                    ? '/src/assets/images/community_tech_gb_1798123745599.jpg'
                    : '/src/assets/images/community_culture_gb_1798123744122.jpg'
              }
              alt={liveSelected.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-300 font-mono">
                  {liveSelected.kind === 'page' ? 'Página' : 'Grupo'} · {liveSelected.category} ·{' '}
                  {liveSelected.visibility === 'public' ? 'Público' : 'Privado'}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">{liveSelected.name}</h1>
              </div>
              <div className="flex items-center gap-2">
                {isManager && (
                  <button
                    type="button"
                    onClick={() => setShowModPanel((s) => !s)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                      showModPanel ? 'bg-[#dc2626] text-white' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Moderação</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleToggleJoin(liveSelected)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                    isMember ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                  }`}
                >
                  {isMember ? 'Participante' : 'Participar'}
                </button>
              </div>
            </div>
          </div>
          <div className="p-5 space-y-3">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">{liveSelected.description}</p>
            <p className="text-xs font-mono text-zinc-500 tabular-nums">
              {liveSelected.membersCount} membro(s) · {commPosts.length} publicação(ões)
            </p>
            {members.length > 0 && !showModPanel && (
              <div className="pt-3 border-t border-zinc-200 dark:border-white/8 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                {members.slice(0, 8).map((m) => (
                  <span key={m.uid}>
                    {m.displayName}{' '}
                    {m.role !== 'member' && (
                      <strong className="text-[#dc2626] dark:text-[#f87171]">({m.role})</strong>
                    )}
                  </span>
                ))}
              </div>
            )}

            {/* Community Moderation Panel for Creator / Admin */}
            {showModPanel && isManager && (
              <div className="mt-3 pt-4 border-t border-zinc-200 dark:border-white/8 space-y-3 animate-card-in">
                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#dc2626]" />
                  Gestão de membros e moderadores
                </p>
                {members.length === 0 ? (
                  <p className="text-xs text-zinc-500">Sem membros carregados.</p>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-white/5">
                    {members.map((m) => (
                      <div key={m.uid} className="py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {m.displayName}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-400">@{m.handle}</p>
                        </div>
                        <select
                          aria-label={`Cargo de ${m.displayName}`}
                          value={m.role}
                          disabled={m.uid === liveSelected.creatorUid}
                          onChange={(e) =>
                            void handleChangeMemberRole(
                              liveSelected,
                              m,
                              e.target.value as CommunityMember['role'],
                            )
                          }
                          className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-2 py-1 text-[11px] text-zinc-800 dark:text-zinc-200 disabled:opacity-60"
                        >
                          <option value="member">Membro</option>
                          <option value="moderator">Moderador</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <PostComposer
          me={me}
          communities={communities}
          language={language}
          dataSaver={dataSaver}
          defaultCommunityId={liveSelected.id}
          onCreated={onMutated}
          onToast={onToast}
        />

        <div className="space-y-4">
          {commPosts.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-8">
              Sem publicações neste espaço ainda.
            </p>
          ) : (
            commPosts.map((p) => {
              const isPinned = liveSelected.pinnedPostId === p.id;
              return (
                <div
                  key={p.id}
                  className={`p-4 rounded-xl bg-white dark:bg-[#121215] border ${
                    isPinned
                      ? 'border-[#dc2626]/50'
                      : 'border-zinc-200 dark:border-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {isPinned && (
                        <span className="inline-flex items-center gap-1 mr-2 text-[#dc2626] dark:text-[#f87171]">
                          <Pin className="w-3 h-3" />
                          Fixada
                        </span>
                      )}
                      {p.authorName}{' '}
                      <span className="font-mono font-normal text-zinc-400">@{p.authorHandle}</span>
                    </p>
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => void handlePinPost(liveSelected, p.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          isPinned
                            ? 'bg-[#dc2626]/12 text-[#dc2626]'
                            : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5'
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                        <span>{isPinned ? 'Desafixar' : 'Fixar'}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                    {p.text}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
            Comunidades & Páginas
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Grupos públicos, privados, publicações fixadas e moderação por cargo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Criar comunidade</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              category === cat
                ? 'bg-[#dc2626] text-white'
                : 'bg-zinc-100 dark:bg-[#121215] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/8 bg-white dark:bg-[#121215]">
            <img
              src="/src/assets/images/community_culture_gb_1798123744122.jpg"
              alt="Cultura e música"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-40 object-cover"
            />
            <div className="p-4">
              <p className="font-display font-semibold text-zinc-950 dark:text-zinc-50">
                Espaço Cultura & Música
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Crie o primeiro grupo público ou página cultural do ecossistema Bussu.
              </p>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/8 bg-white dark:bg-[#121215]">
            <img
              src="/src/assets/images/community_tech_gb_1798123745599.jpg"
              alt="Tecnologia e inovação"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-40 object-cover"
            />
            <div className="p-4">
              <p className="font-display font-semibold text-zinc-950 dark:text-zinc-50">
                Espaço Tecnologia & Negócios
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Reúna programadores, empreendedores e projetos digitais da Guiné-Bissau.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((c) => {
            const isMember = memberCommunityIds.includes(c.id);
            return (
              <div
                key={c.id}
                className="card-interactive rounded-2xl overflow-hidden bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 flex flex-col group"
              >
                <div className="h-32 relative bg-zinc-900 cursor-pointer overflow-hidden" onClick={() => handleOpenCommunity(c)}>
                  <img
                    src={
                      isValidSafeUrl(c.coverUrl)
                        ? c.coverUrl
                        : c.category === 'Tecnologia'
                          ? '/src/assets/images/community_tech_gb_1798123745599.jpg'
                          : '/src/assets/images/community_culture_gb_1798123744122.jpg'
                    }
                    alt={c.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      {c.visibility === 'private' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                      <span>{c.kind === 'page' ? 'Página' : 'Grupo'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{c.membersCount}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenCommunity(c)}
                      className="mt-1 font-display text-base font-bold text-zinc-950 dark:text-zinc-50 hover:underline text-left"
                    >
                      {c.name}
                    </button>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                      {c.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => handleOpenCommunity(c)}
                      className="flex-1 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
                    >
                      Abrir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleJoin(c)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                        isMember
                          ? 'bg-zinc-100 dark:bg-white/10 text-zinc-800 dark:text-zinc-200'
                          : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                      }`}
                    >
                      {isMember ? 'Sair' : 'Participar'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-backdrop-in">
          <form
            onSubmit={handleCreate}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 p-6 space-y-4 animate-modal-in"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#dc2626]" />
                Nova comunidade
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do grupo ou página"
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            />
            <textarea
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição e objetivos..."
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 resize-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as 'group' | 'page')}
                className="rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-2 py-2 text-xs text-zinc-800 dark:text-zinc-200"
              >
                <option value="group">Grupo</option>
                <option value="page">Página</option>
              </select>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                className="rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-2 py-2 text-xs text-zinc-800 dark:text-zinc-200"
              >
                <option value="public">Público</option>
                <option value="private">Privado</option>
              </select>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-2 py-2 text-xs text-zinc-800 dark:text-zinc-200"
              >
                {CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              className="text-xs text-zinc-500"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-lg text-xs text-zinc-500"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="px-5 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c] disabled:opacity-50"
              >
                {saving ? 'A criar...' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
