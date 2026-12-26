export type WebsiteKind = 'business' | 'shop' | 'app' | 'landing' | 'portfolio' | 'booking';
export type SourceKey = 'mobbin' | 'pinterest' | 'research';
export type ResearchMode = 'web' | 'ai' | 'both';
export type BuildStyle = 'match' | 'free';
export type PhotoMode = 'none' | 'ai' | 'own';
export type PaletteId = 'original' | 'midnight' | 'glass' | 'clear' | 'nexora';
export type ThemeMode = 'dark' | 'light';
export type UiLang = 'en' | 'fr' | 'es' | 'de' | 'pt' | 'it';
export type TabId = 'design' | 'activity' | 'websites' | 'clients' | 'connections';

export interface Scout {
  id: string;
  source: SourceKey;
  label: string;
  angle: string;
  query: string;
  status: 'waiting' | 'running' | 'done' | 'stopped' | 'failed';
  found: number;
  picks: number;
  error?: string;
  thumbs?: string[];
}

export interface Find {
  id: string;
  title: string;
  url: string;
  img: string;
  thumb?: string;
  source: SourceKey | 'upload';
  scout?: string;
  section?: string;
  take?: string;
  special?: string;
  why?: string;
  score?: number;
  match?: boolean;
  uploaded?: boolean;
  own?: boolean;
  pending?: boolean;
  siteLead?: string;
  siteVer?: number;
  palette?: string[];
  domain?: string;
}

export interface QuestionOption {
  label: string;
  note?: string;
}

export interface DesignQuestion {
  id: string;
  text: string;
  hint?: string;
  multi?: boolean;
  refId?: string;
  refImg?: string;
  refTitle?: string;
  options: (string | QuestionOption)[];
}

export interface AnswerEntry {
  questionId: string;
  question: string;
  selected: string[];
  other?: string;
  round?: number;
}

export interface BuildActivityItem {
  time: string;
  text: string;
  kind?: 'info' | 'step' | 'done' | 'warn';
}

export interface DesignSuggestion {
  id: string;
  from: string;
  text: string;
  applied?: boolean;
}

export interface CopyCheckResult {
  passed: boolean;
  emDashes: number;
  stockWords: string[];
  wordCount: number;
  notes: string[];
}

export interface WebsiteBuild {
  id: string;
  runId: string;
  lead: string;
  ver: number;
  label: string;
  name: string;
  status: 'building' | 'ready' | 'stopped' | 'failed';
  startedAt: string;
  finishedAt?: string;
  error?: string;
  step?: string;
  activity: BuildActivityItem[];
  style: BuildStyle;
  photos: PhotoMode;
  video?: { count: number; duration: number; resolution: string };
  c21?: boolean;
  lang: string;
  extraLangs: string[];
  notes?: string;
  direction?: string;
  promptUsed?: string;
  ownUrls: string[];
  ownShots: string[];
  picks: Find[];
  previewUrl: string;
  coverUrl?: string;
  netlifyUrl?: string;
  netlifySiteId?: string;
  cloudflareUrl?: string;
  cloudflareProject?: string;
  cloudflareDomain?: string;
  clientId?: string;
  clientName?: string;
  parentId?: string;
  revisionOf?: string;
  revisionNum?: number;
  revisionReason?: string;
  model?: string;
  provider?: string;
  checks?: CopyCheckResult;
  suggestions?: DesignSuggestion[];
  saved?: boolean;
  archived?: boolean;
  kind?: WebsiteKind;
  sources?: SourceKey[];
  ownPhotos?: string[];
  generatedImages?: string[];
  usedStitch?: boolean;
  stitchProjectId?: string;
  stitchScreenId?: string;
  stitchScreenshotUrl?: string;
  seoEnabled?: boolean;
  seoKeyword?: string;
  seoLocation?: string;
}

export interface Run {
  id: string;
  name: string;
  brief: string;
  type: WebsiteKind;
  sources: SourceKey[];
  words: string;
  researchMode: ResearchMode;
  picker: 'ask' | 'proceed';
  freeRun?: boolean;
  status: 'idle' | 'searching' | 'stopped' | 'error' | 'ready' | 'failed';
  stage: number; // 1..7
  startedAt: string;
  updatedAt: string;
  finishedAt?: string;
  error?: string;
  scouts: Scout[];
  finds: Find[];
  judgePicks: string[]; // Find IDs
  loved: string[]; // Find IDs
  dropped: string[]; // Find IDs
  questions: DesignQuestion[];
  questionRound: number;
  questionStatus: 'idle' | 'thinking' | 'ready' | 'skipped' | 'stopped' | 'failed';
  questionError?: string;
  answers: AnswerEntry[];
  briefText: string;
  briefStatus: 'idle' | 'writing' | 'ready' | 'stopped' | 'failed';
  briefError?: string;
  briefStale?: boolean;
  briefBasePicks?: string[];
  ownUrls: string[];
  ownShots: string[];
  rebuild?: boolean;
  chosenSite?: string;
  buildDefaults?: {
    style: BuildStyle;
    photos: PhotoMode;
    lang: string;
    extraLangs: string[];
    notes: string;
    c21: boolean;
    seoEnabled?: boolean;
    seoKeyword?: string;
    seoLocation?: string;
  };
  builds: string[]; // WebsiteBuild IDs
  repurposeFrom?: string;
  clientId?: string;
  clientName?: string;
  hasMorePending?: boolean;
}

export type ClientPipelineStage = 'new' | 'designed' | 'sent' | 'won';

export interface SavedClientEmail {
  id: string;
  subject: string;
  body: string;
  buildId?: string;
  createdAt: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  businessType: string;
  city: string;
  country: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  rating?: number;
  reviews?: number;
  firstLook?: string;
  opportunity: number; // 0..100
  opportunityReason?: string;
  runId?: string;
  buildId?: string;
  pipelineStage?: ClientPipelineStage;
  savedEmails?: SavedClientEmail[];
  emailStatus?: 'none' | 'drafted' | 'sent';
  createdAt: string;
}

export interface ClientMissionState {
  status: 'idle' | 'running' | 'done' | 'error' | 'needs_key';
  businessType: string;
  country: string;
  city: string;
  pages: number;
  agents: {
    id: 'scout' | 'analyst' | 'ranker' | 'messenger';
    name: string;
    status: 'waiting' | 'working' | 'done' | 'error';
    note: string;
  }[];
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  foundCount?: number;
}

export interface ConnectionItem {
  id: string;
  name: string;
  status: 'ready' | 'connected' | 'not_connected' | 'error';
  summary: string;
  detail?: string;
  canConfigure: boolean;
  meta?: Record<string, string | number | boolean | undefined>;
}

export interface SettingsState {
  theme: ThemeMode;
  palette: PaletteId;
  uiLang: UiLang;
  model: string;
  provider: string;
  lastUpdated?: string;
}

export interface TrashItem {
  id: string;
  kind: 'run' | 'website';
  title: string;
  deletedAt: string;
  expiresAt: string;
  meta?: string;
}

export interface VenariMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
}

export interface BrandKit {
  colors: { role: string; hex: string }[];
  fonts: { role: string; family: string }[];
  radius?: string;
  cssVariables: string;
}

export interface FlowPromptItem {
  slot: string;
  ratio: string;
  prompt: string;
  cliCommand?: string;
}

export interface SeoCheckItem {
  id: string;
  label: string;
  category: 'seo' | 'aeo' | 'files';
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface SeoAuditReport {
  score: number;
  title: string;
  description: string;
  canonical: string;
  schemaTypes: string[];
  faqCount: number;
  checks: SeoCheckItem[];
  files: {
    robots: boolean;
    sitemap: boolean;
    llms: boolean;
  };
  robotsContent?: string;
  sitemapContent?: string;
  llmsContent?: string;
  robotsUrl?: string;
  sitemapUrl?: string;
  llmsUrl?: string;
}

export interface StoryData {
  build: WebsiteBuild;
  run: Run;
  pickedFinds: Find[];
  promptsUsed: { step: string; prompt: string }[];
  reviewScores: { label: string; score: number; note: string }[];
  brandKit?: BrandKit;
  flowPrompts?: FlowPromptItem[];
  seoReport?: SeoAuditReport;
}

export interface SavedDesignItem {
  id: string;
  buildId: string;
  savedAt: string;
}

export interface AppBootstrap {
  runs: Run[];
  websites: WebsiteBuild[];
  savedDesigns: SavedDesignItem[];
  clients: ClientRecord[];
  mission: ClientMissionState;
  connections: ConnectionItem[];
  settings: SettingsState;
  trashCount: number;
}
