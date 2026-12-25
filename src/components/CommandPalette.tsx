import {
  ArrowRight,
  Bell,
  Compass,
  Gauge,
  Hash,
  Home,
  MessageSquare,
  Moon,
  Radio,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CommunityItem, ThemeMode, UserProfile } from '../types/models';
import { Avatar } from './Avatar';

type NavSection =
  | 'feed'
  | 'discover'
  | 'videos'
  | 'messages'
  | 'communities'
  | 'ai'
  | 'live'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'admin';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
  avatar?: { src?: string; name: string };
  action: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  theme: ThemeMode;
  dataSaver?: boolean;
  users: UserProfile[];
  communities: CommunityItem[];
  trends: Array<[string, number]>;
  onNavigate: (section: NavSection) => void;
  onOpenProfile: (uid: string) => void;
  onSearchTag: (tag: string) => void;
  onToggleTheme: () => void;
  onToggleDataSaver?: () => void;
}

export const CommandPalette: React.FC<Props> = ({
  open,
  onClose,
  isAdmin,
  theme,
  dataSaver = false,
  users,
  communities,
  trends,
  onNavigate,
  onOpenProfile,
  onSearchTag,
  onToggleTheme,
  onToggleDataSaver,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (section: NavSection) => () => {
      onNavigate(section);
      onClose();
    };

    const navItems: CommandItem[] = [
      { id: 'nav-feed', group: 'Navegação', label: 'Feed', subtitle: 'Início e publicações', icon: <Home className="w-4 h-4" />, action: go('feed') },
      { id: 'nav-discover', group: 'Navegação', label: 'Descobrir', subtitle: 'Pesquisar pessoas, vídeos e hashtags', icon: <Compass className="w-4 h-4" />, action: go('discover') },
      { id: 'nav-videos', group: 'Navegação', label: 'Vídeos Curtos', subtitle: 'Feed vertical', icon: <Video className="w-4 h-4" />, action: go('videos') },
      { id: 'nav-messages', group: 'Navegação', label: 'Mensagens', subtitle: 'Conversas privadas e grupos', icon: <MessageSquare className="w-4 h-4" />, action: go('messages') },
      { id: 'nav-communities', group: 'Navegação', label: 'Comunidades', subtitle: 'Grupos e páginas', icon: <Users className="w-4 h-4" />, action: go('communities') },
      { id: 'nav-ai', group: 'Navegação', label: 'BussuDjuntu AI', subtitle: 'Legendas, tradução, resumos e moderação', icon: <Sparkles className="w-4 h-4 text-[#dc2626]" />, action: go('ai') },
      { id: 'nav-live', group: 'Navegação', label: 'Em Direto', subtitle: 'Salas de transmissão', icon: <Radio className="w-4 h-4" />, action: go('live') },
      { id: 'nav-notif', group: 'Navegação', label: 'Notificações', subtitle: 'Atividade recente', icon: <Bell className="w-4 h-4" />, action: go('notifications') },
      { id: 'nav-profile', group: 'Navegação', label: 'Meu Perfil', subtitle: 'Ver publicações e guardados', icon: <UserIcon className="w-4 h-4" />, action: go('profile') },
      { id: 'nav-settings', group: 'Navegação', label: 'Definições', subtitle: 'Privacidade, idioma e sessões', icon: <Settings className="w-4 h-4" />, action: go('settings') },
      ...(isAdmin
        ? [{ id: 'nav-admin', group: 'Navegação', label: 'Administração', subtitle: 'Moderação e estatísticas', icon: <Shield className="w-4 h-4 text-[#dc2626]" />, action: go('admin') }]
        : []),
      {
        id: 'act-theme',
        group: 'Ações rápidas',
        label: theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro',
        icon: theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
      ...(onToggleDataSaver
        ? [
            {
              id: 'act-datasaver',
              group: 'Ações rápidas',
              label: dataSaver ? 'Desativar economia de dados' : 'Ativar economia de dados (poupar mega)',
              icon: <Gauge className="w-4 h-4 text-[#dc2626]" />,
              action: () => {
                onToggleDataSaver();
                onClose();
              },
            },
          ]
        : []),
    ];

    const peopleItems: CommandItem[] = users.slice(0, 12).map((u) => ({
      id: `user-${u.uid}`,
      group: 'Pessoas',
      label: u.displayName,
      subtitle: `@${u.handle}`,
      avatar: { src: u.avatarUrl, name: u.displayName },
      action: () => {
        onOpenProfile(u.uid);
        onClose();
      },
    }));

    const commItems: CommandItem[] = communities.slice(0, 8).map((c) => ({
      id: `comm-${c.id}`,
      group: 'Comunidades',
      label: c.name,
      subtitle: c.category,
      icon: <Users className="w-4 h-4" />,
      action: () => {
        onSearchTag(c.name);
        onClose();
      },
    }));

    const trendItems: CommandItem[] = trends.slice(0, 6).map(([tag, count]) => ({
      id: `tag-${tag}`,
      group: 'Tendências',
      label: tag,
      subtitle: `${count} publicação(ões)`,
      icon: <Hash className="w-4 h-4 text-[#dc2626]" />,
      action: () => {
        onSearchTag(tag);
        onClose();
      },
    }));

    const all = [...navItems, ...peopleItems, ...trendItems, ...commItems];
    if (!q) return all.slice(0, 14);
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || (i.subtitle || '').toLowerCase().includes(q),
    );
  }, [query, isAdmin, theme, dataSaver, users, communities, trends, onNavigate, onOpenProfile, onSearchTag, onToggleTheme, onToggleDataSaver, onClose]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (items.length === 0 ? 0 : (i + 1) % items.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (items.length === 0 ? 0 : (i - 1 + items.length) % items.length));
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/65 backdrop-blur-sm animate-backdrop-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pesquisa rápida"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 shadow-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200 dark:border-white/8">
          <Search className="w-4 h-4 text-[#dc2626] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Saltar para secção, pessoa, comunidade ou #hashtag..."
            className="flex-1 bg-transparent text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-zinc-500">Sem resultados rápidos para &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                onClick={() => {
                  onSearchTag(query.trim());
                  onClose();
                }}
                className="text-xs font-semibold text-[#dc2626] hover:underline"
              >
                Pesquisar em Descobrir
              </button>
            </div>
          ) : (
            items.map((item, idx) => {
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroup = item.group !== prevGroup;
              const selected = idx === activeIdx;
              return (
                <React.Fragment key={item.id}>
                  {showGroup && (
                    <p className="px-3 pt-2.5 pb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={item.action}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                      selected
                        ? 'bg-[#dc2626]/10 text-zinc-950 dark:text-white'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.avatar ? (
                        <Avatar src={item.avatar.src} name={item.avatar.name} size="xs" />
                      ) : (
                        <span className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-white/6 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shrink-0">
                          {item.icon}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{item.label}</p>
                        {item.subtitle && (
                          <p className="text-[11px] text-zinc-500 truncate">{item.subtitle}</p>
                        )}
                      </div>
                    </div>
                    {selected && <ArrowRight className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-white/8 flex items-center justify-between text-[11px] text-zinc-500">
          <span>Use ↑ ↓ para navegar e Enter para abrir</span>
          <span className="font-mono">Esc</span>
        </div>
      </div>
    </div>
  );
};
