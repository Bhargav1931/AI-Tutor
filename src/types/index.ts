export type AnswerMode =
  | 'explain'
  | 'story'
  | 'steps'
  | 'diagram'
  | 'flashcards'
  | 'quiz'
  | 'analogy';

export type BoardType = 'CBSE / NCERT' | 'ICSE' | 'State Board' | 'General K-12';

export type StandardTier = 'tier1_3' | 'tier4_5' | 'tier6_8' | 'tier9_10' | 'tier11_12';

export type SubjectSlug =
  | 'science'
  | 'mathematics'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'social-studies'
  | 'english'
  | 'computer-science';

export type AIProviderId = 'groq' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama' | 'local-rag';

export type ModelSelectionId =
  | 'auto'
  | 'groq-llama-3.3-70b'
  | 'groq-llama-3.1-8b'
  | 'gemini-2.5-flash'
  | 'gemini-2.5-pro'
  | 'gpt-4o-mini'
  | 'gpt-4o'
  | 'claude-sonnet-4-5'
  | 'openrouter-auto'
  | 'ollama-auto'
  | 'ollama-llama3.2'
  | 'ollama-qwen2.5'
  | 'local-rag';

export type UserRole = 'student' | 'developer';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
  standard: number; // 1..12
  board: BoardType;
  preferredMode: AnswerMode;
  preferredModel?: ModelSelectionId;
  createdAt: string;
  updatedAt: string;
  completedChapterIds: string[];
  quizzesTaken: number;
  quizScoreSum: number;
  quizTotalSum: number;
  questionsAsked: number;
  streakDays: number;
  lastActiveDate: string;
  isDemo?: boolean;
}

export type SafeUser = Omit<User, 'passwordHash'>;

export interface KeyTerm {
  term: string;
  definition: string;
}

export interface WorkedExample {
  title: string;
  problem: string;
  solutionSteps: string[];
  answer: string;
}

export interface Callout {
  kind: 'definition' | 'remember' | 'did-you-know' | 'tip';
  title: string;
  text: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  role?: 'core' | 'primary' | 'secondary' | 'outcome' | 'input';
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramSpec {
  title: string;
  layout: 'flow' | 'cycle' | 'concept-map' | 'hierarchy';
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  caption: string;
}

export interface ChapterSection {
  id: string;
  heading: string;
  page: number;
  content: string;
  keyPoints: string[];
  formulas?: string[];
  workedExample?: WorkedExample;
  callout?: Callout;
  keyTerms?: KeyTerm[];
  diagram?: DiagramSpec;
  analogyHint?: string;
  storySeed?: {
    character: string;
    setting: string;
  };
  myth?: {
    myth: string;
    truth: string;
  };
  activity?: {
    title: string;
    time: string;
    steps: string[];
  };
}

export interface TextbookChapter {
  id: string;
  standard: number;
  subjectSlug: SubjectSlug;
  chapterNumber: number;
  title: string;
  bookTitle: string;
  summary: string;
  estimatedMinutes: number;
  pageRange: string;
  difficulty: 'Foundational' | 'Core' | 'Deep Dive';
  tags: string[];
  sections: ChapterSection[];
  source: 'curated' | 'ncert' | 'uploaded';
  sourceKind?: 'curated' | 'ncert' | 'file' | 'url' | 'paste';
  bookCode?: string;
  sourceUrl?: string;
  uploadedBy?: string;
  fileName?: string;
  createdAt: string;
}

export interface TextbookChunk {
  id: string;
  chapterId: string;
  sectionId: string;
  standard: number;
  subjectSlug: SubjectSlug;
  bookTitle: string;
  chapterTitle: string;
  sectionHeading: string;
  page: number;
  chunkIndex: number;
  text: string;
  keywords: string[];
  keyTerms: KeyTerm[];
  formulas: string[];
  workedExample?: WorkedExample;
  diagram?: DiagramSpec;
  analogyHint?: string;
  storySeed?: { character: string; setting: string };
  myth?: { myth: string; truth: string };
  activity?: { title: string; time: string; steps: string[] };
  source: 'curated' | 'ncert' | 'uploaded';
  uploadedBy?: string;
}

export interface Citation {
  index: number;
  chunkId: string;
  chapterId: string;
  sectionId: string;
  chapterTitle: string;
  bookTitle: string;
  sectionHeading: string;
  subjectSlug: SubjectSlug;
  subjectName: string;
  standard: number;
  page: number;
  excerpt: string;
  score: number; // 0..100
}

export type AttachmentKind = 'image' | 'video' | 'audio';

export interface MessageAttachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  durationSec?: number;
  width?: number;
  height?: number;
  caption?: string;
  transcript?: string;
  keyframes?: string[]; // URLs or compact data URLs of extracted video frame thumbnails
  inlineDataUrl?: string; // Compact base64 data URL fallback for serverless multimodal vision/audio
  sampleTopicHint?: string;
}

export interface AnswerSectionBlock {
  heading: string;
  body: string;
  citationIndices?: number[];
}

export interface StoryBlock {
  title: string;
  setting: string;
  character: string;
  beats: Array<{
    heading: string;
    narrative: string;
    conceptLink: string;
  }>;
  takeaway: string;
}

export interface StepBlock {
  stepNumber: number;
  title: string;
  detail: string;
  formula?: string;
  tip?: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AnalogyBlock {
  analogies: Array<{
    title: string;
    everydayThing: string;
    mapping: string;
  }>;
  miniActivity: {
    title: string;
    time: string;
    steps: string[];
  };
  mythBuster: {
    myth: string;
    truth: string;
  };
}

export interface TutorAnswer {
  mode: AnswerMode;
  headline: string;
  intro: string;
  mediaNote?: string;
  sections: AnswerSectionBlock[];
  story?: StoryBlock;
  steps?: StepBlock[];
  diagram?: DiagramSpec;
  flashcards?: FlashcardItem[];
  quiz?: QuizQuestion[];
  analogies?: AnalogyBlock;
  formulas?: string[];
  workedExample?: WorkedExample;
  keyTakeaways: string[];
  examTip?: string;
  followUps: string[];
  engine: AIProviderId;
  engineLabel: string;
  modelUsed?: string;
  confidence: 'high' | 'medium' | 'low';
  grounded: boolean;
  standard: number;
  standardTierLabel: string;
  spokenSummary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  attachments?: MessageAttachment[];
  requestedMode?: AnswerMode;
  answer?: TutorAnswer;
  modeVariants?: Partial<Record<AnswerMode, TutorAnswer>>;
  citations?: Citation[];
  retrievalQuery?: string;
  savedNoteId?: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  standard: number;
  subjectSlug: SubjectSlug | 'all';
  chapterId?: string;
  chapterTitle?: string;
  includeOtherStandards: boolean;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedNote {
  id: string;
  userId: string;
  title: string;
  subjectSlug: SubjectSlug | 'all';
  standard: number;
  chapterId?: string;
  chapterTitle?: string;
  mode: AnswerMode;
  content: string;
  keyTakeaways: string[];
  flashcards?: FlashcardItem[];
  citations?: Citation[];
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: User[];
  uploadedChapters: TextbookChapter[];
  conversations: Conversation[];
  savedNotes: SavedNote[];
}

export interface ProviderConfigStatus {
  id: AIProviderId;
  name: string;
  configured: boolean;
  source: 'env' | 'session' | 'built-in' | 'none';
  maskedKey?: string;
  supports: {
    text: boolean;
    image: boolean;
    video: 'native' | 'keyframes' | 'caption';
    audio: 'native' | 'whisper' | 'transcript';
  };
}

export interface EngineStatus {
  aiProvider: AIProviderId;
  aiLabel: string;
  aiDescription: string;
  storageProvider: 'postgres' | 'postgres-offline' | 'local' | 'vercel-tmp';
  storageLabel: string;
  multimodalCloud: boolean;
  providers: ProviderConfigStatus[];
}

export type BoardTheme = 'chalkboard' | 'whiteboard' | 'paper';
export type BoardLayout = 'big-picture' | 'flow' | 'cycle' | 'breakdown';
export type BoardTone = 'primary' | 'amber' | 'sky' | 'rose' | 'neutral';

export interface BoardNodeElement {
  id: string;
  kind: 'box' | 'ellipse' | 'sticky' | 'formula' | 'banner' | 'header' | 'badge' | 'divider';
  step: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sublabel?: string;
  eyebrow?: string;
  detail?: string;
  tone: BoardTone;
  rotate?: number;
  badgeText?: string;
  citationIndex?: number;
  role?: 'core' | 'input' | 'outcome' | 'primary' | 'secondary';
  seed: number;
}

export interface BoardArrowElement {
  id: string;
  kind: 'arrow';
  step: number;
  fromId?: string;
  toId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  label?: string;
  tone: BoardTone;
  dashed?: boolean;
  seed: number;
}

export type BoardElement = BoardNodeElement | BoardArrowElement;

export interface BoardStep {
  step: number;
  title: string;
  shortTitle: string;
  narration: string;
  takeaway: string;
}

export interface ConceptBoard {
  id: string;
  topic: string;
  title: string;
  oneLiner: string;
  standard: number;
  standardTierLabel: string;
  subjectSlug: SubjectSlug | 'all';
  subjectName: string;
  layout: BoardLayout;
  width: number;
  height: number;
  steps: BoardStep[];
  elements: BoardElement[];
  roughAnalogy?: string;
  formula?: string;
  commonMistake?: { myth: string; truth: string };
  bottomLine: string;
  citations: Citation[];
  grounded: boolean;
  isSyllabusMap?: boolean;
  ncertSource?: {
    bookCode: string;
    bookTitle: string;
    chapterNumber: number;
    pdfUrl: string;
    portalUrl: string;
  };
  engineLabel: string;
  followUps: string[];
  createdAt: string;
}

export interface YouTubeVideoItem {
  videoId: string;
  title: string;
  channel: string;
  url: string;
  embedUrl: string;
  thumbnailUrl: string;
  duration?: string;
  reason?: string;
  minStandard?: number;
  maxStandard?: number;
  verifiedCurated?: boolean;
  pinned?: boolean;
}

export interface YouTubeSearchLink {
  label: string;
  subtitle?: string;
  kind?: 'oneshot' | 'visual' | 'solutions' | 'search';
  query: string;
  url: string;
}

export interface VideoRecommendationResult {
  topic: string;
  standard: number;
  source: 'youtube-api' | 'youtube-live' | 'curated' | 'db-cached' | 'search-only';
  sourceLabel: string;
  videos: YouTubeVideoItem[];
  searchLinks: YouTubeSearchLink[];
}

export interface ChapterCheckPrompt {
  id: string;
  prompt: string;
  hint: string;
}

export interface ChapterStudyPack {
  chapterId: string;
  source: 'curated-text' | 'seed' | 'ai' | 'roadmap';
  engineLabel: string;
  overview: string;
  learningGoals: string[];
  sections: ChapterSection[];
  keyTerms: KeyTerm[];
  formulas: string[];
  steps: StepBlock[];
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
  checkPrompts: ChapterCheckPrompt[];
  roadmapDiagram?: DiagramSpec;
  generatedAt: string;
}
