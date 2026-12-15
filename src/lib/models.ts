import type { AIProviderId, ModelSelectionId } from '@/types';

export interface ModelCatalogItem {
  id: ModelSelectionId;
  provider: AIProviderId | 'auto';
  apiModel: string;
  label: string;
  shortLabel: string;
  providerLabel: string;
  description: string;
  badge?: string;
  supports: {
    text: boolean;
    image: boolean;
    video: 'native' | 'keyframes' | 'caption';
    audio: 'native' | 'whisper' | 'transcript';
  };
}

export const MODEL_CATALOG: ModelCatalogItem[] = [
  {
    id: 'auto',
    provider: 'auto',
    apiModel: 'auto',
    label: 'Auto (Best Available)',
    shortLabel: 'Auto',
    providerLabel: 'Smart Router',
    description: 'Uses your best connected multimodal AI model, or Local Textbook RAG when offline.',
    badge: 'Recommended',
    supports: { text: true, image: true, video: 'native', audio: 'native' },
  },
  {
    id: 'gemini-2.5-flash',
    provider: 'gemini',
    apiModel: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    shortLabel: 'Gemini Flash',
    providerLabel: 'Google',
    description: 'Fast native multimodal model — reads text, photos, video clips, and voice directly.',
    badge: 'Native Video/Audio',
    supports: { text: true, image: true, video: 'native', audio: 'native' },
  },
  {
    id: 'gemini-2.5-pro',
    provider: 'gemini',
    apiModel: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    shortLabel: 'Gemini Pro',
    providerLabel: 'Google',
    description: 'Deep reasoning for Class 9–12 derivations, proofs, and complex diagrams.',
    supports: { text: true, image: true, video: 'native', audio: 'native' },
  },
  {
    id: 'gpt-4o-mini',
    provider: 'openai',
    apiModel: 'gpt-4o-mini',
    label: 'GPT-4o mini',
    shortLabel: 'GPT-4o mini',
    providerLabel: 'OpenAI',
    description: 'Crisp explanations with vision for images & video keyframes plus Whisper voice.',
    supports: { text: true, image: true, video: 'keyframes', audio: 'whisper' },
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    apiModel: 'gpt-4o',
    label: 'GPT-4o',
    shortLabel: 'GPT-4o',
    providerLabel: 'OpenAI',
    description: 'High-accuracy vision for handwritten homework, diagrams, and step-by-step math.',
    supports: { text: true, image: true, video: 'keyframes', audio: 'whisper' },
  },
  {
    id: 'claude-sonnet-4-5',
    provider: 'anthropic',
    apiModel: 'claude-sonnet-4-5',
    label: 'Claude Sonnet 4.5',
    shortLabel: 'Claude Sonnet',
    providerLabel: 'Anthropic',
    description: 'Thoughtful Socratic teaching tone with strong image & video keyframe vision.',
    supports: { text: true, image: true, video: 'keyframes', audio: 'transcript' },
  },
  {
    id: 'openrouter-auto',
    provider: 'openrouter',
    apiModel: 'google/gemini-2.0-flash-001',
    label: 'OpenRouter Multimodal',
    shortLabel: 'OpenRouter',
    providerLabel: 'OpenRouter',
    description: 'Route through OpenRouter with one key (configurable via OPENROUTER_MODEL).',
    supports: { text: true, image: true, video: 'keyframes', audio: 'transcript' },
  },
  {
    id: 'local-rag',
    provider: 'local-rag',
    apiModel: 'local-rag',
    label: 'Local Textbook RAG',
    shortLabel: 'Local RAG',
    providerLabel: 'Built-in',
    description: 'Always-available offline hybrid BM25 + TF-IDF textbook retrieval & 7-mode synthesis.',
    badge: 'Offline',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
  },
];

export const MODEL_SELECTION_IDS = MODEL_CATALOG.map((m) => m.id) as [
  ModelSelectionId,
  ...ModelSelectionId[],
];

export function getModelMeta(id?: string): ModelCatalogItem {
  return MODEL_CATALOG.find((m) => m.id === id) ?? MODEL_CATALOG[0];
}

export const CLOUD_PROVIDERS: Array<{
  id: Exclude<AIProviderId, 'local-rag'>;
  name: string;
  envVar: string;
  placeholder: string;
  docsUrl: string;
  capabilities: string;
  headerName: string;
}> = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    envVar: 'GEMINI_API_KEY',
    placeholder: 'AIzaSy…',
    docsUrl: 'https://aistudio.google.com/apikey',
    capabilities: 'Text · Images · Native Video · Native Audio',
    headerName: 'x-bs-key-gemini',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
    placeholder: 'sk-proj-…',
    docsUrl: 'https://platform.openai.com/api-keys',
    capabilities: 'Text · Images · Video Keyframes · Whisper Voice',
    headerName: 'x-bs-key-openai',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    envVar: 'ANTHROPIC_API_KEY',
    placeholder: 'sk-ant-…',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    capabilities: 'Text · Images · Video Keyframes · Live Voice Transcript',
    headerName: 'x-bs-key-anthropic',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    envVar: 'OPENROUTER_API_KEY',
    placeholder: 'sk-or-v1-…',
    docsUrl: 'https://openrouter.ai/keys',
    capabilities: 'Text · Images · Video Keyframes · Multi-model Gateway',
    headerName: 'x-bs-key-openrouter',
  },
];
