import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowUp,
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
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminView } from './components/AdminView';
import { AIStudioView } from './components/AIStudioView';
import { Avatar } from './components/Avatar';
import { BussuLogo } from './components/BussuLogo';
import { CommandPalette } from './components/CommandPalette';
import { CommunitiesView } from './components/CommunitiesView';
import { DiscoverView } from './components/DiscoverView';
import { LandingAuth } from './components/LandingAuth';
import { LiveView } from './components/LiveView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { PostCard } from './components/PostCard';
import { PostComposer } from './components/PostComposer';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportModal } from './components/ReportModal';
import { SettingsView } from './components/SettingsView';
import { StoriesBar } from './components/StoriesBar';
import { VideosView } from './components/VideosView';
import { useDataSaver } from './hooks/useDataSaver';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  logOut,
  OperationType,
  signInWithGoogle,
} from './lib/firebase';
import { getT } from './lib/i18n';
import { showBrowserNotification } from './lib/notifications';
import {
  ensureUserProfile,
  fetchAllLiveRooms,
  getMyFollowingUids,
  listBlocks,
  listSavedPostIds,
  listUsers,
  toggleFollow,
  updateUserProfile,
} from './lib/socialApi';
import { wsClient } from './lib/wsClient';
import type {
  CommunityItem,
  ConversationItem,
  Language,
  LiveRoomItem,
  NavSection,
  NotificationItem,
  PostItem,
  StoryItem,
  ThemeMode,
  UserProfile,
} from './types/models';

export default function App() {
  const isOnline = useOnlineStatus();
  const { dataSaver, toggleDataSaver, networkLabel } = useDataSaver();

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('bussu_theme') as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return (localStorage.getItem('bussu_lang') as Language) || 'pt';
    } catch {
      return 'pt';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [me, setMe] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [section, setSection] = useState<NavSection>('feed');
  const [feedMode, setFeedMode] = useState<'chronological' | 'personalized' | 'saved'>('chronological');
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Live collections (start with 20 posts to minimize mobile data usage)
  const [postLimit, setPostLimit] = useState(20);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoomItem[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [memberCommunityIds, setMemberCommunityIds] = useState<string[]>([]);
  const [onlineUids, setOnlineUids] = useState<string[]>([]);

  const [reportTarget, setReportTarget] = useState<PostItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const t = getT(language);
  const isAdmin = Boolean(
    fbUser?.emailVerified && (fbUser.email === ADMIN_EMAIL || me?.role === 'admin'),
  );

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#09090b' : '#fafafb');
    try {
      localStorage.setItem('bussu_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('bussu_lang', language);
    } catch {
      // ignore
    }
    document.documentElement.lang = language === 'gcr' ? 'pt' : language;
  }, [language]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Show floating scroll-to-top button on long feeds
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 480);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(user, language, theme);
          setMe(profile);
          wsClient.start();
        } catch (err) {
          console.error('Failed to sync profile:', err);
          setAuthError('Não foi possível sincronizar o perfil.');
        }
      } else {
        setMe(null);
        wsClient.stop();
        setPosts([]);
        setStories([]);
        setCommunities([]);
        setConversations([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return () => {
      unsub();
      wsClient.stop();
    };
  }, []);

  // WebSocket presence listener
  useEffect(() => {
    const unsub = wsClient.subscribe((msg) => {
      if (msg.type === 'auth:ok' || msg.type === 'presence:update') {
        const list = (msg.payload?.onlineUids as string[]) || [];
        setOnlineUids(list);
      } else if (msg.type === 'notification:new') {
        const text = String(msg.payload?.text || '');
        if (text) {
          showToast(text);
          showBrowserNotification('BussuDjuntu', text);
        }
      }
    });
    return unsub;
  }, [showToast]);

  const refreshSecondaryData = useCallback(async () => {
    if (!fbUser) return;
    try {
      const [uList, fList, bList, sList, rList] = await Promise.all([
        listUsers(60),
        getMyFollowingUids(fbUser.uid),
        listBlocks(fbUser.uid),
        listSavedPostIds(fbUser.uid),
        fetchAllLiveRooms(),
      ]);
      setUsers(uList);
      setFollowingUids(fList);
      setBlockedUids(bList.map((b) => b.blockedUid));
      setSavedIds(sList);
      setLiveRooms(rList);
      const mine = uList.find((u) => u.uid === fbUser.uid);
      if (mine) setMe(mine);
    } catch {
      // handled gracefully
    }
  }, [fbUser]);

  // Separate paginated posts listener so bumping postLimit never re-subscribes other collections
  useEffect(() => {
    if (!authReady || !fbUser) return;
    const postsQuery = query(
      collection(db, 'posts'),
      where('status', '==', 'published'),
      limit(postLimit),
    );
    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PostItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts'),
    );
    return () => unsubPosts();
  }, [authReady, fbUser, postLimit]);

  // Live Firestore subscriptions once signed in
  useEffect(() => {
    if (!authReady || !fbUser) return;
    void refreshSecondaryData();

    const storiesQuery = query(collection(db, 'stories'), orderBy('createdAt', 'desc'), limit(40));
    const unsubStories = onSnapshot(
      storiesQuery,
      (snap) => {
        setStories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryItem, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stories'),
    );

    const commQuery = query(collection(db, 'communities'), orderBy('createdAt', 'desc'), limit(40));
    const unsubComm = onSnapshot(
      commQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityItem, 'id'>) }));
        setCommunities(list);
        setMemberCommunityIds(list.filter((c) => c.creatorUid === fbUser.uid).map((c) => c.id));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'communities'),
    );

    const convQuery = query(
      collection(db, 'conversations'),
      where('memberUids', 'array-contains', fbUser.uid),
      limit(30),
    );
    const unsubConv = onSnapshot(
      convQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationItem, 'id'>) }))
          .sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
        setConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );

    const notifQuery = query(
      collection(db, 'users', fbUser.uid, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const unsubNotif = onSnapshot(
      notifQuery,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${fbUser.uid}/notifications`),
    );

    return () => {
      unsubStories();
      unsubComm();
      unsubConv();
      unsubNotif();
    };
  }, [authReady, fbUser, refreshSecondaryData]);

  const usersMap = useMemo(() => {
    const m: Record<string, UserProfile> = {};
    for (const u of users) m[u.uid] = u;
    return m;
  }, [users]);

  const visiblePosts = useMemo(() => {
    const unblocked = posts.filter((p) => !blockedUids.includes(p.authorUid));
    if (feedMode === 'saved') {
      return unblocked.filter((p) => savedIds.includes(p.id));
    }
    if (feedMode === 'personalized') {
      return [...unblocked].sort((a, b) => {
        const scoreA =
          (followingUids.includes(a.authorUid) ? 5 : 0) +
          a.likesCount * 2 +
          a.commentsCount * 3 +
          a.repostsCount * 2;
        const scoreB =
          (followingUids.includes(b.authorUid) ? 5 : 0) +
          b.likesCount * 2 +
          b.commentsCount * 3 +
          b.repostsCount * 2;
        return scoreB - scoreA;
      });
    }
    return unblocked;
  }, [posts, blockedUids, feedMode, followingUids, savedIds]);

  const videos = useMemo(
    () => visiblePosts.filter((p) => p.type === 'video'),
    [visiblePosts],
  );

  const trends = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of posts) {
      for (const h of p.hashtags || []) map.set(h, (map.get(h) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [posts]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Falha na autenticação Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (me) void updateUserProfile(me.uid, { theme: next }).catch(() => {});
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    if (me) void updateUserProfile(me.uid, { language: lang }).catch(() => {});
  };

  const openProfile = (uid: string) => {
    setSelectedProfileUid(uid);
    setSection('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fafafb] dark:bg-[#09090b]">
        <BussuLogo size={36} showWordmark />
      </div>
    );
  }

  if (!fbUser || !me) {
    return (
      <LandingAuth
        language={language}
        theme={theme}
        loading={authLoading}
        error={authError}
        onLanguageChange={handleLanguageChange}
        onToggleTheme={handleToggleTheme}
        onSignIn={handleSignIn}
      />
    );
  }

  const navItems: Array<{ id: NavSection; label: string; icon: React.FC<{ className?: string }>; badge?: number }> = [
    { id: 'feed', label: t.nav.feed, icon: Home },
    { id: 'discover', label: t.nav.discover, icon: Compass },
    { id: 'videos', label: t.nav.videos, icon: Video },
    { id: 'messages', label: t.nav.messages, icon: MessageSquare },
    { id: 'communities', label: t.nav.communities, icon: Users },
    { id: 'ai', label: t.nav.ai, icon: Sparkles },
    { id: 'live', label: t.nav.live, icon: Radio },
    { id: 'notifications', label: t.nav.notifications, icon: Bell, badge: unreadCount },
    { id: 'profile', label: t.nav.profile, icon: UserIcon },
    { id: 'settings', label: t.nav.settings, icon: Settings },
    ...(isAdmin ? [{ id: 'admin' as NavSection, label: t.nav.admin, icon: Shield }] : []),
  ];

  const activeProfile =
    (selectedProfileUid && usersMap[selectedProfileUid]) || me;

  return (
    <div className="min-h-screen bg-[#f8f8fa] dark:bg-[#08080a] bussu-ambient-bg text-zinc-950 dark:text-zinc-50 flex flex-col">
      {/* Mobile Compact Sticky Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bussu-glass border-b border-zinc-200 dark:border-white/8 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setSection('feed')} className="shrink-0">
          <BussuLogo size={24} showWordmark />
        </button>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Pesquisa rápida"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              toggleDataSaver();
              showToast(!dataSaver ? 'Economia de dados ativada.' : 'Economia de dados desativada.');
            }}
            aria-label={t.common.dataSaver}
            title={dataSaver ? t.common.dataSaverOn : t.common.dataSaverOff}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-white/5 ${
              dataSaver ? 'text-emerald-500' : 'text-zinc-600 dark:text-zinc-300'
            }`}
          >
            <Gauge className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSection('ai')}
            aria-label={t.nav.ai}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <Sparkles className="w-4 h-4 text-[#dc2626]" />
          </button>
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Tema"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSection('notifications')}
            aria-label={t.nav.notifications}
            className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#dc2626]" />
            )}
          </button>
        </div>
      </header>

      {/* Main 3-column Desktop Grid */}
      <div className="flex-1 max-w-[1400px] w-full mx-auto grid grid-cols-1 lg:grid-cols-[240px_1fr] xl:grid-cols-[240px_1fr_300px]">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex flex-col sticky top-0 h-screen border-r border-zinc-200 dark:border-white/8 px-4 py-5 justify-between overflow-y-auto">
          <div className="space-y-6">
            <button type="button" onClick={() => setSection('feed')} className="px-2 block">
              <BussuLogo size={28} showWordmark />
            </button>

            <nav className="space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'profile') setSelectedProfileUid(me.uid);
                      setSection(item.id);
                    }}
                    className={`btn-press w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-sm transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#dc2626]/12 text-[#dc2626] dark:text-[#f87171] font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-950 dark:hover:text-white font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="font-mono text-[11px] font-semibold text-[#dc2626] tabular-nums">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-white/8">
            <PWAInstallButton label={t.common.installApp} />
            <button
              type="button"
              onClick={() => {
                toggleDataSaver();
                showToast(!dataSaver ? 'Economia de dados ativada.' : 'Economia de dados desativada.');
              }}
              className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-xs font-medium transition-colors border ${
                dataSaver
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Gauge className="w-3.5 h-3.5" />
                <span>{t.common.dataSaver}</span>
              </span>
              <span className="font-mono text-[10px]">{dataSaver ? 'ON' : 'OFF'}</span>
            </button>
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={handleToggleTheme}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span>
              </button>
              <select
                aria-label="Idioma"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as Language)}
                className="bg-transparent text-xs font-mono text-zinc-500 focus:outline-none cursor-pointer"
              >
                <option value="pt" className="bg-white dark:bg-zinc-900">PT</option>
                <option value="gcr" className="bg-white dark:bg-zinc-900">GCR</option>
                <option value="fr" className="bg-white dark:bg-zinc-900">FR</option>
                <option value="en" className="bg-white dark:bg-zinc-900">EN</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => openProfile(me.uid)}
              className="w-full p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-2.5 text-left"
            >
              <Avatar src={me.avatarUrl} name={me.displayName} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                  {me.displayName}
                </p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">@{me.handle}</p>
              </div>
            </button>
          </div>
        </aside>

        {/* Center Main Content */}
        <main key={section} className="px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-12 w-full max-w-3xl mx-auto animate-view-enter">
          {section === 'feed' && (
            <div className="space-y-6">
              <StoriesBar
                stories={stories}
                me={me}
                usersMap={usersMap}
                language={language}
                dataSaver={dataSaver}
                onToast={showToast}
                onStoryCreated={() => {}}
              />

              <PostComposer
                me={me}
                communities={communities}
                users={users}
                language={language}
                dataSaver={dataSaver}
                onCreated={() => void refreshSecondaryData()}
                onToast={showToast}
              />

              {/* Feed Mode Tabs */}
              <div className="flex items-center gap-1 border-b border-zinc-200 dark:border-white/8 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setFeedMode('chronological')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    feedMode === 'chronological'
                      ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {t.feed.chronological}
                </button>
                <button
                  type="button"
                  onClick={() => setFeedMode('personalized')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    feedMode === 'personalized'
                      ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {t.feed.personalized}
                </button>
                <button
                  type="button"
                  onClick={() => setFeedMode('saved')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    feedMode === 'saved'
                      ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  Guardados{savedIds.length > 0 ? ` (${savedIds.length})` : ''}
                </button>
              </div>

              <div>
                {visiblePosts.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {t.feed.emptyTitle}
                    </h2>
                    <p className="text-sm text-zinc-500 max-w-md mx-auto">
                      {t.feed.emptySubtitle}
                    </p>
                  </div>
                ) : (
                  visiblePosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      me={me}
                      isAdmin={isAdmin}
                      isSaved={savedIds.includes(post.id)}
                      language={language}
                      dataSaver={dataSaver}
                      onOpenProfile={openProfile}
                      onReport={(p) => setReportTarget(p)}
                      onHashtagClick={(tag) => {
                        setDiscoverQuery(tag);
                        setSection('discover');
                      }}
                      onToast={showToast}
                      onMutated={() => void refreshSecondaryData()}
                    />
                  ))
                )}
                {feedMode !== 'saved' && posts.length >= postLimit && (
                  <div className="pt-6 text-center">
                    <button
                      type="button"
                      onClick={() => setPostLimit((prev) => prev + 20)}
                      className="btn-press px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-white/12 bg-white dark:bg-[#111114] text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#dc2626] hover:text-[#dc2626]"
                    >
                      {t.feed.loadMore}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'discover' && (
            <DiscoverView
              key={discoverQuery}
              me={me}
              isAdmin={isAdmin}
              users={users}
              posts={visiblePosts}
              communities={communities}
              savedIds={savedIds}
              followingUids={followingUids}
              language={language}
              dataSaver={dataSaver}
              initialQuery={discoverQuery}
              onOpenProfile={openProfile}
              onReport={(p) => setReportTarget(p)}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'videos' && (
            <VideosView
              videos={videos}
              me={me}
              communities={communities}
              language={language}
              dataSaver={dataSaver}
              onOpenProfile={openProfile}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'messages' && (
            <MessagesView
              me={me}
              users={users}
              conversations={conversations}
              onlineUids={onlineUids}
              initialConvId={selectedConvId}
              language={language}
              dataSaver={dataSaver}
              onToast={showToast}
            />
          )}

          {section === 'communities' && (
            <CommunitiesView
              me={me}
              communities={communities}
              memberCommunityIds={memberCommunityIds}
              posts={visiblePosts}
              language={language}
              dataSaver={dataSaver}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'ai' && (
            <AIStudioView
              me={me}
              language={language}
              onPublished={() => {
                setSection('feed');
                void refreshSecondaryData();
              }}
              onToast={showToast}
            />
          )}

          {section === 'live' && (
            <LiveView
              me={me}
              rooms={liveRooms}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'notifications' && (
            <NotificationsView
              uid={me.uid}
              notifications={notifications}
              language={language}
              onOpenProfile={openProfile}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              profile={activeProfile}
              me={me}
              isAdmin={isAdmin}
              isFollowing={followingUids.includes(activeProfile.uid)}
              isBlocked={blockedUids.includes(activeProfile.uid)}
              posts={posts}
              savedIds={savedIds}
              language={language}
              dataSaver={dataSaver}
              onOpenMessage={(convId) => {
                setSelectedConvId(convId);
                setSection('messages');
              }}
              onOpenProfile={openProfile}
              onReport={(p) => setReportTarget(p)}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              me={me}
              theme={theme}
              language={language}
              dataSaver={dataSaver}
              networkLabel={networkLabel}
              onToggleDataSaver={() => {
                toggleDataSaver();
                showToast(!dataSaver ? 'Economia de dados ativada.' : 'Economia de dados desativada.');
              }}
              onToggleTheme={handleToggleTheme}
              onLanguageChange={handleLanguageChange}
              onSignOut={() => void logOut()}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}

          {section === 'admin' && isAdmin && (
            <AdminView
              me={me}
              users={users}
              posts={posts}
              communities={communities}
              language={language}
              onToast={showToast}
              onMutated={() => void refreshSecondaryData()}
            />
          )}
        </main>

        {/* Right Contextual Rail (XL desktop) */}
        <aside className="hidden xl:flex flex-col sticky top-0 h-screen border-l border-zinc-200 dark:border-white/8 px-5 py-5 gap-6 overflow-y-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDiscoverQuery(quickSearch);
              setSection('discover');
            }}
            className="relative"
          >
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="w-full rounded-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/10 pl-9 pr-14 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
            />
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Abrir pesquisa rápida"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-white/10"
            >
              ⌘K
            </button>
          </form>

          {/* AI Shortcut */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 space-y-2.5 card-interactive">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              <Sparkles className="w-4 h-4 text-[#dc2626]" />
              <span>BussuDjuntu AI</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Crie legendas, traduza publicações, resuma debates ou verifique risco de spam em segundos.
            </p>
            <button
              type="button"
              onClick={() => setSection('ai')}
              className="btn-crimson w-full py-2 rounded-lg text-xs font-semibold"
            >
              Abrir assistente
            </button>
          </div>

          {/* Trends */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-[#dc2626]" />
              Tendências
            </h3>
            {trends.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Use #hashtags nas publicações para alimentar as tendências em tempo real.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-white/8">
                {trends.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setDiscoverQuery(tag);
                      setSection('discover');
                    }}
                    className="w-full py-2.5 flex items-center justify-between text-xs hover:text-[#dc2626]"
                  >
                    <span className="font-mono font-medium truncate">{tag}</span>
                    <span className="font-mono text-zinc-400 tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* People suggestions */}
          {users.filter((u) => u.uid !== me.uid).length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-zinc-500">Pessoas na rede</h3>
              <div className="space-y-2.5">
                {users
                  .filter((u) => u.uid !== me.uid)
                  .slice(0, 4)
                  .map((u) => {
                    const isF = followingUids.includes(u.uid);
                    return (
                      <div key={u.uid} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openProfile(u.uid)}
                          className="flex items-center gap-2 min-w-0 text-left"
                        >
                          <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {u.displayName}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 truncate">
                              @{u.handle}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleFollow(me, u, isF);
                            void refreshSecondaryData();
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                            isF
                              ? 'border border-zinc-200 dark:border-white/15 text-zinc-500'
                              : 'bg-[#dc2626] text-white'
                          }`}
                        >
                          {isF ? 'A seguir' : 'Seguir'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Quick links */}
          <div className="pt-4 border-t border-zinc-200 dark:border-white/8 text-[11px] text-zinc-500 flex flex-wrap gap-x-3 gap-y-1">
            <button type="button" onClick={() => setSection('communities')} className="hover:underline">
              Comunidades
            </button>
            <button type="button" onClick={() => setSection('live')} className="hover:underline">
              Em Direto
            </button>
            <button type="button" onClick={() => setSection('settings')} className="hover:underline">
              Segurança
            </button>
            {isAdmin && (
              <button type="button" onClick={() => setSection('admin')} className="hover:underline text-[#dc2626]">
                Admin
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Thumb-Zone Tab Bar (60px, fits well within 15% cap combined with 52px top bar) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-[#fafafb]/95 dark:bg-[#09090b]/95 backdrop-blur-md border-t border-zinc-200 dark:border-white/8 grid grid-cols-5 items-center"
      >
        {[
          { id: 'feed' as NavSection, icon: Home, label: 'Feed' },
          { id: 'discover' as NavSection, icon: Compass, label: 'Descobrir' },
          { id: 'videos' as NavSection, icon: Video, label: 'Vídeos' },
          { id: 'messages' as NavSection, icon: MessageSquare, label: 'Chat' },
          { id: 'profile' as NavSection, icon: UserIcon, label: 'Perfil' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'profile') setSelectedProfileUid(me.uid);
                setSection(tab.id);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#dc2626]' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-amber-600 text-white px-3 py-2 text-xs font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>{t.common.offline}</span>
        </div>
      )}

      {/* Scroll to Top */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Voltar ao topo"
          className="btn-press fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 w-10 h-10 rounded-full bg-white dark:bg-[#17171b] border border-zinc-200 dark:border-white/12 text-zinc-700 dark:text-zinc-200 shadow-lg hover:border-[#dc2626] hover:text-[#dc2626] flex items-center justify-center animate-card-in"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="animate-toast-in fixed bottom-20 lg:bottom-6 left-1/2 z-50 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 px-4 py-2.5 text-xs font-medium shadow-xl border border-white/10"
        >
          {toast}
        </div>
      )}

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        isAdmin={isAdmin}
        theme={theme}
        dataSaver={dataSaver}
        users={users}
        communities={communities}
        trends={trends}
        onNavigate={(next) => {
          if (next === 'profile') setSelectedProfileUid(me.uid);
          setSection(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={openProfile}
        onSearchTag={(tag) => {
          setDiscoverQuery(tag);
          setSection('discover');
        }}
        onToggleTheme={handleToggleTheme}
        onToggleDataSaver={() => {
          toggleDataSaver();
          showToast(!dataSaver ? 'Economia de dados ativada.' : 'Economia de dados desativada.');
        }}
      />

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          reporterUid={me.uid}
          targetType="post"
          targetId={reportTarget.id}
          targetPreview={reportTarget.text}
          language={language}
          onClose={() => setReportTarget(null)}
          onSubmitted={showToast}
        />
      )}
    </div>
  );
}
