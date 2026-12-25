import { X } from 'lucide-react';
import React, { useState } from 'react';
import { callAIModerate, submitReport } from '../lib/socialApi';
import type { Language, ReportItem } from '../types/models';

interface Props {
  open: boolean;
  reporterUid: string;
  targetType: ReportItem['targetType'];
  targetId: string;
  targetPreview?: string;
  language: Language;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}

const REASONS = [
  'Spam ou fraude',
  'Assédio ou abuso',
  'Discurso de ódio',
  'Desinformação grave',
  'Conteúdo impróprio',
  'Falsificação de identidade',
];

export const ReportModal: React.FC<Props> = ({
  open,
  reporterUid,
  targetType,
  targetId,
  targetPreview,
  language,
  onClose,
  onSubmitted,
}) => {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      let aiSeverity = '';
      if (targetPreview) {
        try {
          const check = await callAIModerate(targetPreview, language);
          aiSeverity = check.severity;
        } catch {
          aiSeverity = '';
        }
      }
      await submitReport({
        reporterUid,
        targetType,
        targetId,
        reason,
        details,
        aiSeverity,
      });
      setDetails('');
      onSubmitted('Denúncia registada para revisão pela moderação.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar denúncia.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            Denunciar conteúdo
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Motivo
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626]"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Detalhes adicionais (opcional)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Descreva brevemente o problema..."
              className="w-full rounded-lg bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626] resize-none"
            />
          </div>
          {error && <p className="text-xs text-[#dc2626]">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-medium hover:bg-[#b91c1c] disabled:opacity-50"
            >
              {loading ? 'A enviar...' : 'Enviar denúncia'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
