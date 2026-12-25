import { Check, Copy, FileText, Languages, ShieldAlert, Sparkles } from 'lucide-react';
import React, { useState } from 'react';
import {
  callAIDraft,
  callAIModerate,
  callAISummarize,
  callAITranslate,
  createPost,
} from '../lib/socialApi';
import type { Language, UserProfile } from '../types/models';

interface Props {
  me: UserProfile;
  language: Language;
  onPublished: () => void;
  onToast: (msg: string) => void;
}

type ToolMode = 'draft' | 'translate' | 'summarize' | 'moderate';

export const AIStudioView: React.FC<Props> = ({ me, language, onPublished, onToast }) => {
  const [mode, setMode] = useState<ToolMode>('draft');
  const [input, setInput] = useState('');
  const [tone, setTone] = useState('autêntico');
  const [targetLang, setTargetLang] = useState<Language>(language === 'pt' ? 'fr' : 'pt');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const PRESETS: Record<ToolMode, string[]> = {
    draft: [
      'Convite para encontro de criadores em Bissau este sábado',
      'Dica de empreendedorismo digital para jovens da diáspora',
      'Partilha fotográfica sobre a cultura e música guineense',
    ],
    translate: [
      'Nha terra é Guiné-Bissau, terra de alegria e união!',
      'Bienvenue sur BussuDjuntu, notre espace numérique commun.',
    ],
    summarize: [
      'Estamos a organizar uma semana tecnológica comunitária com oficinas de programação, design e negócios digitais abertos a estudantes e criadores.',
    ],
    moderate: [
      'Ganhe dinheiro rápido clicando neste link suspeito agora!',
      'Parabéns pelo excelente projeto comunitário em Bissau.',
    ],
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
      onToast('Copiado para a área de transferência.');
    } catch {
      onToast('Erro ao copiar.');
    }
  };

  const [draftResult, setDraftResult] = useState<{ improvedText: string; captions: string[]; hashtags: string[] } | null>(null);
  const [translateResult, setTranslateResult] = useState<{ translatedText: string; detectedLanguage: string } | null>(null);
  const [summaryResult, setSummaryResult] = useState<{ summary: string; keyPoints: string[] } | null>(null);
  const [modResult, setModResult] = useState<{
    safe: boolean;
    isSpam: boolean;
    severity: string;
    categories: string[];
    reason: string;
    recommendation: string;
  } | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setLoading(true);
    setError('');
    try {
      if (mode === 'draft') {
        setDraftResult(await callAIDraft(input.trim(), tone, language));
      } else if (mode === 'translate') {
        setTranslateResult(await callAITranslate(input.trim(), targetLang));
      } else if (mode === 'summarize') {
        setSummaryResult(await callAISummarize(input.trim(), language));
      } else {
        setModResult(await callAIModerate(input.trim(), language));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao executar BussuDjuntu AI.');
    } finally {
      setLoading(false);
    }
  };

  const publishDraft = async (textToPublish: string) => {
    try {
      await createPost({
        author: me,
        text: textToPublish,
        mediaUrls: [],
        type: 'text',
      });
      onPublished();
      onToast('Publicado diretamente no feed.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao publicar.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          BussuDjuntu AI
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Assistente modular no servidor para criação de conteúdos, legendas, tradução, resumos e moderação contra spam.
        </p>
      </div>

      {/* Tool Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'draft', label: 'Criar & Legendas', icon: Sparkles },
          { id: 'translate', label: 'Traduzir', icon: Languages },
          { id: 'summarize', label: 'Resumir', icon: FileText },
          { id: 'moderate', label: 'Moderação & Spam', icon: ShieldAlert },
        ].map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id as ToolMode);
                setError('');
              }}
              className={`p-3 rounded-xl border text-left transition-colors flex flex-col gap-1.5 ${
                active
                  ? 'border-[#dc2626] bg-[#dc2626]/10 text-zinc-950 dark:text-white'
                  : 'border-zinc-200 dark:border-white/8 bg-white dark:bg-[#121215] text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/20'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#dc2626]' : ''}`} />
              <span className="text-xs font-semibold">{item.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleRun}
        className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-4"
      >
        <textarea
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            mode === 'draft'
              ? 'Descreva o tema da publicação, evento em Bissau ou ideia que quer partilhar...'
              : mode === 'translate'
                ? 'Cole o texto para traduzir entre Português, Francês, Inglês ou Crioulo...'
                : mode === 'summarize'
                  ? 'Cole um artigo, debate ou publicação longa para resumir...'
                  : 'Cole uma mensagem ou publicação para verificar segurança e risco de spam...'
          }
          className="w-full rounded-xl bg-zinc-50 dark:bg-[#18181c] border border-zinc-200 dark:border-white/10 p-3.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#dc2626] resize-none"
        />

        <div className="flex flex-wrap gap-1.5">
          {PRESETS[mode].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setInput(preset)}
              className="btn-press text-left text-[11px] px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-[#17171b] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {mode === 'draft' && (
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs text-zinc-800 dark:text-zinc-200"
            >
              <option value="autêntico">Tom autêntico</option>
              <option value="profissional">Tom profissional</option>
              <option value="inspirador">Tom inspirador</option>
              <option value="educativo">Tom educativo</option>
              <option value="direto e curto">Tom direto e curto</option>
            </select>
          )}
          {mode === 'translate' && (
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as Language)}
              className="rounded-lg bg-zinc-50 dark:bg-[#17171b] border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs text-zinc-800 dark:text-zinc-200"
            >
              <option value="pt">Português</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="gcr">Crioulo (Guiné-Bissau)</option>
            </select>
          )}
          {(mode === 'summarize' || mode === 'moderate') && <span />}

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn-crimson px-5 py-2.5 rounded-lg text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-2"
          >
            <Sparkles className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'A processar...' : 'Executar'}</span>
          </button>
        </div>

        {error && <p className="text-xs text-[#dc2626]" role="alert">{error}</p>}
      </form>

      {/* Results */}
      {mode === 'draft' && draftResult && (
        <div className="rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 p-5 space-y-4 animate-card-in">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#dc2626] dark:text-[#f87171]">Texto principal</p>
              <button
                type="button"
                onClick={() => void copyText('draft', draftResult.improvedText)}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
              >
                {copiedKey === 'draft' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'draft' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <p className="mt-1.5 text-sm text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
              {draftResult.improvedText}
            </p>
            <button
              type="button"
              onClick={() =>
                publishDraft(`${draftResult.improvedText}\n\n${draftResult.hashtags.slice(0, 4).join(' ')}`)
              }
              className="btn-crimson mt-3 px-4 py-2 rounded-lg text-xs font-semibold"
            >
              Publicar no Feed
            </button>
          </div>
          <div className="pt-3 border-t border-zinc-200 dark:border-white/8 space-y-2">
            <p className="text-xs font-semibold text-zinc-500">Alternativas de legenda</p>
            {draftResult.captions.map((c, i) => (
              <div key={i} className="flex items-start justify-between gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                <span>{c}</span>
                <button
                  type="button"
                  onClick={() => publishDraft(c)}
                  className="text-xs font-medium text-[#dc2626] hover:underline shrink-0"
                >
                  Usar
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono text-[#dc2626] dark:text-[#f87171]">
            {draftResult.hashtags.map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
        </div>
      )}

      {mode === 'translate' && translateResult && (
        <div className="rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 p-5 space-y-2 animate-card-in">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-zinc-500">Idioma detetado: {translateResult.detectedLanguage}</p>
            <button
              type="button"
              onClick={() => void copyText('translate', translateResult.translatedText)}
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
            >
              {copiedKey === 'translate' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'translate' ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
          <p className="text-sm text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
            {translateResult.translatedText}
          </p>
        </div>
      )}

      {mode === 'summarize' && summaryResult && (
        <div className="rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/8 p-5 space-y-3 animate-card-in">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">{summaryResult.summary}</p>
            <button
              type="button"
              onClick={() => void copyText('summary', summaryResult.summary)}
              className="p-1.5 text-zinc-500 hover:text-zinc-950 dark:hover:text-white shrink-0"
              aria-label="Copiar resumo"
            >
              {copiedKey === 'summary' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
            {summaryResult.keyPoints.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
        </div>
      )}

      {mode === 'moderate' && modResult && (
        <div className="rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/8 p-5 space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className={modResult.safe ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#dc2626]'}>
              {modResult.safe ? 'Seguro para publicação' : 'Sinalizado para atenção'}
            </span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className="text-zinc-600 dark:text-zinc-300">Spam: {modResult.isSpam ? 'Sim' : 'Não'}</span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className="text-zinc-600 dark:text-zinc-300">Risco: {modResult.severity}</span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className="text-zinc-600 dark:text-zinc-300">Ação: {modResult.recommendation}</span>
          </div>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">{modResult.reason}</p>
          {modResult.categories.length > 0 && (
            <p className="text-xs text-zinc-500">Categorias: {modResult.categories.join(', ')}</p>
          )}
        </div>
      )}
    </div>
  );
};
