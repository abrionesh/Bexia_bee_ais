export type PlanId = 'inicial' | 'negocio' | 'agencia';
export type PlanStatus = 'activo' | 'prueba' | 'cancelado';
export type UserRole = 'usuario' | 'admin';

export type BlockId = 'propuesta_valor' | 'servicios' | 'educacion_comunidad' | 'conversion';
export type PlatformType = 'instagram' | 'facebook';
export type PostFormat = 'carrusel' | 'post' | 'reel_guion' | 'historia';
export type PostStatus = 'borrador' | 'programado' | 'publicado' | 'error';

export type AiGenerationMode = 'plantilla' | 'economico' | 'estandar';

export type AiProviderType = 'local' | 'groq' | 'openrouter' | 'gemini';
export type AiCostTier = 'gratis' | 'capa_gratuita' | 'economico' | 'premium';
export type VariantCountOption = 1 | 3 | 5;

export interface AiModelConfigItem {
  id: string;
  provider: AiProviderType;
  modelName: string;
  label: string;
  enabled: boolean;
  priority: number;
  costTier: AiCostTier;
  inputRateEurPer1M: number;
  outputRateEurPer1M: number;
  notes: string;
}

export interface AdminAiConfig {
  models: AiModelConfigItem[];
  dailyBudgetEur: number;
  localHtmlOnlyByDefault: boolean;
  allowPaidAiFallback: boolean;
  defaultVariantCount: VariantCountOption;
  updatedAtIso?: string;
}

export interface MessageTemplateRecord {
  id: string;
  platform: PlatformType;
  format: PostFormat;
  blockId: BlockId;
  title: string;
  skeletonHeadline: string;
  skeletonBody: string;
  skeletonCaption: string;
  skeletonCta: string;
  variants: string[];
  active: boolean;
  updatedAtIso?: string;
}

export interface DailyBudgetStatus {
  date: string;
  spentEur: number;
  budgetEur: number;
  requestsToday: number;
  exhausted: boolean;
  remainingEur: number;
  availableProviders: Record<AiProviderType, boolean>;
}

export interface AiCallUsage {
  model: string;
  provider?: AiProviderType;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostEur: number;
  cacheHit?: boolean;
  zeroCost?: boolean;
  actionLabel?: string;
  timestampIso?: string;
}

export interface ModelTestResult {
  ok: boolean;
  modelId: string;
  provider: AiProviderType;
  modelName: string;
  latencyMs: number;
  outputText: string;
  usage: AiCallUsage;
  error?: string;
}

export interface AiUsageTotals {
  totalRequests: number;
  cachedOrZeroCostCount: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostEur: number;
  estimatedSavedEur: number;
  recentCalls: AiCallUsage[];
}

export type AppView =
  | 'landing'
  | 'campanas'
  | 'marca'
  | 'generando'
  | 'bloques'
  | 'calendario'
  | 'publicaciones'
  | 'planes'
  | 'asexia';

export interface MetaReadyPayload {
  endpoint: string;
  channel: PlatformType;
  publishMode: 'simulated' | 'graph_api_pending';
  readyForGraphApi: boolean;
}

export interface BrandProfile {
  name: string;
  websiteUrl: string;
  sector: string;
  valueProposition: string;
  services: string[];
  tone: string;
  targetAudience: string;
  insufficientInfo?: boolean;
  missingInfoQuestions: string[];
  confirmedDetails: string;
}

export interface BusinessRecord extends BrandProfile {
  id: string;
  ownerId: string;
  status: 'borrador' | 'analizado' | 'generando' | 'listo';
  isDemo: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocalSavedCampaign {
  id: string;
  brand: BrandProfile;
  posts: PostItem[];
  sourceMode: AiGenerationMode | 'reutilizada';
  createdAtIso: string;
}

export interface PostItem {
  id: string;
  businessId: string;
  ownerId: string;
  index: number;
  blockId: BlockId;
  blockLabel: string;
  platform: PlatformType;
  format: PostFormat;
  headline: string;
  bodyText: string;
  caption: string;
  hashtags: string[];
  cta: string;
  imageSuggestion: string;
  scheduledDate: string;
  scheduledTime: string;
  status: PostStatus;
  errorReason: string;
  metaReadyPayload: MetaReadyPayload;
}

export interface EventLogItem {
  id: string;
  ownerId: string;
  businessId: string;
  postId: string;
  eventType:
    | 'url_validated'
    | 'brand_extracted'
    | 'posts_generated'
    | 'post_regenerated'
    | 'block_regenerated'
    | 'post_scheduled'
    | 'meta_publish_simulated'
    | 'meta_publish_error_simulated'
    | 'plan_upgraded'
    | 'admin_action';
  platform: PlatformType | 'system';
  status: 'ok' | 'pending' | 'error';
  summary: string;
  metaEndpointPreview: string;
  createdAtIso: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  plan: PlanId;
  planStatus: PlanStatus;
  simulatedCardLast4: string;
}

export const BLOCK_DEFINITIONS: { id: BlockId; label: string; shortLabel: string; description: string }[] = [
  {
    id: 'propuesta_valor',
    label: 'Bloque 1 · Propuesta de valor y autoridad',
    shortLabel: '1. Propuesta',
    description: 'Presenta tu enfoque diferencial y genera confianza real desde el primer impacto.',
  },
  {
    id: 'servicios',
    label: 'Bloque 2 · Servicios y soluciones',
    shortLabel: '2. Servicios',
    description: 'Detalla qué ofreces y qué problema concreto resuelves sin inventar precios ni promesas.',
  },
  {
    id: 'educacion_comunidad',
    label: 'Bloque 3 · Educación y comunidad',
    shortLabel: '3. Educación',
    description: 'Resuelve dudas frecuentes y comparte criterios útiles para tu audiencia local o sectorial.',
  },
  {
    id: 'conversion',
    label: 'Bloque 4 · Conversión y contacto',
    shortLabel: '4. Conversión',
    description: 'Invita a reservar, escribir o visitar tu negocio por los canales confirmados.',
  },
];

export const FIELD_LIMITS = {
  businessName: 160,
  websiteUrl: 500,
  sector: 120,
  valueProposition: 1200,
  serviceItem: 160,
  servicesMax: 12,
  tone: 300,
  targetAudience: 600,
  questionItem: 280,
  questionsMax: 8,
  confirmedDetails: 1500,
  headline: 240,
  bodyText: 2000,
  caption: 2500,
  hashtagItem: 60,
  hashtagsMax: 15,
  cta: 280,
  imageSuggestion: 800,
  errorReason: 400,
  summary: 500,
} as const;
