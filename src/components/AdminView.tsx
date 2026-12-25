import { BadgeCheck, Shield, Sparkles } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  adminModeratePost,
  adminUpdateUser,
  callAIAdminAssist,
  fetchAllReportsAdmin,
  fetchPlatformSettings,
  savePlatformSettings,
  updateReportStatus,
} from '../lib/socialApi';
import type {
  CommunityItem,
  Language,
  PlatformSettings,
  PostItem,
  ReportItem,
  UserProfile,
} from '../types/models';

interface Props {
  me: UserProfile;
  users: UserProfile[];
  posts: PostItem[];
  communities: CommunityItem[];
  language: Language;
  onToast: (msg: string) => void;
  onMutated: () => void;
}

export const AdminView: React.FC<Props> = ({
  me,
  users,
  posts,
  communities,
  language,
  onToast,
  onMutated,
}) => {
  const [tab, setTab] = useState<'overview' | 'users' | 'posts' | 'reports' | 'settings'>('overview');
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>({
    siteName: 'BussuDjuntu',
    allowNewSignups: true,
    autoModeration: true,
    adsEnabled: false,
    maintenanceMode: false,
    updatedBy: me.uid,
  });

  // AI Admin Assistant
  const [aiQuestion, setAiQuestion] = useState('Resume a saúde atual da comunidade e prioridades de moderação.');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiBriefing, setAiBriefing] = useState<{
    briefing: string;
    priorities: string[];
    suggestedActions: string[];
  } | null>(null);

  const loadAdminData = async () => {
    try {
      const [repList, s] = await Promise.all([fetchAllReportsAdmin(), fetchPlatformSettings()]);
      setReports(repList);
      if (s) setSettings(s);
    } catch {
      onToast('Erro ao carregar dados administrativos.');
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const openReports = reports.filter((r) => r.status === 'open').length;
  const suspendedUsers = users.filter((u) => u.isSuspended).length;

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    try {
      const res = await callAIAdminAssist(
        {
          totalUsers: users.length,
          suspendedUsers,
          totalPosts: posts.length,
          totalCommunities: communities.length,
          openReports,
        },
        aiQuestion,
        language,
      );
      setAiBriefing(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro no assistente admin.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await savePlatformSettings(me.uid, {
        siteName: settings.siteName,
        allowNewSignups: settings.allowNewSignups,
        autoModeration: settings.autoModeration,
        adsEnabled: settings.adsEnabled,
        maintenanceMode: settings.maintenanceMode,
      });
      onToast('Configurações da plataforma atualizadas.');
    } catch {
      onToast('Erro ao guardar configurações.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#dc2626]" />
          Painel Administrativo
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Gestão central de utilizadores, publicações, denúncias, comunidades e configurações globais.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Utilizadores', value: users.length },
          { label: 'Publicações', value: posts.length },
          { label: 'Comunidades', value: communities.length },
          { label: 'Denúncias abertas', value: openReports },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8"
          >
            <p className="text-xs text-zinc-500">{kpi.label}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-zinc-200 dark:border-white/8">
        {(['overview', 'users', 'posts', 'reports', 'settings'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap ${
              tab === k
                ? 'border-[#dc2626] text-zinc-950 dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            {k === 'overview'
              ? 'Resumo & IA'
              : k === 'users'
                ? 'Utilizadores'
                : k === 'posts'
                  ? 'Publicações'
                  : k === 'reports'
                    ? `Denúncias (${openReports})`
                    : 'Configurações'}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4">
          <h2 className="font-display text-base font-semibold flex items-center gap-2 text-zinc-950 dark:text-zinc-50">
            <Sparkles className="w-4 h-4 text-[#dc2626]" />
            Assistente BussuDjuntu AI para Administradores
          </h2>
          <form onSubmit={handleAskAI} className="flex flex-col sm:flex-row gap-2">
            <input
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              className="flex-1 rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={aiBusy}
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              {aiBusy ? 'A analisar...' : 'Gerar briefing'}
            </button>
          </form>
          {aiBriefing && (
            <div className="pt-3 border-t border-zinc-200 dark:border-white/8 space-y-3 text-sm">
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{aiBriefing.briefing}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-[#dc2626] mb-1">Prioridades</p>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                    {aiBriefing.priorities.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100 mb-1">Ações sugeridas</p>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                    {aiBriefing.suggestedActions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-white/8 text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Utilizador</th>
                <th className="px-4 py-3 font-medium">Conta</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1">
                      {u.displayName}
                      {u.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#dc2626]" />}
                    </p>
                    <p className="font-mono text-zinc-500">@{u.handle}</p>
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">{u.accountType}</td>
                  <td className="px-4 py-3">
                    <span className={u.isSuspended ? 'text-[#dc2626] font-medium' : 'text-emerald-600 dark:text-emerald-400'}>
                      {u.isSuspended ? 'Suspenso' : 'Ativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateUser(u.uid, { isVerified: !u.isVerified });
                        onMutated();
                        onToast('Estado de verificação atualizado.');
                      }}
                      className="text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#dc2626]"
                    >
                      {u.isVerified ? 'Remover selo' : 'Verificar'}
                    </button>
                    {u.uid !== me.uid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateUser(u.uid, { isSuspended: !u.isSuspended });
                          onMutated();
                          onToast(u.isSuspended ? 'Conta reativada.' : 'Conta suspensa.');
                        }}
                        className="text-xs font-medium text-[#dc2626] hover:underline"
                      >
                        {u.isSuspended ? 'Reativar' : 'Suspender'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'posts' && (
        <div className="divide-y divide-zinc-200 dark:divide-white/8 rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8">
          {posts.slice(0, 30).map((p) => (
            <div key={p.id} className="p-4 flex items-start justify-between gap-4 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {p.authorName}{' '}
                  <span className="font-mono font-normal text-zinc-500">· {p.type} · {p.status}</span>
                </p>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400 line-clamp-2">{p.text || '[multimédia]'}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {p.status !== 'removed' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminModeratePost(p.id, 'removed');
                      onMutated();
                      onToast('Publicação removida.');
                    }}
                    className="text-[#dc2626] font-medium hover:underline"
                  >
                    Remover
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminModeratePost(p.id, 'published');
                      onMutated();
                      onToast('Publicação restaurada.');
                    }}
                    className="text-emerald-600 font-medium hover:underline"
                  >
                    Restaurar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="divide-y divide-zinc-200 dark:divide-white/8 rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8">
          {reports.length === 0 ? (
            <p className="p-8 text-center text-xs text-zinc-500">Sem denúncias registadas.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {r.reason}{' '}
                    <span className="font-mono font-normal text-zinc-500">
                      · {r.targetType} · {r.status}
                      {r.aiSeverity ? ` · risco ${r.aiSeverity}` : ''}
                    </span>
                  </p>
                  {r.details && <p className="text-zinc-600 dark:text-zinc-400">{r.details}</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateReportStatus(r.id, 'resolved');
                      void loadAdminData();
                      onToast('Denúncia resolvida.');
                    }}
                    className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                  >
                    Resolver
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateReportStatus(r.id, 'dismissed');
                      void loadAdminData();
                      onToast('Denúncia arquivada.');
                    }}
                    className="text-zinc-500 hover:underline"
                  >
                    Arquivar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Nome da plataforma</label>
            <input
              value={settings.siteName}
              onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
              className="w-full sm:w-72 rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>
          {[
            { key: 'allowNewSignups', label: 'Permitir novos registos' },
            { key: 'autoModeration', label: 'Ativar moderação assistida por IA' },
            { key: 'adsEnabled', label: 'Ativar espaços patrocinados (monetização)' },
            { key: 'maintenanceMode', label: 'Modo de manutenção' },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings[item.key as keyof PlatformSettings])}
                onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                className="accent-[#dc2626]"
              />
              <span>{item.label}</span>
            </label>
          ))}
          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c]"
          >
            Guardar configurações
          </button>
        </div>
      )}
    </div>
  );
};
