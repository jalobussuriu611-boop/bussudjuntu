import { GoogleGenAI } from '@google/genai';

export interface AIProviderRequest {
  systemInstruction: string;
  input: string;
  schema?: Record<string, unknown>;
}

export interface AIProvider {
  name: string;
  generateText(req: AIProviderRequest): Promise<string>;
  generateJSON<T>(req: AIProviderRequest & { schema: Record<string, unknown> }): Promise<T>;
}

class GeminiInteractionsProvider implements AIProvider {
  name = 'gemini-helium';
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in server secrets.');
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return this.client;
  }

  async generateText(req: AIProviderRequest): Promise<string> {
    const ai = this.getClient();
    const interaction = await ai.interactions.create({
      model: this.name,
      input: req.input,
      system_instruction: req.systemInstruction,
      store: false,
    });
    return interaction.output_text?.trim() || '';
  }

  async generateJSON<T>(req: AIProviderRequest & { schema: Record<string, unknown> }): Promise<T> {
    const ai = this.getClient();
    const interaction = await ai.interactions.create({
      model: this.name,
      input: req.input,
      system_instruction: req.systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: req.schema,
      },
    });
    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error('Empty structured response from BussuDjuntu AI.');
    }
    return JSON.parse(raw) as T;
  }
}

export const defaultAIProvider: AIProvider = new GeminiInteractionsProvider();

const LANG_NAMES: Record<string, string> = {
  pt: 'Português (natural e atual, adequado à Guiné-Bissau e lusofonia)',
  fr: 'Français',
  en: 'English',
  gcr: 'Crioulo da Guiné-Bissau (Kriol) com nota de clareza em português quando necessário',
};

export interface CaptionSuggestionResult {
  improvedText: string;
  captions: string[];
  hashtags: string[];
}

export interface ModerationResult {
  safe: boolean;
  isSpam: boolean;
  severity: 'low' | 'medium' | 'high';
  categories: string[];
  reason: string;
  recommendation: 'allow' | 'review' | 'block';
}

export interface SemanticSearchResult {
  rankedIds: string[];
  explanation: string;
}

export interface SummaryResult {
  summary: string;
  keyPoints: string[];
}

export interface AdminAssistResult {
  briefing: string;
  priorities: string[];
  suggestedActions: string[];
}

export class BussuAIService {
  constructor(private provider: AIProvider = defaultAIProvider) {}

  getModelName(): string {
    return this.provider.name;
  }

  async draftPost(topic: string, tone: string, language: string): Promise<CaptionSuggestionResult> {
    const targetLang = LANG_NAMES[language] || LANG_NAMES.pt;
    return this.provider.generateJSON<CaptionSuggestionResult>({
      systemInstruction: `És o assistente editorial oficial do BussuDjuntu, uma rede social da Guiné-Bissau conectada ao mundo. Escreve sempre em ${targetLang}. Mantém um tom autêntico, humano, conciso e sem exageros.`,
      input: `Tema ou rascunho: "${topic}". Tom desejado: "${tone}". Cria uma versão principal melhorada (improvedText), 3 sugestões alternativas de legendas curtas (captions) e até 5 hashtags relevantes sem espaço (hashtags, cada uma começando com #).`,
      schema: {
        type: 'object',
        properties: {
          improvedText: { type: 'string' },
          captions: { type: 'array', items: { type: 'string' } },
          hashtags: { type: 'array', items: { type: 'string' } },
        },
        required: ['improvedText', 'captions', 'hashtags'],
      },
    });
  }

  async translateText(text: string, targetLanguage: string): Promise<{ translatedText: string; detectedLanguage: string }> {
    const targetLang = LANG_NAMES[targetLanguage] || LANG_NAMES.pt;
    return this.provider.generateJSON<{ translatedText: string; detectedLanguage: string }>({
      systemInstruction: `És um tradutor multilíngue preciso para o BussuDjuntu. Preserva emojis, menções (@) e hashtags (#).`,
      input: `Traduz o seguinte texto para ${targetLang}:\n\n${text}`,
      schema: {
        type: 'object',
        properties: {
          translatedText: { type: 'string' },
          detectedLanguage: { type: 'string' },
        },
        required: ['translatedText', 'detectedLanguage'],
      },
    });
  }

  async summarizeContent(text: string, language: string): Promise<SummaryResult> {
    const targetLang = LANG_NAMES[language] || LANG_NAMES.pt;
    return this.provider.generateJSON<SummaryResult>({
      systemInstruction: `És o resumidor inteligente do BussuDjuntu. Escreve em ${targetLang}. Sê claro, objetivo e fiel ao conteúdo original.`,
      input: `Resume este conteúdo e extrai até 3 pontos-chave:\n\n${text}`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'keyPoints'],
      },
    });
  }

  async moderateContent(text: string, language: string): Promise<ModerationResult> {
    const targetLang = LANG_NAMES[language] || LANG_NAMES.pt;
    return this.provider.generateJSON<ModerationResult>({
      systemInstruction: `És o sistema de moderação assistida e deteção de spam do BussuDjuntu. Avalia discurso de ódio, assédio, burlas/phishing, spam repetitivo, nudez/exploração ou violência explícita. Responde com o campo reason em ${targetLang}.`,
      input: `Analisa o seguinte texto de publicação ou comentário:\n\n"""\n${text}\n"""`,
      schema: {
        type: 'object',
        properties: {
          safe: { type: 'boolean' },
          isSpam: { type: 'boolean' },
          severity: { type: 'string', enum: ['low', 'medium', 'high'] },
          categories: { type: 'array', items: { type: 'string' } },
          reason: { type: 'string' },
          recommendation: { type: 'string', enum: ['allow', 'review', 'block'] },
        },
        required: ['safe', 'isSpam', 'severity', 'categories', 'reason', 'recommendation'],
      },
    });
  }

  async semanticSearch(
    queryText: string,
    candidates: Array<{ id: string; text: string; kind: string }>,
    language: string,
  ): Promise<SemanticSearchResult> {
    const targetLang = LANG_NAMES[language] || LANG_NAMES.pt;
    if (candidates.length === 0) {
      return { rankedIds: [], explanation: '' };
    }
    const compact = candidates.slice(0, 40).map((c) => ({
      id: c.id,
      kind: c.kind,
      text: c.text.slice(0, 220),
    }));
    return this.provider.generateJSON<SemanticSearchResult>({
      systemInstruction: `És o motor de pesquisa semântica do BussuDjuntu. Ordena apenas IDs existentes por relevância semântica real para a pesquisa (incluindo sinónimos, tema e intenção). Escreve explanation em ${targetLang}.`,
      input: `Pesquisa do utilizador: "${queryText}"\nCandidatos:\n${JSON.stringify(compact)}`,
      schema: {
        type: 'object',
        properties: {
          rankedIds: { type: 'array', items: { type: 'string' } },
          explanation: { type: 'string' },
        },
        required: ['rankedIds', 'explanation'],
      },
    });
  }

  async adminAssistant(
    metricsSummary: Record<string, unknown>,
    question: string,
    language: string,
  ): Promise<AdminAssistResult> {
    const targetLang = LANG_NAMES[language] || LANG_NAMES.pt;
    return this.provider.generateJSON<AdminAssistResult>({
      systemInstruction: `És o copiloto operacional dos administradores do BussuDjuntu. Escreve em ${targetLang}, focado em segurança, crescimento sustentável e moderação.`,
      input: `Métricas reais atuais da plataforma: ${JSON.stringify(metricsSummary)}\nPergunta do administrador: "${question}"`,
      schema: {
        type: 'object',
        properties: {
          briefing: { type: 'string' },
          priorities: { type: 'array', items: { type: 'string' } },
          suggestedActions: { type: 'array', items: { type: 'string' } },
        },
        required: ['briefing', 'priorities', 'suggestedActions'],
      },
    });
  }
}

export const bussuAI = new BussuAIService();
