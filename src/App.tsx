import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut } from 'firebase/auth';
import { CheckCircle2, Cloud, Plus } from 'lucide-react';
import { AiUsageBar } from './components/AiUsageBar';
import { AsExiaAdminView } from './components/AsExiaAdminView';
import { AuthModal } from './components/AuthModal';
import { BlocksReviewView } from './components/BlocksReviewView';
import { BrandReviewStep } from './components/BrandReviewStep';
import { CalendarView } from './components/CalendarView';
import { CampaignsView } from './components/CampaignsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderNav } from './components/HeaderNav';
import { LandingView } from './components/LandingView';
import { PlansBillingView } from './components/PlansBillingView';
import { PostsDashboardView } from './components/PostsDashboardView';
import { ProgressiveGenerator } from './components/ProgressiveGenerator';
import { DEMO_PRESETS, type DemoPreset } from './data/demoPresets';
import {
  DEFAULT_ADMIN_AI_CONFIG,
  DEFAULT_MESSAGE_TEMPLATES,
} from './data/messageTemplates';
import { auth } from './lib/firebase';
import {
  ensureUserProfile,
  fetchBusinessPostsOnce,
  logFirestoreEvent,
  saveMessageTemplate,
  saveNewBusinessAndPosts,
  saveSystemAiConfig,
  subscribeAdminUsers,
  subscribeBusinessPosts,
  subscribeEvents,
  subscribeMessageTemplates,
  subscribeSystemAiConfig,
  subscribeUserBusinesses,
  updateBusinessBrand,
  updatePostInFirestore,
  upgradeUserPlanSimulated,
} from './services/firestoreService';
import {
  BLOCK_DEFINITIONS,
  type AdminAiConfig,
  type AiCallUsage,
  type AiGenerationMode,
  type AiUsageTotals,
  type AppView,
  type BlockId,
  type BrandProfile,
  type BusinessRecord,
  type DailyBudgetStatus,
  type EventLogItem,
  type LocalSavedCampaign,
  type MessageTemplateRecord,
  type ModelTestResult,
  type PlanId,
  type PostItem,
  type UserProfile,
  type VariantCountOption,
} from './types';
import {
  buildZeroCostCampaignPosts,
  shiftPostsForReuse,
} from './utils/zeroCostGenerator';

const USAGE_STORAGE_KEY = 'bexia_ai_usage_v1';
const LOCAL_CAMPAIGNS_STORAGE_KEY = 'bexia_local_campaigns_v1';

const EMPTY_USAGE: AiUsageTotals = {
  totalRequests: 0,
  cachedOrZeroCostCount: 0,
  inputTokens: 0,
  outputTokens: 0,
  totalTokens: 0,
  estimatedCostEur: 0,
  estimatedSavedEur: 0,
  recentCalls: [],
};

function loadInitialUsage(): AiUsageTotals {
  try {
    const raw = localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return EMPTY_USAGE;
    const parsed = JSON.parse(raw) as Partial<AiUsageTotals>;
    return {
      ...EMPTY_USAGE,
      ...parsed,
      recentCalls: Array.isArray(parsed.recentCalls) ? parsed.recentCalls.slice(0, 12) : [],
    };
  } catch {
    return EMPTY_USAGE;
  }
}

function loadLocalCampaigns(): LocalSavedCampaign[] {
  try {
    const raw = localStorage.getItem(LOCAL_CAMPAIGNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function MainApp() {
  const [view, setView] = useState<AppView>('landing');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMsg, setAuthContextMsg] = useState('');

  // Datos persistidos en Firestore
  const [firestoreBusinesses, setFirestoreBusinesses] = useState<BusinessRecord[]>([]);
  const [firestorePosts, setFirestorePosts] = useState<PostItem[]>([]);
  const [firestoreEvents, setFirestoreEvents] = useState<EventLogItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);

  // Estado local / borrador activo
  const [activeBusinessId, setActiveBusinessId] = useState<string>('');
  const [draftBrand, setDraftBrand] = useState<BrandProfile>(DEMO_PRESETS[0].brand);
  const [localPosts, setLocalPosts] = useState<PostItem[]>(DEMO_PRESETS[0].posts);
  const [localEvents, setLocalEvents] = useState<EventLogItem[]>(DEMO_PRESETS[0].events);
  const [isDemoWorkspace, setIsDemoWorkspace] = useState(true);
  const [localPlan, setLocalPlan] = useState<PlanId>('inicial');
  const [extractionSource, setExtractionSource] = useState<
    'local-html' | 'ai' | 'manual' | 'demo'
  >('demo');
  const [refiningWithAi, setRefiningWithAi] = useState(false);

  // Configuración multi-modelo, tope diario, plantillas y variantes
  const [adminAiConfig, setAdminAiConfig] = useState<AdminAiConfig>(DEFAULT_ADMIN_AI_CONFIG);
  const [dailyBudget, setDailyBudget] = useState<DailyBudgetStatus | null>(null);
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplateRecord[]>(
    DEFAULT_MESSAGE_TEMPLATES
  );
  const [variantCount, setVariantCount] = useState<VariantCountOption>(
    DEFAULT_ADMIN_AI_CONFIG.defaultVariantCount
  );

  // Estados de análisis y generación progresiva
  const [analyzingUrl, setAnalyzingUrl] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [urlWarning, setUrlWarning] = useState('');
  const [validatedSiteMeta, setValidatedSiteMeta] = useState<{
    normalizedUrl: string;
    title?: string;
    description?: string;
  } | null>(null);
  const [genBlockIndex, setGenBlockIndex] = useState(0);
  const [genStatusMsg, setGenStatusMsg] = useState('');
  const [genError, setGenError] = useState('');
  const [generatedStreamPosts, setGeneratedStreamPosts] = useState<PostItem[]>([]);
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [savingToCloud, setSavingToCloud] = useState(false);

  // Por defecto: Plantillas contextuales (0 €) para evitar gasto automático en APIs
  const [aiMode, setAiMode] = useState<AiGenerationMode>('plantilla');
  const [aiUsage, setAiUsage] = useState<AiUsageTotals>(loadInitialUsage);
  const [localCampaigns, setLocalCampaigns] = useState<LocalSavedCampaign[]>(loadLocalCampaigns);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 6000);
  }

  function recordAiUsage(call: AiCallUsage, savedEurIfFree = 0) {
    setAiUsage((prev) => {
      const isFree = Boolean(call.cacheHit || call.zeroCost);
      const next: AiUsageTotals = {
        totalRequests: prev.totalRequests + (isFree ? 0 : 1),
        cachedOrZeroCostCount: prev.cachedOrZeroCostCount + (isFree ? 1 : 0),
        inputTokens: prev.inputTokens + (call.inputTokens || 0),
        outputTokens: prev.outputTokens + (call.outputTokens || 0),
        totalTokens: prev.totalTokens + (call.totalTokens || 0),
        estimatedCostEur: Number((prev.estimatedCostEur + (call.estimatedCostEur || 0)).toFixed(6)),
        estimatedSavedEur: Number((prev.estimatedSavedEur + savedEurIfFree).toFixed(6)),
        recentCalls: [
          {
            ...call,
            timestampIso: call.timestampIso || new Date().toISOString(),
          },
          ...prev.recentCalls,
        ].slice(0, 12),
      };
      try {
        localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignoramos cuota de almacenamiento
      }
      return next;
    });
  }

  function saveLocalCampaign(
    id: string,
    brand: BrandProfile,
    posts: PostItem[],
    sourceMode: LocalSavedCampaign['sourceMode']
  ) {
    setLocalCampaigns((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      const next: LocalSavedCampaign[] = [
        {
          id,
          brand,
          posts,
          sourceMode,
          createdAtIso: new Date().toISOString(),
        },
        ...filtered,
      ].slice(0, 12);
      try {
        localStorage.setItem(LOCAL_CAMPAIGNS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignoramos cuota de almacenamiento
      }
      return next;
    });
  }

  // Cargar estado inicial del presupuesto diario y configuración del servidor
  useEffect(() => {
    void fetch('/api/ai-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.budget) setDailyBudget(data.budget as DailyBudgetStatus);
        if (data.config && Array.isArray(data.config.models)) {
          setAdminAiConfig(data.config as AdminAiConfig);
          setVariantCount((data.config as AdminAiConfig).defaultVariantCount || 3);
        }
      })
      .catch(() => {
        // ignoramos fallo temporal
      });
  }, []);

  // Listener de Firebase Authentication
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setFirestoreBusinesses([]);
        setFirestorePosts([]);
        setFirestoreEvents([]);
        setAdminUsers([]);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
        setLocalPlan(profile.plan);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Listeners de Firestore cuando authReady && user
  useEffect(() => {
    if (!authReady || !user) return;
    const isAdmin = user.role === 'admin';

    const unsubBiz = subscribeUserBusinesses(user.uid, isAdmin, (list) => {
      setFirestoreBusinesses(list);
      if (list.length > 0 && !activeBusinessId && isDemoWorkspace) {
        setActiveBusinessId(list[0].id);
        setDraftBrand({
          name: list[0].name,
          websiteUrl: list[0].websiteUrl,
          sector: list[0].sector,
          valueProposition: list[0].valueProposition,
          services: list[0].services,
          tone: list[0].tone,
          targetAudience: list[0].targetAudience,
          insufficientInfo: list[0].missingInfoQuestions.length > 0,
          missingInfoQuestions: list[0].missingInfoQuestions,
          confirmedDetails: list[0].confirmedDetails,
        });
        setIsDemoWorkspace(false);
        setExtractionSource('manual');
      }
    });

    const unsubEvents = subscribeEvents(user.uid, isAdmin, (evList) => {
      setFirestoreEvents(evList);
    });

    const unsubSysConfig = subscribeSystemAiConfig((cfg) => {
      if (cfg && cfg.models.length > 0) {
        setAdminAiConfig(cfg);
        setVariantCount(cfg.defaultVariantCount);
        void fetch('/api/admin/ai-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((res) => {
            if (res?.budget) setDailyBudget(res.budget);
          })
          .catch(() => {
            // ignorar
          });
      }
    });

    const unsubTemplates = subscribeMessageTemplates(isAdmin, (remoteTpls) => {
      if (remoteTpls.length > 0) {
        const map = new Map<string, MessageTemplateRecord>();
        for (const d of DEFAULT_MESSAGE_TEMPLATES) map.set(d.id, d);
        for (const r of remoteTpls) map.set(r.id, r);
        setMessageTemplates(Array.from(map.values()));
      }
    });

    let unsubUsers: (() => void) | undefined;
    if (isAdmin) {
      unsubUsers = subscribeAdminUsers((uList) => setAdminUsers(uList));
    }

    return () => {
      unsubBiz();
      unsubEvents();
      unsubSysConfig();
      unsubTemplates();
      if (unsubUsers) unsubUsers();
    };
  }, [authReady, user]);

  // Listener de publicaciones del negocio activo en Firestore
  useEffect(() => {
    if (!authReady || !user || !activeBusinessId || isDemoWorkspace) {
      setFirestorePosts([]);
      return;
    }

    const unsubPosts = subscribeBusinessPosts(
      activeBusinessId,
      user.uid,
      user.role === 'admin',
      (list) => {
        setFirestorePosts(list);
      }
    );
    return () => unsubPosts();
  }, [authReady, user, activeBusinessId, isDemoWorkspace]);

  const FREE_REGEN_LIMIT = 5;
  const activePlan: PlanId = user ? user.plan : localPlan;

  const isPersistedWorkspace = Boolean(user && activeBusinessId && !isDemoWorkspace);
  const currentPosts = isPersistedWorkspace ? firestorePosts : localPosts;
  const currentEvents = useMemo(() => {
    if (user && firestoreEvents.length > 0) return firestoreEvents;
    return localEvents;
  }, [user, firestoreEvents, localEvents]);

  const regenUsedCount = useMemo(
    () =>
      currentEvents.filter(
        (ev) => ev.eventType === 'post_regenerated' || ev.eventType === 'block_regenerated'
      ).length,
    [currentEvents]
  );

  const currentBusinessesList: BusinessRecord[] = useMemo(() => {
    if (user && firestoreBusinesses.length > 0) return firestoreBusinesses;
    return [
      {
        ...draftBrand,
        id: activeBusinessId || 'demo_local',
        ownerId: user?.uid || 'demo_user',
        status: 'listo',
        isDemo: isDemoWorkspace,
      },
    ];
  }, [user, firestoreBusinesses, draftBrand, activeBusinessId, isDemoWorkspace]);

  function pushLocalEvent(ev: Omit<EventLogItem, 'id' | 'createdAtIso'>) {
    setLocalEvents((prev) => [
      {
        ...ev,
        id: `ev_local_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        createdAtIso: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  // Paso 1 + 2: Validar URL y extraer marca en local (0 € por defecto)
  async function handleValidateAndAnalyzeUrl(rawUrl: string) {
    setUrlError('');
    setAnalysisError('');
    setUrlWarning('');
    setValidatedSiteMeta(null);
    if (!rawUrl.trim()) {
      setUrlError('Introduce la dirección web de tu negocio (por ejemplo, https://tunegocio.es).');
      return;
    }

    setAnalyzingUrl(true);
    try {
      const valRes = await fetch('/api/validate-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: rawUrl }),
      });
      const valData = await valRes.json();
      if (!valRes.ok || !valData.valid) {
        setUrlError(valData.error || 'No pudimos validar esa dirección web.');
        return;
      }

      setValidatedSiteMeta({
        normalizedUrl: valData.normalizedUrl,
        title: valData.title || '',
        description: valData.description || '',
      });

      if (valData.warning) {
        setUrlWarning(valData.warning);
      }

      const useAi = !adminAiConfig.localHtmlOnlyByDefault;
      const brandRes = await fetch('/api/analyze-brand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: valData.normalizedUrl, useAi }),
      });
      const brandData = await brandRes.json();
      if (brandData.budget) {
        setDailyBudget(brandData.budget);
      }
      if (!brandRes.ok) {
        setAnalysisError(brandData.error || 'No se pudo analizar la información de la web.');
        return;
      }

      if (brandData.usage) {
        recordAiUsage(
          {
            ...brandData.usage,
            actionLabel: `Lectura web · ${brandData.brand?.name || valData.normalizedUrl}`,
          },
          brandData.cacheHit || brandData.usage.zeroCost ? 0.0004 : 0
        );
      }

      const nextBrand: BrandProfile = {
        name: brandData.brand.name,
        websiteUrl: brandData.normalizedUrl,
        sector: brandData.brand.sector,
        valueProposition: brandData.brand.valueProposition,
        services: brandData.brand.services,
        tone: brandData.brand.tone,
        targetAudience: brandData.brand.targetAudience,
        insufficientInfo: brandData.brand.insufficientInfo,
        missingInfoQuestions: brandData.brand.missingInfoQuestions || [],
        confirmedDetails: '',
      };

      setActiveBusinessId('');
      setIsDemoWorkspace(false);
      setExtractionSource(brandData.extractionSource === 'ai' ? 'ai' : 'local-html');
      setDraftBrand(nextBrand);
      setLocalPosts([]);
      setView('marca');

      if (user) {
        await logFirestoreEvent({
          ownerId: user.uid,
          businessId: 'pendiente',
          eventType: 'brand_extracted',
          platform: 'system',
          status: 'ok',
          summary: `URL validada y resumen extraído (${brandData.extractionSource === 'ai' ? 'IA' : 'HTML local 0 €'}) para ${nextBrand.name}.`,
          metaEndpointPreview: 'BEXIA_PIPELINE /brand-extract',
        });
      } else {
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: 'pendiente',
          postId: '',
          eventType: 'brand_extracted',
          platform: 'system',
          status: 'ok',
          summary: `URL validada y resumen extraído para ${nextBrand.name}.`,
          metaEndpointPreview: 'BEXIA_PIPELINE /brand-extract',
        });
      }
    } catch {
      setAnalysisError(
        'Error de conexión al analizar la web. Puedes reintentar o completar el resumen manualmente.'
      );
    } finally {
      setAnalyzingUrl(false);
    }
  }

  // Botón opcional explícito para refinar con IA
  async function handleRefineBrandWithAi() {
    if (!draftBrand.websiteUrl) return;
    setRefiningWithAi(true);
    try {
      const res = await fetch('/api/analyze-brand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: draftBrand.websiteUrl,
          manualNotes: draftBrand.confirmedDetails,
          useAi: true,
          forceRefresh: true,
        }),
      });
      const data = await res.json();
      if (data.budget) setDailyBudget(data.budget);
      if (!res.ok) {
        showToast(data.error || 'No se pudo refinar con IA. Puedes seguir gratis con los datos actuales.');
        return;
      }
      if (data.usage) {
        recordAiUsage({
          ...data.usage,
          actionLabel: `Refinado IA de marca · ${draftBrand.name}`,
        });
      }
      setExtractionSource('ai');
      setDraftBrand((prev) => ({
        ...prev,
        name: data.brand?.name || prev.name,
        sector: data.brand?.sector || prev.sector,
        valueProposition: data.brand?.valueProposition || prev.valueProposition,
        services:
          Array.isArray(data.brand?.services) && data.brand.services.length > 0
            ? data.brand.services
            : prev.services,
        tone: data.brand?.tone || prev.tone,
        targetAudience: data.brand?.targetAudience || prev.targetAudience,
        insufficientInfo: Boolean(data.brand?.insufficientInfo),
        missingInfoQuestions: data.brand?.missingInfoQuestions || prev.missingInfoQuestions,
      }));
      showToast('Resumen refinado con el modelo configurado.');
    } catch {
      showToast('No se pudo conectar con el servidor para refinar. Puedes continuar a 0 €.');
    } finally {
      setRefiningWithAi(false);
    }
  }

  function handleContinueManually(rawUrl: string) {
    const normalized =
      validatedSiteMeta?.normalizedUrl ||
      (/^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`);
    let fallbackName = 'Mi negocio';
    try {
      fallbackName = validatedSiteMeta?.title || new URL(normalized).hostname.replace(/^www\./, '');
    } catch {
      // mantenemos fallbackName
    }
    setActiveBusinessId('');
    setIsDemoWorkspace(false);
    setExtractionSource('manual');
    setDraftBrand({
      name: fallbackName.slice(0, 120),
      websiteUrl: normalized,
      sector: '',
      valueProposition: validatedSiteMeta?.description || '',
      services: [],
      tone: 'Cercano y profesional',
      targetAudience: '',
      insufficientInfo: true,
      missingInfoQuestions: [
        '¿Qué servicios principales ofreces y en qué ciudad o zona trabajas?',
        '¿Cómo prefieres que contacten contigo los clientes (web, teléfono o mensaje directo)?',
      ],
      confirmedDetails: '',
    });
    setLocalPosts([]);
    setAnalysisError('');
    setUrlError('');
    setView('marca');
  }

  function handleSelectDemoPreset(preset: DemoPreset) {
    setIsDemoWorkspace(true);
    setExtractionSource('demo');
    setActiveBusinessId(preset.id);
    setDraftBrand({ ...preset.brand });
    setLocalPosts([...preset.posts]);
    setLocalEvents([...preset.events]);
    setView('bloques');
    showToast(`Cargado ejemplo navegable: ${preset.title} (20 publicaciones).`);
  }

  // Paso 4: Generación progresiva de 20 publicaciones (Plantillas 0 € por defecto o IA bajo orden)
  async function handleStartProgressiveGeneration() {
    setGenError('');
    setGeneratedStreamPosts([]);
    setGenBlockIndex(1);

    const todayStr = new Date().toISOString().slice(0, 10);

    if (aiMode === 'plantilla') {
      const localId = `local_tpl_${Date.now().toString(36)}`;
      const templatePosts = buildZeroCostCampaignPosts(
        draftBrand,
        todayStr,
        localId,
        user?.uid || 'demo_user',
        messageTemplates
      );

      recordAiUsage(
        {
          model: 'plantilla-local',
          provider: 'local',
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          estimatedCostEur: 0,
          zeroCost: true,
          actionLabel: `20 piezas en plantilla · ${draftBrand.name}`,
        },
        0.0018
      );

      if (user) {
        if (activePlan === 'inicial' && firestoreBusinesses.length >= 1) {
          setLocalPosts(templatePosts);
          setActiveBusinessId(localId);
          setIsDemoWorkspace(false);
          saveLocalCampaign(localId, draftBrand, templatePosts, 'plantilla');
          showToast('20 piezas generadas a 0 € en vista previa (límite de 1 negocio en plan Inicial).');
        } else {
          const saved = await saveNewBusinessAndPosts(user.uid, draftBrand, templatePosts, false);
          setActiveBusinessId(saved.businessId);
          setIsDemoWorkspace(false);
          setLocalPosts(saved.posts);
          showToast('20 publicaciones generadas desde plantillas (0 €) y guardadas en Firebase.');
        }
      } else {
        setLocalPosts(templatePosts);
        setActiveBusinessId(localId);
        setIsDemoWorkspace(false);
        saveLocalCampaign(localId, draftBrand, templatePosts, 'plantilla');
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: localId,
          postId: '',
          eventType: 'posts_generated',
          platform: 'system',
          status: 'ok',
          summary: `Generadas ${templatePosts.length} piezas con plantillas sin IA (0 €) para ${draftBrand.name}.`,
          metaEndpointPreview: 'BEXIA_TEMPLATE /zero-cost-20',
        });
        showToast('20 publicaciones generadas desde plantillas (0,0000 €).');
      }
      setView('bloques');
      return;
    }

    setGenStatusMsg(
      aiMode === 'economico'
        ? 'Generando los 4 bloques según el orden de modelos configurado...'
        : 'Conectando con el motor editorial de BexIA...'
    );
    setView('generando');

    try {
      const templateGuides = messageTemplates
        .filter((t) => t.active)
        .slice(0, 4)
        .map((t) => `${t.platform}/${t.format}: ${t.skeletonHeadline}`)
        .join(' | ');

      const response = await fetch('/api/generate-posts-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: draftBrand,
          startDate: todayStr,
          aiMode,
          templateGuides,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('No se pudo iniciar la generación progresiva de publicaciones.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulated: PostItem[] = [];
      let streamUsage: AiCallUsage | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const lines = chunk.split('\n');
          let evType = 'message';
          let dataRaw = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) evType = line.slice(7).trim();
            if (line.startsWith('data: ')) dataRaw = line.slice(6).trim();
          }
          if (!dataRaw) continue;
          const payload = JSON.parse(dataRaw);

          if (evType === 'progress') {
            setGenBlockIndex(payload.blockIndex || 1);
            setGenStatusMsg(payload.message || 'Generando bloque...');
          } else if (evType === 'block') {
            const incomingPosts: PostItem[] = (payload.posts || []).map(
              (p: Omit<PostItem, 'id' | 'businessId' | 'ownerId'>) => ({
                ...p,
                id: `local_p_${p.index}`,
                businessId: activeBusinessId || 'local_biz',
                ownerId: user?.uid || 'demo_user',
              })
            );
            accumulated = [...accumulated, ...incomingPosts];
            setGeneratedStreamPosts([...accumulated]);
          } else if (evType === 'done') {
            if (payload.usage) streamUsage = payload.usage as AiCallUsage;
            if (payload.budget) setDailyBudget(payload.budget as DailyBudgetStatus);
          } else if (evType === 'error') {
            if (payload.budget) setDailyBudget(payload.budget as DailyBudgetStatus);
            throw new Error(payload.message || 'Error en la generación con IA.');
          }
        }
      }

      if (accumulated.length === 0) {
        throw new Error('No se recibieron publicaciones generadas. Puedes cambiar al modo Plantillas (0 €).');
      }

      if (streamUsage) {
        recordAiUsage({
          ...streamUsage,
          actionLabel: `20 piezas (${aiMode === 'economico' ? 'Ultra-económico' : 'Estándar'}) · ${draftBrand.name}`,
        });
      }

      const localGenId = `local_gen_${Date.now().toString(36)}`;
      if (user) {
        if (activePlan === 'inicial' && firestoreBusinesses.length >= 1) {
          setLocalPosts(accumulated);
          setActiveBusinessId(localGenId);
          setIsDemoWorkspace(false);
          saveLocalCampaign(localGenId, draftBrand, accumulated, aiMode);
          showToast(
            'Generado en vista previa. El plan Inicial permite 1 negocio guardado en Firebase.'
          );
        } else {
          setGenStatusMsg('Guardando negocio y 20 publicaciones en Cloud Firestore...');
          const saved = await saveNewBusinessAndPosts(user.uid, draftBrand, accumulated, false);
          setActiveBusinessId(saved.businessId);
          setIsDemoWorkspace(false);
          setLocalPosts(saved.posts);
          showToast('Negocio y 20 publicaciones guardados en Firebase.');
        }
      } else {
        setLocalPosts(accumulated);
        setActiveBusinessId(localGenId);
        setIsDemoWorkspace(false);
        saveLocalCampaign(localGenId, draftBrand, accumulated, aiMode);
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: localGenId,
          postId: '',
          eventType: 'posts_generated',
          platform: 'system',
          status: 'ok',
          summary: `Generadas ${accumulated.length} publicaciones para ${draftBrand.name}.`,
          metaEndpointPreview: 'BEXIA_PIPELINE /generate-20',
        });
      }

      setView('bloques');
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : 'Error inesperado durante la generación.'
      );
    }
  }

  async function handleSaveLocalWorkspaceToCloud() {
    if (!user) {
      setAuthContextMsg('Inicia sesión para guardar este negocio y sus 20 publicaciones en tu cuenta.');
      setAuthModalOpen(true);
      return;
    }
    if (activePlan === 'inicial' && firestoreBusinesses.length >= 1) {
      showToast('El plan Inicial permite 1 negocio guardado. Pasa al plan Negocio para guardar más marcas.');
      setView('planes');
      return;
    }
    setSavingToCloud(true);
    try {
      const saved = await saveNewBusinessAndPosts(
        user.uid,
        draftBrand,
        currentPosts,
        isDemoWorkspace
      );
      setActiveBusinessId(saved.businessId);
      setIsDemoWorkspace(false);
      showToast('Espacio guardado correctamente en Firebase Firestore.');
    } finally {
      setSavingToCloud(false);
    }
  }

  async function handleUpdatePost(
    post: PostItem,
    updates: Partial<PostItem>,
    note?: string
  ) {
    if (isPersistedWorkspace) {
      await updatePostInFirestore(
        post,
        updates,
        note
          ? {
              eventType: updates.status === 'programado' ? 'post_scheduled' : 'admin_action',
              status: 'ok',
              summary: note,
              metaEndpointPreview: post.metaReadyPayload.endpoint,
            }
          : undefined
      );
    } else {
      setLocalPosts((prev) =>
        prev.map((item) => (item.id === post.id ? { ...item, ...updates } : item))
      );
      if (note) {
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: post.businessId,
          postId: post.id,
          eventType: updates.status === 'programado' ? 'post_scheduled' : 'admin_action',
          platform: updates.platform || post.platform,
          status: 'ok',
          summary: note,
          metaEndpointPreview: post.metaReadyPayload.endpoint,
        });
      }
    }
    if (note) showToast(note);
  }

  async function handleRegeneratePost(
    post: PostItem,
    instruction?: string,
    templateContext?: string
  ) {
    if (activePlan === 'inicial' && regenUsedCount >= FREE_REGEN_LIMIT) {
      showToast(
        'Has alcanzado el límite de 5 regeneraciones con IA del plan Inicial. Usa la tabla de variantes a 0 € o pasa al plan Negocio.'
      );
      return;
    }
    setRegeneratingKey(`post_${post.id}`);
    try {
      const res = await fetch('/api/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          brand: draftBrand,
          blockId: post.blockId,
          post,
          instruction,
          templateContext,
          plan: activePlan,
          aiMode,
        }),
      });
      const data = await res.json();
      if (data.budget) setDailyBudget(data.budget);
      if (!res.ok) {
        showToast(data.error || 'No se pudo regenerar la publicación.');
        return;
      }

      if (data.usage) {
        recordAiUsage({
          ...data.usage,
          actionLabel: `Regenerar pieza #${post.index}`,
        });
      }

      const nextUpdates: Partial<PostItem> = {
        ...data.post,
        status: post.status === 'publicado' ? 'publicado' : 'borrador',
        errorReason: '',
      };

      if (isPersistedWorkspace) {
        await updatePostInFirestore(post, nextUpdates, {
          eventType: 'post_regenerated',
          status: 'ok',
          summary: `Regenerada publicación #${post.index} con IA.`,
          metaEndpointPreview: data.post.metaReadyPayload.endpoint,
        });
      } else {
        setLocalPosts((prev) =>
          prev.map((item) => (item.id === post.id ? { ...item, ...nextUpdates } : item))
        );
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: post.businessId,
          postId: post.id,
          eventType: 'post_regenerated',
          platform: data.post.platform,
          status: 'ok',
          summary: `Regenerada publicación #${post.index} con IA.`,
          metaEndpointPreview: data.post.metaReadyPayload.endpoint,
        });
      }
      showToast(`Publicación #${post.index} regenerada.`);
    } catch {
      showToast('Error al regenerar la publicación. Inténtalo de nuevo.');
    } finally {
      setRegeneratingKey(null);
    }
  }

  async function handleRegenerateBlock(blockId: BlockId, instruction?: string) {
    if (activePlan === 'inicial') {
      showToast('La regeneración de bloques completos está disponible desde el plan Negocio.');
      setView('planes');
      return;
    }
    setRegeneratingKey(`block_${blockId}`);
    try {
      const res = await fetch('/api/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'block',
          brand: draftBrand,
          blockId,
          instruction,
          plan: activePlan,
          aiMode,
        }),
      });
      const data = await res.json();
      if (data.budget) setDailyBudget(data.budget);
      if (!res.ok || !Array.isArray(data.posts)) {
        showToast(data.error || 'No se pudo regenerar el bloque.');
        return;
      }

      if (data.usage) {
        recordAiUsage({
          ...data.usage,
          actionLabel: `Regenerar bloque (${blockId})`,
        });
      }

      const existingBlockPosts = currentPosts.filter((p) => p.blockId === blockId);
      for (let i = 0; i < existingBlockPosts.length && i < data.posts.length; i++) {
        const target = existingBlockPosts[i];
        const fresh = data.posts[i];
        if (target.status === 'publicado') continue;
        if (isPersistedWorkspace) {
          await updatePostInFirestore(target, {
            ...fresh,
            status: 'borrador',
            errorReason: '',
          });
        } else {
          setLocalPosts((prev) =>
            prev.map((item) =>
              item.id === target.id
                ? { ...item, ...fresh, status: 'borrador', errorReason: '' }
                : item
            )
          );
        }
      }

      const blockDef = BLOCK_DEFINITIONS.find((b) => b.id === blockId);
      if (isPersistedWorkspace && user) {
        await logFirestoreEvent({
          ownerId: user.uid,
          businessId: activeBusinessId,
          eventType: 'block_regenerated',
          platform: 'system',
          status: 'ok',
          summary: `Regenerado ${blockDef?.label || blockId} (5 piezas).`,
          metaEndpointPreview: 'BEXIA_PIPELINE /regenerate-block',
        });
      } else {
        pushLocalEvent({
          ownerId: 'demo_user',
          businessId: activeBusinessId || 'demo',
          postId: '',
          eventType: 'block_regenerated',
          platform: 'system',
          status: 'ok',
          summary: `Regenerado ${blockDef?.label || blockId} (5 piezas).`,
          metaEndpointPreview: 'BEXIA_PIPELINE /regenerate-block',
        });
      }
      showToast('Bloque regenerado con éxito.');
    } catch {
      showToast('No se pudo regenerar el bloque en este momento.');
    } finally {
      setRegeneratingKey(null);
    }
  }

  async function handleSaveAdminAiConfig(nextConfig: AdminAiConfig) {
    const withTimestamp: AdminAiConfig = {
      ...nextConfig,
      updatedAtIso: new Date().toISOString(),
    };
    setAdminAiConfig(withTimestamp);
    setVariantCount(withTimestamp.defaultVariantCount);

    const res = await fetch('/api/admin/ai-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withTimestamp),
    });
    const data = await res.json().catch(() => null);
    if (data?.budget) setDailyBudget(data.budget);

    if (user?.role === 'admin') {
      await saveSystemAiConfig(withTimestamp);
      showToast('Orden de modelos y tope de gasto guardados en servidor y Firebase.');
    } else {
      showToast('Orden de modelos aplicado en el servidor actual (entra como admin AsExIA para persistirlo en Firebase).');
    }
  }

  async function handleSaveMessageTemplate(tpl: MessageTemplateRecord) {
    const cleaned: MessageTemplateRecord = {
      ...tpl,
      variants: tpl.variants.map((v) => v.trim()).filter(Boolean).slice(0, 5),
      updatedAtIso: new Date().toISOString(),
    };
    setMessageTemplates((prev) => prev.map((item) => (item.id === cleaned.id ? cleaned : item)));
    if (user?.role === 'admin') {
      await saveMessageTemplate(cleaned);
      showToast(`Plantilla "${cleaned.title}" guardada en Firebase.`);
    } else {
      showToast(`Plantilla "${cleaned.title}" actualizada en esta sesión.`);
    }
  }

  async function handleTestAiModel(
    modelId: string,
    sampleBrand: string
  ): Promise<ModelTestResult> {
    const res = await fetch('/api/admin/test-model', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId, sampleBrand }),
    });
    const data = (await res.json()) as ModelTestResult & { budget?: DailyBudgetStatus };
    if (data.budget) setDailyBudget(data.budget);
    if (data.ok && data.usage) {
      recordAiUsage({
        ...data.usage,
        actionLabel: `Prueba AsExIA · ${data.modelName}`,
      });
    }
    return data;
  }

  async function handleReschedulePost(post: PostItem, date: string, time: string) {
    await handleUpdatePost(
      post,
      {
        scheduledDate: date,
        scheduledTime: time,
        status: post.status === 'borrador' ? 'programado' : post.status,
      },
      `Reprogramada publicación #${post.index} para el ${date} a las ${time}.`
    );
  }

  async function handleSchedulePost(post: PostItem) {
    await handleUpdatePost(
      post,
      { status: 'programado', errorReason: '' },
      `Programada publicación #${post.index} para ${post.scheduledDate} ${post.scheduledTime}.`
    );
  }

  async function handleSimulatePublish(post: PostItem) {
    const endpoint =
      post.platform === 'instagram'
        ? 'POST /v21.0/{ig-user-id}/media_publish'
        : 'POST /v21.0/{page-id}/feed';
    const note = `Publicación simulada en ${post.platform} para #${post.index} (${post.headline}).`;

    if (isPersistedWorkspace) {
      await updatePostInFirestore(
        post,
        { status: 'publicado', errorReason: '' },
        {
          eventType: 'meta_publish_simulated',
          status: 'ok',
          summary: note,
          metaEndpointPreview: endpoint,
        }
      );
    } else {
      setLocalPosts((prev) =>
        prev.map((item) =>
          item.id === post.id ? { ...item, status: 'publicado', errorReason: '' } : item
        )
      );
      pushLocalEvent({
        ownerId: 'demo_user',
        businessId: post.businessId,
        postId: post.id,
        eventType: 'meta_publish_simulated',
        platform: post.platform,
        status: 'ok',
        summary: note,
        metaEndpointPreview: endpoint,
      });
    }
    showToast(note);
  }

  async function handleSimulateError(post: PostItem) {
    const reason =
      post.platform === 'instagram'
        ? 'Error simulado Meta Graph API (#10): Falta permiso instagram_content_publish.'
        : 'Error simulado Meta Graph API (#190): Token de página Meta expirado.';
    const endpoint =
      post.platform === 'instagram'
        ? 'POST /v21.0/{ig-user-id}/media'
        : 'POST /v21.0/{page-id}/feed';

    if (isPersistedWorkspace) {
      await updatePostInFirestore(
        post,
        { status: 'error', errorReason: reason },
        {
          eventType: 'meta_publish_error_simulated',
          status: 'error',
          summary: `Fallo simulado en #${post.index}: ${reason}`,
          metaEndpointPreview: endpoint,
        }
      );
    } else {
      setLocalPosts((prev) =>
        prev.map((item) =>
          item.id === post.id ? { ...item, status: 'error', errorReason: reason } : item
        )
      );
      pushLocalEvent({
        ownerId: 'demo_user',
        businessId: post.businessId,
        postId: post.id,
        eventType: 'meta_publish_error_simulated',
        platform: post.platform,
        status: 'error',
        summary: `Fallo simulado en #${post.index}: ${reason}`,
        metaEndpointPreview: endpoint,
      });
    }
    showToast(`Error simulado registrado para #${post.index}.`);
  }

  async function handleRetryErrorPost(post: PostItem) {
    await handleSimulatePublish(post);
  }

  async function handleScheduleAllDrafts() {
    const drafts = currentPosts.filter((p) => p.status === 'borrador');
    for (const d of drafts) {
      if (isPersistedWorkspace) {
        await updatePostInFirestore(d, { status: 'programado' });
      }
    }
    if (!isPersistedWorkspace) {
      setLocalPosts((prev) =>
        prev.map((p) => (p.status === 'borrador' ? { ...p, status: 'programado' } : p))
      );
    }
    if (isPersistedWorkspace && user) {
      await logFirestoreEvent({
        ownerId: user.uid,
        businessId: activeBusinessId,
        eventType: 'post_scheduled',
        platform: 'system',
        status: 'ok',
        summary: `Programadas en lote ${drafts.length} publicaciones.`,
        metaEndpointPreview: 'BEXIA_SCHEDULER /batch-schedule',
      });
    } else {
      pushLocalEvent({
        ownerId: 'demo_user',
        businessId: activeBusinessId || 'demo',
        postId: '',
        eventType: 'post_scheduled',
        platform: 'system',
        status: 'ok',
        summary: `Programadas en lote ${drafts.length} publicaciones.`,
        metaEndpointPreview: 'BEXIA_SCHEDULER /batch-schedule',
      });
    }
    showToast(`Programadas ${drafts.length} publicaciones.`);
  }

  async function handleUpgradePlan(plan: PlanId, cardLast4: string) {
    if (user) {
      await upgradeUserPlanSimulated(user.uid, activeBusinessId, plan, cardLast4);
      setUser({ ...user, plan, simulatedCardLast4: cardLast4 });
    } else {
      setLocalPlan(plan);
    }
  }

  function handleSelectBusinessFromAdmin(businessId: string) {
    const found = firestoreBusinesses.find((b) => b.id === businessId);
    if (found) {
      setActiveBusinessId(found.id);
      setIsDemoWorkspace(false);
      setDraftBrand({
        name: found.name,
        websiteUrl: found.websiteUrl,
        sector: found.sector,
        valueProposition: found.valueProposition,
        services: found.services,
        tone: found.tone,
        targetAudience: found.targetAudience,
        insufficientInfo: found.missingInfoQuestions.length > 0,
        missingInfoQuestions: found.missingInfoQuestions,
        confirmedDetails: found.confirmedDetails,
      });
      setView('publicaciones');
    } else {
      setView('publicaciones');
    }
  }

  async function handleAdminResetPost(post: PostItem, nextStatus: 'programado' | 'publicado') {
    await handleUpdatePost(
      post,
      { status: nextStatus, errorReason: '' },
      `AsExIA resolvió publicación #${post.index} a estado "${nextStatus}".`
    );
  }

  async function handleLoadCampaignPosts(businessId: string): Promise<PostItem[]> {
    const localHit = localCampaigns.find((c) => c.id === businessId);
    if (localHit) return localHit.posts;
    const demoHit = DEMO_PRESETS.find((d) => d.id === businessId);
    if (demoHit) return demoHit.posts;
    if (!user) return [];
    return await fetchBusinessPostsOnce(businessId, user.uid, user.role === 'admin');
  }

  async function handleReuseCampaign(
    brand: BrandProfile,
    sourcePosts: PostItem[],
    startDate: string,
    target: 'nuevo' | 'marca'
  ) {
    if (target === 'marca') {
      setActiveBusinessId('');
      setIsDemoWorkspace(false);
      setExtractionSource('manual');
      setDraftBrand(brand);
      setLocalPosts([]);
      setView('marca');
      showToast('Datos de marca cargados para adaptar antes de generar.');
      return;
    }

    const reusedId = `local_reused_${Date.now().toString(36)}`;
    const shifted = shiftPostsForReuse(
      sourcePosts,
      startDate,
      reusedId,
      user?.uid || 'demo_user'
    );

    recordAiUsage(
      {
        model: 'reutilizacion-local',
        provider: 'local',
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        estimatedCostEur: 0,
        zeroCost: true,
        actionLabel: `Campaña reutilizada · ${brand.name}`,
      },
      0.0018
    );

    setDraftBrand(brand);
    if (user && !(activePlan === 'inicial' && firestoreBusinesses.length >= 1)) {
      const saved = await saveNewBusinessAndPosts(user.uid, brand, shifted, false);
      setActiveBusinessId(saved.businessId);
      setIsDemoWorkspace(false);
      setLocalPosts(saved.posts);
      showToast(`Campaña clonada en Firebase con nuevas fechas desde ${startDate} (0 € en IA).`);
    } else {
      setActiveBusinessId(reusedId);
      setIsDemoWorkspace(false);
      setLocalPosts(shifted);
      saveLocalCampaign(reusedId, brand, shifted, 'reutilizada');
      pushLocalEvent({
        ownerId: user?.uid || 'demo_user',
        businessId: reusedId,
        postId: '',
        eventType: 'posts_generated',
        platform: 'system',
        status: 'ok',
        summary: `Reutilizada campaña "${brand.name}" con fechas desde ${startDate} (0 €).`,
        metaEndpointPreview: 'BEXIA_REUSE /clone-campaign',
      });
      showToast(
        user && activePlan === 'inicial'
          ? 'Campaña clonada en vista previa a 0 € (plan Inicial: 1 negocio en Firebase).'
          : `Campaña clonada con nuevas fechas desde ${startDate} (0 € en IA).`
      );
    }
    setView('bloques');
  }

  function handleOpenCampaignWorkspace(
    brand: BrandProfile,
    posts: PostItem[],
    businessId: string,
    isDemo: boolean
  ) {
    setDraftBrand(brand);
    setActiveBusinessId(businessId);
    setIsDemoWorkspace(isDemo);
    if (!user || isDemo || businessId.startsWith('local_')) {
      setLocalPosts(posts);
    }
    setView('bloques');
  }

  const showWorkspaceBar =
    view === 'bloques' || view === 'calendario' || view === 'publicaciones';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <HeaderNav
        currentView={view}
        onNavigate={(nextView) => setView(nextView)}
        user={user}
        onOpenAuth={() => {
          setAuthContextMsg('');
          setAuthModalOpen(true);
        }}
        onSignOut={async () => {
          await signOut(auth);
          showToast('Has cerrado sesión correctamente.');
        }}
        hasWorkspace={currentPosts.length > 0}
      />

      <AiUsageBar
        usage={aiUsage}
        aiMode={aiMode}
        dailyBudget={dailyBudget}
        onChangeMode={(nextMode) => {
          setAiMode(nextMode);
          const label =
            nextMode === 'plantilla'
              ? 'Plantillas contextuales (0 €)'
              : nextMode === 'economico'
                ? 'IA ultra-económica (1 llamada)'
                : 'IA estándar (2 llamadas)';
          showToast(`Motor seleccionado: ${label}.`);
        }}
        onForceZeroCost={() => {
          setAiMode('plantilla');
          showToast('Activado modo Plantillas (0 €) para evitar cualquier gasto en APIs.');
        }}
        onResetUsage={() => {
          setAiUsage(EMPTY_USAGE);
          try {
            localStorage.removeItem(USAGE_STORAGE_KEY);
          } catch {
            // ignorar
          }
          showToast('Contador de sesión reiniciado.');
        }}
        onNavigateCampaigns={() => setView('campanas')}
        onNavigatePlanes={() => setView('planes')}
        onNavigateAdmin={() => setView('asexia')}
      />

      {/* Aviso de verificación si el usuario entró con correo sin verificar */}
      {user && !user.emailVerified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs sm:text-sm text-amber-950">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              Tu correo ({user.email}) aún no está verificado. Revisa tu bandeja de entrada.
            </span>
            <button
              type="button"
              onClick={async () => {
                if (auth.currentUser) {
                  await sendEmailVerification(auth.currentUser);
                  showToast('Hemos reenviado el enlace de verificación.');
                }
              }}
              className="font-semibold underline hover:text-amber-800 cursor-pointer"
            >
              Reenviar correo
            </button>
          </div>
        </div>
      )}

      {/* Barra contextual del espacio de trabajo */}
      {showWorkspaceBar && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="font-semibold text-slate-900">{draftBrand.name}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-600">
                {isPersistedWorkspace ? 'Guardado en Firebase' : 'Vista previa editable'}
              </span>

              {firestoreBusinesses.length > 1 && (
                <select
                  aria-label="Cambiar negocio"
                  value={activeBusinessId}
                  onChange={(e) => {
                    const selected = firestoreBusinesses.find((b) => b.id === e.target.value);
                    if (selected) {
                      setActiveBusinessId(selected.id);
                      setIsDemoWorkspace(false);
                      setDraftBrand({
                        name: selected.name,
                        websiteUrl: selected.websiteUrl,
                        sector: selected.sector,
                        valueProposition: selected.valueProposition,
                        services: selected.services,
                        tone: selected.tone,
                        targetAudience: selected.targetAudience,
                        insufficientInfo: selected.missingInfoQuestions.length > 0,
                        missingInfoQuestions: selected.missingInfoQuestions,
                        confirmedDetails: selected.confirmedDetails,
                      });
                    }
                  }}
                  className="ml-2 min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-800"
                >
                  {firestoreBusinesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isPersistedWorkspace && currentPosts.length > 0 && (
                <button
                  type="button"
                  disabled={savingToCloud}
                  onClick={handleSaveLocalWorkspaceToCloud}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                  {savingToCloud ? 'Guardando...' : 'Guardar en Firebase'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setView('landing')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Nueva web
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast no intrusivo */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-40 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="flex-1">
        {view === 'landing' && (
          <LandingView
            onValidateAndAnalyzeUrl={handleValidateAndAnalyzeUrl}
            onContinueManually={handleContinueManually}
            onSelectDemoPreset={handleSelectDemoPreset}
            onNavigatePlanes={() => setView('planes')}
            analyzing={analyzingUrl}
            urlError={urlError}
            analysisError={analysisError}
            urlWarning={urlWarning}
            onClearMessages={() => {
              setUrlError('');
              setAnalysisError('');
              setUrlWarning('');
            }}
          />
        )}

        {view === 'campanas' && (
          <CampaignsView
            businesses={firestoreBusinesses}
            activeBusinessId={activeBusinessId}
            activePosts={currentPosts}
            localCampaigns={localCampaigns}
            demoPresets={DEMO_PRESETS}
            user={user}
            onLoadCampaignPosts={handleLoadCampaignPosts}
            onReuseCampaign={handleReuseCampaign}
            onOpenCampaignWorkspace={handleOpenCampaignWorkspace}
            onNewUrl={() => setView('landing')}
          />
        )}

        {view === 'marca' && (
          <BrandReviewStep
            brand={draftBrand}
            onChange={(updated) => {
              setDraftBrand(updated);
              if (isPersistedWorkspace) {
                void updateBusinessBrand(activeBusinessId, updated);
              }
            }}
            aiMode={aiMode}
            onChangeAiMode={setAiMode}
            variantCount={variantCount}
            onChangeVariantCount={setVariantCount}
            templates={messageTemplates}
            extractionSource={extractionSource}
            refiningWithAi={refiningWithAi}
            onRefineWithAi={handleRefineBrandWithAi}
            dailyBudget={dailyBudget}
            onGeneratePosts={handleStartProgressiveGeneration}
            onBack={() => setView('landing')}
            isDemoMode={isDemoWorkspace}
          />
        )}

        {view === 'generando' && (
          <ProgressiveGenerator
            brandName={draftBrand.name}
            currentBlockIndex={genBlockIndex}
            statusMessage={genStatusMsg}
            generatedPosts={generatedStreamPosts}
            error={genError}
            onRetry={handleStartProgressiveGeneration}
            onBackToBrand={() => setView('marca')}
          />
        )}

        {view === 'bloques' && (
          <BlocksReviewView
            businessName={draftBrand.name}
            brand={draftBrand}
            posts={currentPosts}
            templates={messageTemplates}
            variantCount={variantCount}
            onChangeVariantCount={setVariantCount}
            onUpdatePost={handleUpdatePost}
            onRegeneratePost={handleRegeneratePost}
            onRegenerateBlock={handleRegenerateBlock}
            onNavigateCalendar={() => setView('calendario')}
            onNavigatePlanes={() => setView('planes')}
            regeneratingKey={regeneratingKey}
            currentPlan={activePlan}
            regenUsed={regenUsedCount}
            regenLimit={activePlan === 'inicial' ? FREE_REGEN_LIMIT : null}
          />
        )}

        {view === 'calendario' && (
          <CalendarView
            businessName={draftBrand.name}
            posts={currentPosts}
            onReschedulePost={handleReschedulePost}
            onNavigateDashboard={() => setView('publicaciones')}
          />
        )}

        {view === 'publicaciones' && (
          <PostsDashboardView
            businessName={draftBrand.name}
            posts={currentPosts}
            onSchedulePost={handleSchedulePost}
            onSimulatePublish={handleSimulatePublish}
            onSimulateError={handleSimulateError}
            onRetryErrorPost={handleRetryErrorPost}
            onScheduleAllDrafts={handleScheduleAllDrafts}
          />
        )}

        {view === 'planes' && (
          <PlansBillingView
            user={user}
            currentPlan={user ? user.plan : localPlan}
            onUpgradePlan={handleUpgradePlan}
            onRequestAuth={() => {
              setAuthContextMsg('Inicia sesión para asociar tu plan simulado en Firestore.');
              setAuthModalOpen(true);
            }}
          />
        )}

        {view === 'asexia' && (
          <AsExiaAdminView
            currentUser={user}
            adminUsers={adminUsers}
            businesses={currentBusinessesList}
            posts={currentPosts}
            events={currentEvents}
            adminAiConfig={adminAiConfig}
            dailyBudget={dailyBudget}
            templates={messageTemplates}
            onSaveAdminAiConfig={handleSaveAdminAiConfig}
            onSaveTemplate={handleSaveMessageTemplate}
            onTestModel={handleTestAiModel}
            onSelectBusiness={handleSelectBusinessFromAdmin}
            onAdminResetPost={handleAdminResetPost}
            onOpenAuth={() => {
              setAuthContextMsg('Inicia sesión con Google o correo para acceder al panel AsExIA.');
              setAuthModalOpen(true);
            }}
          />
        )}
      </main>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        contextMessage={authContextMsg}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
