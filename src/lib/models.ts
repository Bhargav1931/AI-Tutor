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
    description: 'Uses your best connected AI model, or built-in textbook search when offline.',
    badge: 'Recommended',
    supports: { text: true, image: true, video: 'native', audio: 'native' },
  },
  {
    id: 'groq-llama-3.3-70b',
    provider: 'groq',
    apiModel: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B (Groq Free)',
    shortLabel: 'Llama 3.3',
    providerLabel: 'Groq · Open Source',
    description: 'Ultra-fast hosted open-source Llama 3.3 70B — works on Vercel with 1 free API key (no Docker/Ollama needed).',
    badge: 'Free & Fast',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
  },
  {
    id: 'groq-llama-3.1-8b',
    provider: 'groq',
    apiModel: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant (Groq)',
    shortLabel: 'Llama 3.1 8B',
    providerLabel: 'Groq · Open Source',
    description: 'Sub-second open-source Llama 3.1 8B for quick homework summaries and quizzes.',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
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
    id: 'ollama-auto',
    provider: 'ollama',
    apiModel: 'ollama-auto',
    label: 'Ollama (Open-Source Default)',
    shortLabel: 'Ollama',
    providerLabel: 'Ollama · Local',
    description: 'Free self-hosted open-source LLM via OLLAMA_BASE_URL & OLLAMA_CHAT_MODEL (no API key).',
    badge: 'Open Source',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
  },
  {
    id: 'ollama-llama3.2',
    provider: 'ollama',
    apiModel: 'llama3.2:3b',
    label: 'Llama 3.2 3B (Ollama)',
    shortLabel: 'Llama 3.2',
    providerLabel: 'Ollama · Local',
    description: 'Fast open-weights 3B model for textbook explanations, steps, and quizzes.',
    badge: 'Open Source',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
  },
  {
    id: 'ollama-qwen2.5',
    provider: 'ollama',
    apiModel: 'qwen2.5:3b',
    label: 'Qwen 2.5 3B (Ollama)',
    shortLabel: 'Qwen 2.5',
    providerLabel: 'Ollama · Local',
    description: 'Strong open-source math, science, and structured JSON reasoning model.',
    badge: 'Open Source',
    supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
  },
  {
    id: 'local-rag',
    provider: 'local-rag',
    apiModel: 'local-rag',
    label: 'Built-in Textbook Only',
    shortLabel: 'Textbook',
    providerLabel: 'Built-in',
    description: 'Answers strictly from your loaded textbooks with no external API key.',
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
  id: Exclude<AIProviderId, 'local-rag' | 'ollama'>;
  name: string;
  envVar: string;
  placeholder: string;
  docsUrl: string;
  capabilities: string;
  headerName: string;
}> = [
  {
    id: 'groq',
    name: 'Groq (Free Open-Source Llama)',
    envVar: 'GROQ_API_KEY',
    placeholder: 'gsk_…',
    docsUrl: 'https://console.groq.com/keys',
    capabilities: 'Text · Ultra-fast Llama 3.3 70B & 3.1 8B (Free Tier)',
    headerName: 'x-bs-key-groq',
  },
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
