import { Bell, CheckCheck } from 'lucide-react';
import React from 'react';
import { formatRelativeTime } from '../lib/i18n';
import { markNotificationRead } from '../lib/socialApi';
import type { Language, NotificationItem } from '../types/models';
import { Avatar } from './Avatar';

interface Props {
  uid: string;
  notifications: NotificationItem[];
  language: Language;
  onOpenProfile: (uid: string) => void;
}

const LABELS: Record<NotificationItem['type'], string> = {
  follow: 'Seguidor',
  like: 'Reação',
  comment: 'Comentário',
  repost: 'Repost',
  mention: 'Menção',
  message: 'Mensagem',
  community: 'Comunidade',
  system: 'Plataforma',
};

export const NotificationsView: React.FC<Props> = ({
  uid,
  notifications,
  language,
  onOpenProfile,
}) => {
  const unread = notifications.filter((n) => !n.read);

  const markAll = async () => {
    await Promise.all(unread.map((n) => markNotificationRead(uid, n.id).catch(() => {})));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
            Notificações
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
            {unread.length} por ler
          </p>
        </div>
        {unread.length > 0 && (
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Marcar lidas</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-10 text-center">
          <Bell className="w-6 h-6 text-zinc-400 mx-auto" />
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Sem notificações ainda. Interações, seguidores e mensagens aparecerão aqui em tempo real.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 dark:divide-white/8 border-y border-zinc-200 dark:border-white/8">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (!n.read) void markNotificationRead(uid, n.id);
                if (n.actorUid) onOpenProfile(n.actorUid);
              }}
              className={`w-full py-3.5 px-3 flex items-start gap-3 text-left transition-colors ${
                n.read
                  ? 'hover:bg-zinc-100/60 dark:hover:bg-white/[0.02]'
                  : 'bg-[#dc2626]/[0.05] hover:bg-[#dc2626]/[0.09]'
              }`}
            >
              <Avatar src={n.actorAvatar} name={n.actorName} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-snug">{n.text}</p>
                <p className="mt-1 text-[11px] font-mono text-zinc-500">
                  {LABELS[n.type]} · {formatRelativeTime(n.createdAt?.toMillis(), language)}
                  {!n.read ? ' · Nova' : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
