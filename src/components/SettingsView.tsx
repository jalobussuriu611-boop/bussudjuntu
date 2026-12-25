import { Bell, Briefcase, Gauge, Globe, LogOut, Moon, Shield, Sun } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  getBrowserNotifPermission,
  requestBrowserNotifPermission,
  type BrowserNotifPermission,
} from '../lib/notifications';
import {
  fetchUserPrivate,
  listBlocks,
  listSessions,
  revokeSession,
  toggleBlockUser,
  updateUserPrivate,
  updateUserProfile,
} from '../lib/socialApi';
import type { BlockedUser, Language, ThemeMode, UserPrivate, UserProfile, UserSession } from '../types/models';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  me: UserProfile;
  theme: ThemeMode;
  language: Language;
  dataSaver: boolean;
  networkLabel: string;
  onToggleDataSaver: () => void;
  onToggleTheme: () => void;
  onLanguageChange: (lang: Language) => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

export const SettingsView: React.FC<Props> = ({
  me,
  theme,
  language,
  dataSaver,
  networkLabel,
  onToggleDataSaver,
  onToggleTheme,
  onLanguageChange,
  onSignOut,
  onToast,
  onMutated,
}) => {
  const [priv, setPriv] = useState<UserPrivate | null>(null);
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [saving, setSaving] = useState(false);
  const [notifPerm, setNotifPerm] = useState<BrowserNotifPermission>(() =>
    getBrowserNotifPermission(),
  );

  const handleEnableNotifications = async () => {
    const res = await requestBrowserNotifPermission();
    setNotifPerm(res);
    if (res === 'granted') onToast('Alertas do navegador ativados.');
    else if (res === 'denied') onToast('Permissão bloqueada nas definições do navegador.');
    else if (res === 'unsupported') onToast('Este navegador não suporta notificações locais.');
  };

  useEffect(() => {
    void (async () => {
      try {
        const [p, s, b] = await Promise.all([
          fetchUserPrivate(me.uid),
          listSessions(me.uid),
          listBlocks(me.uid),
        ]);
        setPriv(p);
        setSessions(s);
        setBlocks(b);
      } catch {
        // handled softly
      }
    })();
  }, [me.uid]);

  const handleSavePrivacy = async () => {
    if (!priv) return;
    setSaving(true);
    try {
      await updateUserPrivate(me.uid, {
        email: priv.email,
        allowDMs: priv.allowDMs,
        allowStoryReplies: priv.allowStoryReplies,
        showActivityStatus: priv.showActivityStatus,
      });
      await updateUserProfile(me.uid, { language, theme });
      onMutated();
      onToast('Definições de privacidade guardadas.');
    } catch {
      onToast('Erro ao guardar definições.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (sessionId: string) => {
    try {
      await revokeSession(me.uid, sessionId);
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, active: false } : s)));
      onToast('Sessão encerrada.');
    } catch {
      onToast('Erro ao encerrar sessão.');
    }
  };

  const handleUnblock = async (b: BlockedUser) => {
    try {
      await toggleBlockUser(me.uid, { ...me, uid: b.blockedUid, handle: b.blockedHandle }, true);
      setBlocks((prev) => prev.filter((item) => item.id !== b.id));
      onToast(`@${b.blockedHandle} desbloqueado.`);
    } catch {
      onToast('Erro ao desbloquear.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          Segurança, Privacidade & Conta
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Gira a privacidade dos seus dados, sessões, bloqueios, idioma e ferramentas profissionais.
        </p>
      </div>

      {/* Appearance & Language */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4">
        <h2 className="font-display text-base font-semibold flex items-center gap-2 text-zinc-950 dark:text-zinc-50">
          <Globe className="w-4 h-4 text-[#dc2626]" />
          Idioma, Aparência & Aplicação
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Idioma da interface</label>
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as Language)}
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value="pt">Português</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="gcr">Crioulo da Guiné-Bissau (Kriol)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Tema visual</label>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:border-[#dc2626]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#dc2626]" /> : <Moon className="w-4 h-4 text-[#dc2626]" />}
              <span>{theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}</span>
            </button>
          </div>
        </div>
        <div className="pt-2">
          <PWAInstallButton label="Instalar BussuDjuntu (PWA)" compact />
        </div>
      </section>

      {/* Low-Data Mode & Browser Notifications */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold flex items-center gap-2 text-zinc-950 dark:text-zinc-50">
            <Gauge className="w-4 h-4 text-[#dc2626]" />
            Economia de dados (Rede: {networkLabel})
          </h2>
          <button
            type="button"
            onClick={onToggleDataSaver}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              dataSaver
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-zinc-100 dark:bg-[#18181c] text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-white/10 hover:border-[#dc2626]'
            }`}
          >
            {dataSaver ? 'Ativo' : 'Desativado'}
          </button>
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Quando ativo, o BussuDjuntu reduz drasticamente o consumo de internet: comprime fotografias para WebP (máx. 800px) antes do envio, só descarrega fotos e vídeos ao tocar, evita pré-carregamento automático e carrega o feed em lotes menores (20 por vez).
        </p>

        <div className="pt-3 border-t border-zinc-200 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-[#dc2626]" />
              Notificações do navegador
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {notifPerm === 'granted'
                ? 'Ativadas para avisos em tempo real enquanto o separador está em segundo plano.'
                : notifPerm === 'denied'
                  ? 'Bloqueadas no navegador. Pode reativar nas permissões do site.'
                  : notifPerm === 'unsupported'
                    ? 'Não suportadas neste navegador.'
                    : 'Receba avisos imediatos de mensagens e interações neste dispositivo.'}
            </p>
          </div>
          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="btn-crimson px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0"
            >
              Ativar alertas
            </button>
          )}
        </div>
      </section>

      {/* Privacy & PII */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4">
        <h2 className="font-display text-base font-semibold flex items-center gap-2 text-zinc-950 dark:text-zinc-50">
          <Shield className="w-4 h-4 text-[#dc2626]" />
          Privacidade & Mensagens
        </h2>
        {priv && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-zinc-500">
              E-mail privado (visível apenas para si):{' '}
              <span className="font-mono text-zinc-700 dark:text-zinc-300">{priv.email}</span>
            </p>
            <div>
              <label className="block text-xs text-zinc-500 mb-1">Quem pode enviar mensagens diretas</label>
              <select
                value={priv.allowDMs}
                onChange={(e) => setPriv({ ...priv, allowDMs: e.target.value as 'everyone' | 'followers' })}
                className="w-full sm:w-64 rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="everyone">Todos os utilizadores</option>
                <option value="followers">Apenas seguidores</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={priv.allowStoryReplies}
                onChange={(e) => setPriv({ ...priv, allowStoryReplies: e.target.checked })}
                className="accent-[#dc2626]"
              />
              Permitir respostas aos meus stories
            </label>
            <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={priv.showActivityStatus}
                onChange={(e) => setPriv({ ...priv, showActivityStatus: e.target.checked })}
                className="accent-[#dc2626]"
              />
              Mostrar estado online nas mensagens
            </label>
            <button
              type="button"
              onClick={handleSavePrivacy}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c] disabled:opacity-50"
            >
              {saving ? 'A guardar...' : 'Guardar privacidade'}
            </button>
          </div>
        )}
      </section>

      {/* Active Sessions */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Sessões registadas
        </h2>
        <div className="divide-y divide-zinc-200 dark:divide-white/8">
          {sessions.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhuma sessão adicional registada.</p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">{s.device}</p>
                  <p className="text-zinc-500 font-mono">
                    {s.platform} · {s.active ? 'Ativa' : 'Encerrada'}
                  </p>
                </div>
                {s.active && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(s.id)}
                    className="text-[#dc2626] hover:underline font-medium"
                  >
                    Encerrar
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Blocked Users */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Utilizadores bloqueados
        </h2>
        {blocks.length === 0 ? (
          <p className="text-xs text-zinc-500">Nenhum utilizador bloqueado.</p>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-white/8">
            {blocks.map((b) => (
              <div key={b.id} className="py-2 flex items-center justify-between text-xs">
                <span className="font-mono text-zinc-700 dark:text-zinc-300">@{b.blockedHandle}</span>
                <button
                  type="button"
                  onClick={() => handleUnblock(b)}
                  className="text-[#dc2626] hover:underline font-medium"
                >
                  Desbloquear
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Monetization Readiness */}
      <section className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-2">
        <h2 className="font-display text-base font-semibold flex items-center gap-2 text-zinc-950 dark:text-zinc-50">
          <Briefcase className="w-4 h-4 text-[#dc2626]" />
          Ecossistema Profissional & Monetização
        </h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Tipo atual da conta:{' '}
          <strong className="text-zinc-900 dark:text-zinc-100">
            {me.accountType === 'business'
              ? 'Página Empresarial'
              : me.accountType === 'creator'
                ? 'Criador Profissional'
                : 'Pessoal'}
          </strong>
          . A infraestrutura suporta contas profissionais, páginas empresariais e sinalização de publicações patrocinadas. Cobranças financeiras reais ficam preparadas para integração bancária validada.
        </p>
      </section>

      <div className="pt-2">
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#dc2626]/40 text-[#dc2626] text-xs font-semibold hover:bg-[#dc2626]/10"
        >
          <LogOut className="w-4 h-4" />
          <span>Terminar sessão</span>
        </button>
      </div>
    </div>
  );
};
