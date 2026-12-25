import { ArrowRight, Globe, Moon, Shield, Sparkles, Sun, Users, Video, MessageSquare } from 'lucide-react';
import React, { useState } from 'react';
import { getT } from '../lib/i18n';
import type { Language, ThemeMode } from '../types/models';
import { BussuLogo } from './BussuLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  language: Language;
  theme: ThemeMode;
  loading: boolean;
  error: string;
  onLanguageChange: (lang: Language) => void;
  onToggleTheme: () => void;
  onSignIn: () => void;
}

const SHOWCASE_ITEMS = [
  {
    id: 'feed',
    title: 'Feed, Stories & Reações',
    subtitle: 'Partilhe momentos da Guiné-Bissau e do mundo com texto, fotografias, carrosséis, stories de 24h e reações rápidas.',
    detail: 'Cronológico · Personalizado · Guardados · Repostagens',
    image: '/src/assets/images/community_culture_gb_1798123744122.jpg',
    alt: 'Cultura e comunidade conectada no BussuDjuntu',
    icon: Users,
  },
  {
    id: 'videos',
    title: 'Vídeos Curtos Verticais',
    subtitle: 'Explore e publique vídeos verticais em palco imersivo com interação instantânea, comentários e partilha.',
    detail: 'Upload direto · MP4, WEBM & MOV · Duplo toque para gostar',
    image: '/src/assets/images/short_video_poster_1798123745841.jpg',
    alt: 'Palco vertical de vídeos curtos BussuDjuntu',
    icon: Video,
  },
  {
    id: 'messages',
    title: 'Mensagens & Comunidades',
    subtitle: 'Conversas privadas e de grupo em tempo real com confirmação de leitura, presença e grupos por interesses.',
    detail: 'WebSockets · Grupos públicos e privados · Páginas',
    image: '/src/assets/images/community_tech_gb_1798123745599.jpg',
    alt: 'Comunidade tecnológica e mensagens em tempo real',
    icon: MessageSquare,
  },
  {
    id: 'ai',
    title: 'BussuDjuntu AI Integrada',
    subtitle: 'Crie legendas, traduza entre idiomas, resuma debates longos, faça busca semântica e modere spam no servidor.',
    detail: 'PT · GCR (Kriol) · FR · EN',
    image: '/src/assets/images/brand_emblem_banner_1798123744697.jpg',
    alt: 'Identidade visual BussuDjuntu AI',
    icon: Sparkles,
  },
] as const;

export const LandingAuth: React.FC<Props> = ({
  language,
  theme,
  loading,
  error,
  onLanguageChange,
  onToggleTheme,
  onSignIn,
}) => {
  const t = getT(language);
  const [activeShowcase, setActiveShowcase] = useState<(typeof SHOWCASE_ITEMS)[number]['id']>('feed');

  const currentItem = SHOWCASE_ITEMS.find((item) => item.id === activeShowcase) || SHOWCASE_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#f8f8fa] dark:bg-[#08080a] bussu-ambient-bg text-zinc-950 dark:text-zinc-50 flex flex-col">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-30 bussu-glass w-full border-b border-zinc-200/80 dark:border-white/8 px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <BussuLogo size={28} showWordmark />
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">
          <a href="#showcase" onClick={() => setActiveShowcase('feed')} className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            {t.nav.feed}
          </a>
          <a href="#showcase" onClick={() => setActiveShowcase('messages')} className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            {t.nav.communities}
          </a>
          <a href="#showcase" onClick={() => setActiveShowcase('videos')} className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            {t.nav.videos}
          </a>
          <a href="#showcase" onClick={() => setActiveShowcase('ai')} className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            {t.nav.ai}
          </a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="btn-crimson px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {loading ? t.signingIn : t.signInGoogle}
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 lg:py-16 flex flex-col justify-center gap-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8 animate-view-enter">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#dc2626] dark:text-[#f87171]">
                {t.tagline}
              </p>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight leading-[1.04] text-zinc-950 dark:text-zinc-50">
                {t.heroTitle}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                {t.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={loading}
                  className="btn-crimson inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold min-h-[48px] disabled:opacity-60"
                >
                  <span>{loading ? t.signingIn : t.signInGoogle}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
                    className="btn-press inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-white/5 min-h-[48px]"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span className="hidden sm:inline">
                      {theme === 'dark' ? t.common.lightMode : t.common.darkMode}
                    </span>
                  </button>
                  <div className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-white/10 min-h-[48px] bg-white/50 dark:bg-white/[0.02]">
                    <Globe className="w-3.5 h-3.5 text-zinc-500" />
                    <select
                      aria-label="Language"
                      value={language}
                      onChange={(e) => onLanguageChange(e.target.value as Language)}
                      className="bg-transparent text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                    >
                      <option value="pt" className="bg-white dark:bg-zinc-900">PT</option>
                      <option value="gcr" className="bg-white dark:bg-zinc-900">GCR</option>
                      <option value="fr" className="bg-white dark:bg-zinc-900">FR</option>
                      <option value="en" className="bg-white dark:bg-zinc-900">EN</option>
                    </select>
                  </div>
                </div>
              </div>

              {error && (
                <p className="mt-4 text-sm text-[#dc2626] dark:text-[#f87171]" role="alert">
                  {error}
                </p>
              )}

              <div className="mt-4 max-w-[230px]">
                <PWAInstallButton label={t.common.installApp} compact />
              </div>
            </div>

            <div className="pt-6 border-t border-zinc-200 dark:border-white/8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span>Português · Crioulo (Kriol) · Français · English</span>
              <span aria-hidden="true">·</span>
              <span>Modo economia de dados</span>
              <span aria-hidden="true">·</span>
              <span>Web · Android · iOS · Desktop PWA</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[480px] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-white/10 group animate-card-in stagger-2">
            <img
              src="/src/assets/images/hero_landing_bissau_1798123744540.jpg"
              alt="BussuDjuntu — horizonte futurista inspirado na Guiné-Bissau"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover animate-slow-zoom"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 flex items-end justify-between gap-4">
              <div className="max-w-lg">
                <p className="text-xs font-mono text-zinc-300 tracking-wide">
                  Bissau · Lisboa · Paris · Dakar · Global
                </p>
                <p className="mt-1.5 font-display text-xl sm:text-2xl font-semibold text-white leading-snug">
                  Um ecossistema social pensado para aproximar pessoas.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Showcase */}
        <section id="showcase" className="pt-10 border-t border-zinc-200 dark:border-white/8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#dc2626] dark:text-[#f87171]">
                Dentro do ecossistema
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50">
                Tudo o que precisa numa só experiência
              </h2>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-[#111114] border border-zinc-200 dark:border-white/8 overflow-x-auto no-scrollbar">
              {SHOWCASE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeShowcase;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveShowcase(item.id)}
                    className={`btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-[#1d1d22] text-zinc-950 dark:text-white shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#dc2626]' : ''}`} />
                    <span>{item.id === 'feed' ? 'Feed' : item.id === 'videos' ? 'Vídeos' : item.id === 'messages' ? 'Comunidades' : 'IA'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            key={currentItem.id}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-2xl overflow-hidden bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 animate-card-in"
          >
            <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[320px] bg-zinc-950 overflow-hidden">
              <img
                src={currentItem.image}
                alt={currentItem.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            </div>
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <currentItem.icon className="w-6 h-6 text-[#dc2626]" />
                <h3 className="mt-4 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                  {currentItem.title}
                </h3>
                <p className="mt-3 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {currentItem.subtitle}
                </p>
                <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                  {currentItem.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="btn-crimson self-start inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold"
              >
                <span>Começar agora</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Full-width 4-column Feature Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-10 border-t border-zinc-200 dark:border-white/8">
          {[
            { icon: Video, title: 'Feed, Stories & Vídeos', desc: 'Publicações de texto, fotografia, carrosséis, stories de 24h e feed vertical de vídeos curtos.' },
            { icon: Users, title: 'Mensagens & Comunidades', desc: 'Conversas privadas e em grupo em tempo real via WebSockets, além de grupos e páginas empresariais.' },
            { icon: Sparkles, title: 'BussuDjuntu AI', desc: 'Criação de legendas, tradução automática, resumos, pesquisa semântica e moderação assistida.' },
            { icon: Shield, title: 'Segurança & Administração', desc: 'Controlo de privacidade, bloqueios, denúncias, sessões e painel administrativo completo.' },
          ].map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className={`p-4 rounded-xl hover:bg-zinc-100/70 dark:hover:bg-white/[0.03] transition-colors animate-card-in stagger-${idx + 1}`}>
                <Icon className="w-5 h-5 text-[#dc2626]" />
                <h3 className="mt-3 font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};
