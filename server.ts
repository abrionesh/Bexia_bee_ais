import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { DEFAULT_ADMIN_AI_CONFIG } from './src/data/messageTemplates';
import type {
  AdminAiConfig,
  AiModelConfigItem,
  AiProviderType,
  DailyBudgetStatus,
} from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('Falta configurar GEMINI_API_KEY en Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 15000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// === Estado de configuración ordenable y tope diario en EUR ===
let runtimeAiConfig: AdminAiConfig = {
  ...DEFAULT_ADMIN_AI_CONFIG,
  models: DEFAULT_ADMIN_AI_CONFIG.models.map((m) => ({ ...m })),
};

const dailySpendTracker = {
  date: new Date().toISOString().slice(0, 10),
  spentEur: 0,
  requestsToday: 0,
};

function syncSpendDate() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpendTracker.date !== today) {
    dailySpendTracker.date = today;
    dailySpendTracker.spentEur = 0;
    dailySpendTracker.requestsToday = 0;
  }
}

function getAvailableProviders(): Record<AiProviderType, boolean> {
  const gemKey = process.env.GEMINI_API_KEY || '';
  const groqKey = process.env.GROQ_API_KEY || '';
  const orKey = process.env.OPENROUTER_API_KEY || '';
  return {
    local: true,
    groq: Boolean(groqKey.trim()),
    openrouter: Boolean(orKey.trim()),
    gemini: Boolean(gemKey.trim() && gemKey !== 'MY_GEMINI_API_KEY'),
  };
}

function getDailyBudgetStatus(): DailyBudgetStatus {
  syncSpendDate();
  const budgetEur = Math.max(0, Number(runtimeAiConfig.dailyBudgetEur) || 0);
  const spentEur = Number(dailySpendTracker.spentEur.toFixed(6));
  return {
    date: dailySpendTracker.date,
    spentEur,
    budgetEur,
    requestsToday: dailySpendTracker.requestsToday,
    exhausted: budgetEur > 0 ? spentEur >= budgetEur : false,
    remainingEur: Number(Math.max(0, budgetEur - spentEur).toFixed(6)),
    availableProviders: getAvailableProviders(),
  };
}

class BudgetExceededError extends Error {
  constructor(budgetEur: number, spentEur: number) {
    super(
      `Se alcanzó el tope diario configurado (${spentEur.toFixed(4)} € / ${budgetEur.toFixed(2)} €). Usa el modo Plantillas sin IA (0 €) o ajusta el límite en AsExIA.`
    );
    this.name = 'BudgetExceededError';
  }
}

// === Validación segura de URL y protección SSRF ===
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

async function validateExternalUrl(rawInput: string): Promise<{
  ok: boolean;
  normalizedUrl?: string;
  hostname?: string;
  error?: string;
}> {
  const trimmed = (rawInput || '').trim();
  if (!trimmed || trimmed.length > 500) {
    return { ok: false, error: 'Introduce una dirección web válida (por ejemplo, https://tunegocio.es).' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'El formato de la URL no es válido. Comprueba que no tenga espacios ni caracteres extraños.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Solo se admiten direcciones web http:// o https://.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    !hostname.includes('.') ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return { ok: false, error: 'Introduce un dominio público válido accesible desde Internet.' };
  }

  if (net.isIP(hostname) && isPrivateIp(hostname)) {
    return { ok: false, error: 'No se permiten direcciones IP privadas o locales.' };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) {
      return { ok: false, error: 'El dominio apunta a una dirección no pública y no puede analizarse.' };
    }
  } catch {
    return { ok: false, error: `No encontramos el dominio "${hostname}". Revisa si está bien escrito.` };
  }

  return { ok: true, normalizedUrl: parsed.toString(), hostname };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ExtractedSiteData {
  reachable: boolean;
  statusCode?: number;
  title?: string;
  siteName?: string;
  description?: string;
  headings?: string[];
  listCandidates?: string[];
  jsonLdData?: {
    name?: string;
    description?: string;
    sector?: string;
    services?: string[];
    cityOrAddress?: string;
    contactHint?: string;
  };
  bodyExcerpt?: string;
  warning?: string;
}

function extractJsonLdSummary(html: string): ExtractedSiteData['jsonLdData'] {
  const result: NonNullable<ExtractedSiteData['jsonLdData']> = { services: [] };
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj['@graph'])) visit(obj['@graph']);

    const typeVal = String(obj['@type'] || '');
    if (
      /Organization|LocalBusiness|ProfessionalService|Store|Restaurant|MedicalClinic|WebSite|Service/i.test(
        typeVal
      )
    ) {
      if (!result.name && typeof obj.name === 'string') {
        result.name = decodeHtmlEntities(obj.name).slice(0, 140);
      }
      if (!result.description && typeof obj.description === 'string') {
        result.description = decodeHtmlEntities(obj.description).slice(0, 500);
      }
      if (!result.sector && typeVal && typeVal !== 'WebSite' && typeVal !== 'Organization') {
        result.sector = typeVal.replace(/([A-Z])/g, ' $1').trim();
      }
      if (typeof obj.telephone === 'string' && !result.contactHint) {
        result.contactHint = `Teléfono público: ${obj.telephone.trim()}`;
      }
      if (obj.address && typeof obj.address === 'object') {
        const addr = obj.address as Record<string, unknown>;
        const locality = [addr.addressLocality, addr.addressRegion].filter(Boolean).join(', ');
        if (locality && !result.cityOrAddress) {
          result.cityOrAddress = String(locality).slice(0, 120);
        }
      }
      if (Array.isArray(obj.knowsAbout)) {
        for (const item of obj.knowsAbout.slice(0, 8)) {
          if (typeof item === 'string') result.services!.push(decodeHtmlEntities(item).slice(0, 100));
        }
      }
    }
    if (/Service|Offer/i.test(typeVal) && typeof obj.name === 'string') {
      result.services!.push(decodeHtmlEntities(obj.name).slice(0, 100));
    }
  };

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      visit(parsed);
    } catch {
      // ignoramos JSON-LD mal formado
    }
  }
  result.services = Array.from(new Set(result.services)).slice(0, 8);
  return result;
}

function extractReadableWebsiteText(html: string): Omit<ExtractedSiteData, 'reachable' | 'statusCode' | 'warning'> {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';

  const siteNameMatch =
    html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+property=["']og:site_name["'][^>]*>/i);
  const siteName = siteNameMatch ? decodeHtmlEntities(siteNameMatch[1]) : '';

  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]) : '';

  const jsonLdData = extractJsonLdSummary(html);

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ');

  const headings: string[] = [];
  const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(cleaned)) !== null && headings.length < 12) {
    const cleanH = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' '));
    if (cleanH.length >= 4 && cleanH.length <= 140) {
      headings.push(cleanH);
    }
  }

  const listCandidates: string[] = [];
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  while ((match = liRegex.exec(cleaned)) !== null && listCandidates.length < 15) {
    const cleanLi = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' '));
    if (
      cleanLi.length >= 6 &&
      cleanLi.length <= 85 &&
      !/cookies|privacidad|aviso legal|iniciar sesión|política/i.test(cleanLi)
    ) {
      listCandidates.push(cleanLi);
    }
  }

  const plainBody = decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, ' ')).slice(0, 3500);

  return {
    title: title.slice(0, 180),
    siteName: siteName.slice(0, 120),
    description: description.slice(0, 320),
    headings,
    listCandidates,
    jsonLdData,
    bodyExcerpt: plainBody,
  };
}

async function safeFetchWebsite(urlStr: string): Promise<ExtractedSiteData> {
  try {
    const response = await fetch(urlStr, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BexIABot/1.0)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9',
      },
    });

    if (response.url) {
      const finalCheck = await validateExternalUrl(response.url);
      if (!finalCheck.ok) {
        return { reachable: false, warning: finalCheck.error };
      }
    }

    if (!response.ok) {
      return {
        reachable: false,
        statusCode: response.status,
        warning: `La web respondió con código ${response.status}. Puedes completar los datos manualmente o probar otra URL.`,
      };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return {
        reachable: false,
        statusCode: response.status,
        warning: 'La URL no devuelve una página web HTML legible. Revisa el enlace o escribe una breve descripción.',
      };
    }

    const rawText = await response.text();
    const extracted = extractReadableWebsiteText(rawText.slice(0, 250000));
    return {
      reachable: true,
      statusCode: response.status,
      ...extracted,
    };
  } catch {
    return {
      reachable: false,
      warning: 'No pudimos conectar a tiempo con esta web (tiempo de espera agotado o bloqueo automático). Puedes editar el resumen manualmente.',
    };
  }
}

function buildBrandLocallyFromSite(
  normalizedUrl: string,
  hostname: string,
  site: ExtractedSiteData
) {
  const cleanHost = hostname.replace(/^www\./, '').split('.')[0] || 'Mi negocio';
  const defaultTitleName = cleanHost.charAt(0).toUpperCase() + cleanHost.slice(1);

  const rawTitlePart = (site.title || '')
    .split(/[-|·•—:]/)[0]
    ?.trim();

  const name = (
    site.jsonLdData?.name ||
    site.siteName ||
    (rawTitlePart && rawTitlePart.length >= 2 && rawTitlePart.length <= 60 ? rawTitlePart : '') ||
    defaultTitleName
  ).slice(0, 160);

  const valueProposition = (
    site.jsonLdData?.description ||
    site.description ||
    (site.headings && site.headings.length > 0 ? site.headings.slice(0, 2).join('. ') : '') ||
    (site.bodyExcerpt ? site.bodyExcerpt.slice(0, 220) : '')
  ).slice(0, 1200);

  const servicePool = [
    ...(site.jsonLdData?.services || []),
    ...(site.headings || []).filter((h) => h.length >= 6 && h.length <= 70 && h.toLowerCase() !== name.toLowerCase()),
    ...(site.listCandidates || []),
  ];
  const uniqueServices = Array.from(new Set(servicePool.map((s) => s.trim()).filter(Boolean))).slice(0, 6);

  const sector = (
    site.jsonLdData?.sector ||
    'Servicios y atención profesional'
  ).slice(0, 120);

  const missingInfoQuestions: string[] = [];
  if (!site.reachable || !valueProposition) {
    missingInfoQuestions.push('¿Cuál es la propuesta principal de tu negocio en una o dos frases?');
  }
  if (uniqueServices.length === 0) {
    missingInfoQuestions.push('¿Qué 2 o 3 servicios o productos concretos quieres destacar?');
  }
  if (!site.jsonLdData?.cityOrAddress) {
    missingInfoQuestions.push('¿En qué ciudad, provincia o ámbito (local u online) atiendes?');
  }
  if (!site.jsonLdData?.contactHint) {
    missingInfoQuestions.push('¿Cuál es el canal preferido para contactar (web, WhatsApp, teléfono o DM)?');
  }

  return {
    normalizedUrl,
    reachable: site.reachable,
    warning: site.warning || null,
    extractionSource: 'local-html' as const,
    brand: {
      name,
      sector,
      valueProposition,
      services: uniqueServices,
      tone: 'Cercano, claro y profesional',
      targetAudience: site.jsonLdData?.cityOrAddress
        ? `Personas y empresas en ${site.jsonLdData.cityOrAddress}`
        : 'Clientes locales y digitales interesados en soluciones claras',
      insufficientInfo: missingInfoQuestions.length > 0,
      missingInfoQuestions: missingInfoQuestions.slice(0, 4),
    },
  };
}

interface BlockConfig {
  id: 'propuesta_valor' | 'servicios' | 'educacion_comunidad' | 'conversion';
  label: string;
  goal: string;
  startIndex: number;
}

const CONTENT_BLOCKS: BlockConfig[] = [
  {
    id: 'propuesta_valor',
    label: 'Bloque 1 · Propuesta de valor y autoridad',
    goal: 'Presentar qué hace único al negocio, su enfoque y por qué genera confianza sin inventar cifras ni certificados.',
    startIndex: 1,
  },
  {
    id: 'servicios',
    label: 'Bloque 2 · Servicios y soluciones',
    goal: 'Explicar los servicios concretos detectados en la web y cómo resuelven necesidades reales del cliente.',
    startIndex: 6,
  },
  {
    id: 'educacion_comunidad',
    label: 'Bloque 3 · Educación y comunidad',
    goal: 'Aportar consejos prácticos, preguntas frecuentes y contenido útil acorde al tono y sector de la marca.',
    startIndex: 11,
  },
  {
    id: 'conversion',
    label: 'Bloque 4 · Conversión y contacto',
    goal: 'Invitar a dar el siguiente paso (pedir cita, solicitar presupuesto, visitar o escribir) usando solo canales reales.',
    startIndex: 16,
  },
];

function computeScheduleSlot(index: number, baseDateStr?: string): { date: string; time: string } {
  const base = baseDateStr ? new Date(`${baseDateStr}T09:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    return { date: fallback.toISOString().slice(0, 10), time: '10:30' };
  }
  const offsetDays = Math.floor((index - 1) * 1.5) + 1;
  const target = new Date(base);
  target.setDate(target.getDate() + offsetDays);
  const times = ['09:30', '12:00', '17:30', '19:00'];
  return {
    date: target.toISOString().slice(0, 10),
    time: times[(index - 1) % times.length],
  };
}

function buildMetaPreview(platform: 'instagram' | 'facebook') {
  return {
    endpoint: platform === 'instagram' ? 'POST /v21.0/{ig-user-id}/media' : 'POST /v21.0/{page-id}/feed',
    channel: platform,
    publishMode: 'simulated',
    readyForGraphApi: true,
  };
}

interface CachedBrandAnalysis {
  expiresAt: number;
  payload: {
    normalizedUrl: string;
    reachable: boolean;
    warning: string | null;
    brand: {
      name: string;
      sector: string;
      valueProposition: string;
      services: string[];
      tone: string;
      targetAudience: string;
      insufficientInfo: boolean;
      missingInfoQuestions: string[];
    };
  };
}

const BRAND_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BRAND_CACHE_ENTRIES = 200;
const brandAnalysisCache = new Map<string, CachedBrandAnalysis>();

function getCachedBrandAnalysis(normalizedUrl: string): CachedBrandAnalysis['payload'] | null {
  const entry = brandAnalysisCache.get(normalizedUrl);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    brandAnalysisCache.delete(normalizedUrl);
    return null;
  }
  return entry.payload;
}

function setCachedBrandAnalysis(
  normalizedUrl: string,
  payload: CachedBrandAnalysis['payload']
): void {
  if (brandAnalysisCache.size >= MAX_BRAND_CACHE_ENTRIES) {
    const oldestKey = brandAnalysisCache.keys().next().value;
    if (oldestKey) brandAnalysisCache.delete(oldestKey);
  }
  brandAnalysisCache.set(normalizedUrl, {
    expiresAt: Date.now() + BRAND_CACHE_TTL_MS,
    payload,
  });
}

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed') ||
    msg.includes('Timeout') ||
    msg.includes('aborted')
  );
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');
}

function isFallbackEligibleError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    isTransientCapacityError(err) ||
    isQuotaError(err) ||
    status === 404 ||
    msg.includes('NOT_FOUND')
  );
}

const modelCooldownUntil = new Map<string, number>();

function isModelInCooldown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function markModelCooldown(model: string, err: unknown): void {
  if (!isQuotaError(err)) return;
  const msg = err instanceof Error ? err.message : String(err);
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  const parsedRetryMs = retryMatch ? Number(retryMatch[1]) * 1000 : 0;
  const isDailyFreeTier = msg.includes('FreeTier') || msg.includes('PerDay');
  const defaultMs = isDailyFreeTier ? 60 * 60 * 1000 : 60 * 1000;
  const durationMs = Math.min(12 * 60 * 60 * 1000, Math.max(defaultMs, parsedRetryMs));
  modelCooldownUntil.set(model, Date.now() + durationMs);
}

function buildModelParams(
  model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen',
  contents: string,
  baseConfig: Record<string, unknown>
) {
  if (model === 'gemini-4-hydrogen') {
    return {
      model,
      contents,
      config: {
        ...baseConfig,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    };
  }
  return {
    model,
    contents,
    config: baseConfig,
  };
}

function isFastRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded')
  );
}

async function callLiteWithBriefRetry(
  ai: GoogleGenAI,
  contents: string,
  baseConfig: Record<string, unknown>
) {
  try {
    return await ai.models.generateContent(
      buildModelParams('gemini-3.1-flash-lite', contents, baseConfig)
    );
  } catch (err) {
    if (!isFastRetryableError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return await ai.models.generateContent(
      buildModelParams('gemini-3.1-flash-lite', contents, baseConfig)
    );
  }
}

interface ServerUsagePayload {
  model: string;
  provider?: AiProviderType;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostEur: number;
  cacheHit?: boolean;
  zeroCost?: boolean;
}

function stripJsonFences(raw: string): string {
  const trimmed = (raw || '').trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

function recordSpend(usage: ServerUsagePayload) {
  syncSpendDate();
  if (!usage.cacheHit && !usage.zeroCost) {
    dailySpendTracker.requestsToday += 1;
    dailySpendTracker.spentEur = Number(
      (dailySpendTracker.spentEur + (usage.estimatedCostEur || 0)).toFixed(6)
    );
  }
}

function buildUsageFromTokens(
  entry: AiModelConfigItem,
  inputTokens: number,
  outputTokens: number
): ServerUsagePayload {
  const totalTokens = inputTokens + outputTokens;
  const estimatedCostEur = Number(
    (
      (inputTokens / 1_000_000) * (entry.inputRateEurPer1M || 0) +
      (outputTokens / 1_000_000) * (entry.outputRateEurPer1M || 0)
    ).toFixed(6)
  );
  return {
    model: entry.modelName,
    provider: entry.provider,
    inputTokens,
    outputTokens,
    totalTokens,
    estimatedCostEur,
    cacheHit: false,
    zeroCost: entry.inputRateEurPer1M === 0 && entry.outputRateEurPer1M === 0,
  };
}

async function callOpenAiCompatibleProvider(
  entry: AiModelConfigItem,
  endpoint: string,
  apiKey: string,
  prompt: string,
  systemInstruction: string,
  expectJson: boolean,
  extraHeaders: Record<string, string> = {}
): Promise<{ text: string; usage: ServerUsagePayload }> {
  const body: Record<string, unknown> = {
    model: entry.modelName,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    temperature: 0.4,
  };
  if (expectJson) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`${entry.provider} HTTP ${res.status}: ${errText.slice(0, 180)}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = stripJsonFences(data.choices?.[0]?.message?.content || '');
  const inputTokens = Number(data.usage?.prompt_tokens || 0);
  const outputTokens = Number(data.usage?.completion_tokens || 0);
  const usage = buildUsageFromTokens(entry, inputTokens, outputTokens);
  recordSpend(usage);
  return { text, usage };
}

async function callSingleConfiguredModel(
  entry: AiModelConfigItem,
  prompt: string,
  systemInstruction: string,
  geminiSchemaConfig?: Record<string, unknown>
): Promise<{ text: string; usage: ServerUsagePayload }> {
  syncSpendDate();
  const isPaidModel = entry.inputRateEurPer1M > 0 || entry.outputRateEurPer1M > 0;
  if (
    isPaidModel &&
    runtimeAiConfig.dailyBudgetEur > 0 &&
    dailySpendTracker.spentEur >= runtimeAiConfig.dailyBudgetEur
  ) {
    throw new BudgetExceededError(runtimeAiConfig.dailyBudgetEur, dailySpendTracker.spentEur);
  }

  if (entry.provider === 'groq') {
    const key = (process.env.GROQ_API_KEY || '').trim();
    if (!key) throw new Error('Falta configurar GROQ_API_KEY en Settings > Secrets.');
    return await callOpenAiCompatibleProvider(
      entry,
      'https://api.groq.com/openai/v1/chat/completions',
      key,
      prompt,
      systemInstruction + (geminiSchemaConfig ? '\nDevuelve EXCLUSIVAMENTE un objeto JSON válido.' : ''),
      Boolean(geminiSchemaConfig)
    );
  }

  if (entry.provider === 'openrouter') {
    const key = (process.env.OPENROUTER_API_KEY || '').trim();
    if (!key) throw new Error('Falta configurar OPENROUTER_API_KEY en Settings > Secrets.');
    return await callOpenAiCompatibleProvider(
      entry,
      'https://openrouter.ai/api/v1/chat/completions',
      key,
      prompt,
      systemInstruction + (geminiSchemaConfig ? '\nDevuelve EXCLUSIVAMENTE un objeto JSON válido.' : ''),
      Boolean(geminiSchemaConfig),
      {
        'HTTP-Referer': process.env.APP_URL || 'https://bexia.app',
        'X-Title': 'BexIA',
      }
    );
  }

  if (entry.provider === 'gemini') {
    const ai = getGeminiClient();
    const modelName =
      entry.modelName === 'gemini-4-hydrogen' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
    const baseConfig: Record<string, unknown> = {
      systemInstruction,
      ...(geminiSchemaConfig || {}),
    };
    const response =
      modelName === 'gemini-3.1-flash-lite'
        ? await callLiteWithBriefRetry(ai, prompt, baseConfig)
        : await ai.models.generateContent(buildModelParams('gemini-4-hydrogen', prompt, baseConfig));

    const inputTokens = Number(response.usageMetadata?.promptTokenCount || 0);
    const outputTokens = Number(response.usageMetadata?.candidatesTokenCount || 0);
    const usage = buildUsageFromTokens(entry, inputTokens, outputTokens);
    recordSpend(usage);
    return { text: stripJsonFences(response.text || ''), usage };
  }

  throw new Error(`El modelo "${entry.label}" es solo local (0 €) y no requiere API externa.`);
}

async function executeOrderedAiCompletion(params: {
  prompt: string;
  systemInstruction: string;
  geminiSchemaConfig?: Record<string, unknown>;
  preferredModelId?: string;
}): Promise<{ text: string; usage: ServerUsagePayload }> {
  const available = getAvailableProviders();

  if (params.preferredModelId) {
    const explicit = runtimeAiConfig.models.find((m) => m.id === params.preferredModelId);
    if (!explicit) {
      throw new Error(`No existe el modelo "${params.preferredModelId}" en la configuración.`);
    }
    return await callSingleConfiguredModel(
      explicit,
      params.prompt,
      params.systemInstruction,
      params.geminiSchemaConfig
    );
  }

  const orderedCandidates = [...runtimeAiConfig.models]
    .filter((m) => m.enabled && m.provider !== 'local' && available[m.provider])
    .filter(
      (m) =>
        m.modelName !== 'gemini-4-hydrogen' ||
        runtimeAiConfig.allowPaidAiFallback ||
        m.priority <= 2
    )
    .sort((a, b) => a.priority - b.priority);

  if (orderedCandidates.length === 0) {
    throw new Error(
      'No hay ningún modelo de IA externo habilitado con clave configurada. Usa el modo Plantillas (0 €) o activa un modelo gratuito/económico en AsExIA.'
    );
  }

  let firstErr: unknown = null;
  for (const candidate of orderedCandidates) {
    if (isModelInCooldown(candidate.modelName)) continue;
    try {
      return await callSingleConfiguredModel(
        candidate,
        params.prompt,
        params.systemInstruction,
        params.geminiSchemaConfig
      );
    } catch (err) {
      if (err instanceof BudgetExceededError) throw err;
      markModelCooldown(candidate.modelName, err);
      if (!firstErr) firstErr = err;
      if (!isFallbackEligibleError(err)) {
        // Probamos el siguiente modelo ordenado si el fallo es de disponibilidad o clave faltante
        continue;
      }
      console.warn(`[BexIA Cascade] ${candidate.id} falló, probando siguiente modelo en orden.`);
    }
  }

  throw firstErr || new Error('Ningún modelo habilitado en la cascada pudo completar la petición.');
}

function classifyGeminiError(err: unknown): {
  message: string;
  httpStatus: number;
  budgetExceeded?: boolean;
} {
  if (err instanceof BudgetExceededError) {
    return {
      httpStatus: 429,
      budgetExceeded: true,
      message: err.message,
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;

  if (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('API key should be set') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Falta configurar')
  ) {
    console.error('[BexIA Server Error] Clave API no válida o ausente:', status || 'auth');
    return {
      httpStatus: 403,
      message: 'Falta configurar la clave del proveedor seleccionado en Settings > Secrets. Puedes usar Plantillas (0 €) mientras tanto.',
    };
  }
  if (isQuotaError(err)) {
    console.warn('[BexIA AI Quota] Límite de solicitudes alcanzado:', status || 429);
    return {
      httpStatus: 429,
      message:
        'Se ha alcanzado el límite temporal de solicitudes del proveedor de IA. Continúa en modo Plantillas (0 €) o cambia el orden de modelos en AsExIA.',
    };
  }
  if (isTransientCapacityError(err)) {
    console.warn('[BexIA AI Capacity] Alta demanda temporal en proveedor:', status || 503);
    return {
      httpStatus: 503,
      message:
        'El proveedor de IA tiene alta demanda temporal en este momento. Puedes continuar en modo Plantillas (0 €) o reintentar en unos segundos.',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    console.error('[BexIA Server Error] Modelo no encontrado:', status || 404);
    return {
      httpStatus: 404,
      message: `El modelo configurado no está disponible temporalmente (${status || 404}). Revisa el orden de modelos en AsExIA.`,
    };
  }
  console.error('[BexIA Server Error]', status, msg.slice(0, 200));
  return {
    httpStatus: 500,
    message: `No se pudo completar la generación con IA en este momento${status ? ` (código ${status})` : ''}: ${msg.slice(0, 120)}.`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'BexIA API' });
  });

  app.get('/api/ai-status', (_req: Request, res: Response) => {
    res.json({
      budget: getDailyBudgetStatus(),
      config: runtimeAiConfig,
    });
  });

  app.post('/api/admin/ai-config', (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<AdminAiConfig>;
      if (Array.isArray(body.models) && body.models.length > 0) {
        runtimeAiConfig = {
          models: body.models.slice(0, 12).map((m, idx) => ({
            id: String(m.id || `model_${idx}`).slice(0, 120),
            provider:
              m.provider === 'groq' || m.provider === 'openrouter' || m.provider === 'gemini'
                ? m.provider
                : 'local',
            modelName: String(m.modelName || 'plantilla-contextual').slice(0, 120),
            label: String(m.label || 'Modelo').slice(0, 120),
            enabled: Boolean(m.enabled),
            priority: idx + 1,
            costTier: m.costTier || 'gratis',
            inputRateEurPer1M: Math.max(0, Number(m.inputRateEurPer1M) || 0),
            outputRateEurPer1M: Math.max(0, Number(m.outputRateEurPer1M) || 0),
            notes: String(m.notes || '').slice(0, 240),
          })),
          dailyBudgetEur: Math.max(0, Math.min(1000, Number(body.dailyBudgetEur ?? runtimeAiConfig.dailyBudgetEur))),
          localHtmlOnlyByDefault:
            typeof body.localHtmlOnlyByDefault === 'boolean'
              ? body.localHtmlOnlyByDefault
              : runtimeAiConfig.localHtmlOnlyByDefault,
          allowPaidAiFallback:
            typeof body.allowPaidAiFallback === 'boolean'
              ? body.allowPaidAiFallback
              : runtimeAiConfig.allowPaidAiFallback,
          defaultVariantCount:
            body.defaultVariantCount === 1 || body.defaultVariantCount === 5
              ? body.defaultVariantCount
              : 3,
          updatedAtIso: new Date().toISOString(),
        };
      }
      return res.json({ ok: true, budget: getDailyBudgetStatus(), config: runtimeAiConfig });
    } catch {
      return res.status(400).json({ error: 'No se pudo actualizar la configuración de modelos.' });
    }
  });

  app.post('/api/admin/test-model', async (req: Request, res: Response) => {
    const started = Date.now();
    const modelId = typeof req.body?.modelId === 'string' ? req.body.modelId : '';
    const sampleBrand = typeof req.body?.sampleBrand === 'string' ? req.body.sampleBrand.slice(0, 300) : 'Clínica dental en Valencia, trato cercano, ortodoncia invisible.';
    const entry = runtimeAiConfig.models.find((m) => m.id === modelId) || runtimeAiConfig.models[0];

    if (entry.provider === 'local') {
      const outputText = `Ejemplo local (0 €) para "${sampleBrand.slice(0, 80)}":\nTitular: Cuidamos tu caso con claridad desde el primer día\nCTA: Escríbenos para consultar disponibilidad.`;
      return res.json({
        ok: true,
        modelId: entry.id,
        provider: 'local',
        modelName: entry.modelName,
        latencyMs: Date.now() - started,
        outputText,
        usage: {
          model: entry.modelName,
          provider: 'local',
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          estimatedCostEur: 0,
          zeroCost: true,
        },
        budget: getDailyBudgetStatus(),
      });
    }

    try {
      const { text, usage } = await callSingleConfiguredModel(
        entry,
        `Redacta 1 micro-publicación de prueba (titular <=8 palabras + caption <=30 palabras) en español de España para: ${sampleBrand}`,
        'Redactor breve en español de España. No inventes precios ni premios.'
      );
      return res.json({
        ok: true,
        modelId: entry.id,
        provider: entry.provider,
        modelName: entry.modelName,
        latencyMs: Date.now() - started,
        outputText: text,
        usage,
        budget: getDailyBudgetStatus(),
      });
    } catch (err) {
      const errInfo = classifyGeminiError(err);
      return res.status(errInfo.httpStatus).json({
        ok: false,
        modelId: entry.id,
        provider: entry.provider,
        modelName: entry.modelName,
        latencyMs: Date.now() - started,
        outputText: '',
        usage: {
          model: entry.modelName,
          provider: entry.provider,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          estimatedCostEur: 0,
        },
        error: errInfo.message,
        budget: getDailyBudgetStatus(),
      });
    }
  });

  app.post('/api/validate-url', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      const validation = await validateExternalUrl(rawUrl);
      if (!validation.ok || !validation.normalizedUrl) {
        return res.status(400).json({
          valid: false,
          error: validation.error || 'URL no válida.',
        });
      }

      const site = await safeFetchWebsite(validation.normalizedUrl);
      return res.json({
        valid: true,
        normalizedUrl: validation.normalizedUrl,
        hostname: validation.hostname,
        reachable: site.reachable,
        statusCode: site.statusCode ?? null,
        title: site.title || '',
        description: site.description || '',
        warning: site.warning || null,
      });
    } catch {
      return res.status(500).json({
        valid: false,
        error: 'Error inesperado al comprobar la URL. Inténtalo de nuevo.',
      });
    }
  });

  app.post('/api/analyze-brand', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      const manualNotes = typeof req.body?.manualNotes === 'string' ? req.body.manualNotes.slice(0, 1500) : '';
      const forceRefresh = Boolean(req.body?.forceRefresh);
      const explicitUseAi = req.body?.useAi === true || (!runtimeAiConfig.localHtmlOnlyByDefault && req.body?.useAi !== false);

      const validation = await validateExternalUrl(rawUrl);
      if (!validation.ok || !validation.normalizedUrl || !validation.hostname) {
        return res.status(400).json({
          error: validation.error || 'URL no válida.',
        });
      }

      // Modo por defecto a 0 €: Lectura local de HTML, OpenGraph y JSON-LD sin gastar IA
      if (!explicitUseAi) {
        const site = await safeFetchWebsite(validation.normalizedUrl);
        const localPayload = buildBrandLocallyFromSite(
          validation.normalizedUrl,
          validation.hostname,
          site
        );
        return res.json({
          ...localPayload,
          cached: false,
          usage: {
            model: 'extractor-html-local',
            provider: 'local',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            estimatedCostEur: 0,
            zeroCost: true,
          },
          budget: getDailyBudgetStatus(),
        });
      }

      if (!manualNotes && !forceRefresh) {
        const cachedPayload = getCachedBrandAnalysis(validation.normalizedUrl);
        if (cachedPayload) {
          return res.json({
            ...cachedPayload,
            cached: true,
            usage: {
              model: 'cache-24h',
              provider: 'local',
              inputTokens: 0,
              outputTokens: 0,
              totalTokens: 0,
              estimatedCostEur: 0,
              cacheHit: true,
            },
            budget: getDailyBudgetStatus(),
          });
        }
      }

      const site = await safeFetchWebsite(validation.normalizedUrl);
      const contextText = [
        `URL: ${validation.normalizedUrl}`,
        site.title ? `Título: ${site.title}` : '',
        site.description ? `Meta descripción: ${site.description}` : '',
        site.headings?.length ? `Titulares: ${site.headings.join(' | ')}` : '',
        site.jsonLdData?.services?.length ? `Servicios JSON-LD: ${site.jsonLdData.services.join(', ')}` : '',
        site.bodyExcerpt ? `Texto web:\n${site.bodyExcerpt.slice(0, 2200)}` : 'HTML directo no disponible.',
        manualNotes ? `Notas del negocio:\n${manualNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const { text, usage } = await executeOrderedAiCompletion({
        prompt: `Extrae el resumen editorial de marca en español de España en JSON con campos (name, sector, valueProposition, services, tone, targetAudience, insufficientInfo, missingInfoQuestions):\n\n${contextText}`,
        systemInstruction:
          'Estratega de marca en español de España. Extrae solo datos veraces del texto. ' +
          'Nunca inventes precios, años, premios, certificaciones, reseñas ni garantías. ' +
          'Si faltan datos clave (ciudad/zona, servicios concretos o canal de contacto), marca insufficientInfo=true y añade 2-3 preguntas cortas en missingInfoQuestions.',
        geminiSchemaConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              sector: { type: Type.STRING },
              valueProposition: { type: Type.STRING },
              services: { type: Type.ARRAY, items: { type: Type.STRING } },
              tone: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              insufficientInfo: { type: Type.BOOLEAN },
              missingInfoQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'name',
              'sector',
              'valueProposition',
              'services',
              'tone',
              'targetAudience',
              'insufficientInfo',
              'missingInfoQuestions',
            ],
          },
        },
      });

      const parsed = JSON.parse(text || '{}');
      const payload = {
        normalizedUrl: validation.normalizedUrl,
        reachable: site.reachable,
        warning: site.warning || null,
        brand: {
          name: String(parsed.name || validation.hostname || 'Mi negocio').slice(0, 160),
          sector: String(parsed.sector || 'Servicios profesionales').slice(0, 120),
          valueProposition: String(parsed.valueProposition || '').slice(0, 1200),
          services: Array.isArray(parsed.services) ? parsed.services.slice(0, 8).map((s: unknown) => String(s).slice(0, 160)) : [],
          tone: String(parsed.tone || 'Cercano y profesional').slice(0, 300),
          targetAudience: String(parsed.targetAudience || '').slice(0, 600),
          insufficientInfo: Boolean(parsed.insufficientInfo || !site.reachable),
          missingInfoQuestions: Array.isArray(parsed.missingInfoQuestions)
            ? parsed.missingInfoQuestions.slice(0, 4).map((q: unknown) => String(q).slice(0, 280))
            : [],
        },
      };

      if (!manualNotes && site.reachable && payload.brand.name) {
        setCachedBrandAnalysis(validation.normalizedUrl, payload);
      }

      return res.json({
        ...payload,
        cached: false,
        extractionSource: 'ai',
        usage,
        budget: getDailyBudgetStatus(),
      });
    } catch (err) {
      const errInfo = classifyGeminiError(err);
      return res.status(errInfo.httpStatus).json({
        error: errInfo.message,
        budgetExceeded: Boolean(errInfo.budgetExceeded),
        budget: getDailyBudgetStatus(),
      });
    }
  });

  function normalizeGeneratedPostsForBlock(
    rawItems: unknown,
    block: BlockConfig,
    startDate?: string
  ) {
    const items = Array.isArray(rawItems) ? rawItems : [];
    const allowedFormats = ['carrusel', 'post', 'reel_guion', 'historia'];
    return items.slice(0, 5).map((item: Record<string, unknown>, idx) => {
      const globalIndex = block.startIndex + idx;
      const platform: 'instagram' | 'facebook' = item.platform === 'facebook' ? 'facebook' : 'instagram';
      const format = allowedFormats.includes(String(item.format)) ? String(item.format) : 'post';
      const slot = computeScheduleSlot(globalIndex, startDate);

      return {
        index: globalIndex,
        blockId: block.id,
        blockLabel: block.label,
        platform,
        format,
        headline: String(item.headline || `Publicación ${globalIndex}`).slice(0, 240),
        bodyText: String(item.bodyText || '').slice(0, 2000),
        caption: String(item.caption || '').slice(0, 2500),
        hashtags: Array.isArray(item.hashtags)
          ? item.hashtags.slice(0, 8).map((h: unknown) => {
              const tag = String(h).trim();
              return tag.startsWith('#') ? tag.slice(0, 60) : `#${tag.slice(0, 59)}`;
            })
          : [],
        cta: String(item.cta || '').slice(0, 280),
        imageSuggestion: String(item.imageSuggestion || '').slice(0, 800),
        scheduledDate: slot.date,
        scheduledTime: slot.time,
        status: 'borrador',
        errorReason: '',
        metaReadyPayload: buildMetaPreview(platform),
      };
    });
  }

  const postItemSchema = {
    type: Type.OBJECT,
    properties: {
      platform: { type: Type.STRING, enum: ['instagram', 'facebook'] },
      format: { type: Type.STRING, enum: ['carrusel', 'post', 'reel_guion', 'historia'] },
      headline: { type: Type.STRING },
      bodyText: { type: Type.STRING },
      caption: { type: Type.STRING },
      hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
      cta: { type: Type.STRING },
      imageSuggestion: { type: Type.STRING },
    },
    required: ['platform', 'format', 'headline', 'bodyText', 'caption', 'hashtags', 'cta', 'imageSuggestion'],
  };

  app.post('/api/generate-posts-stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const brand = req.body?.brand;
      const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : undefined;
      const aiMode = req.body?.aiMode === 'estandar' ? 'estandar' : 'economico';
      const preferredModelId =
        typeof req.body?.preferredModelId === 'string' ? req.body.preferredModelId : undefined;
      const templateGuides =
        typeof req.body?.templateGuides === 'string' ? req.body.templateGuides.slice(0, 1200) : '';

      if (!brand || typeof brand.name !== 'string') {
        sendEvent('error', {
          message: 'Faltan los datos del resumen de marca para generar las publicaciones.',
          budget: getDailyBudgetStatus(),
        });
        res.end();
        return;
      }

      const brandContext = [
        `Negocio: ${brand.name}`,
        `Web: ${brand.websiteUrl || ''}`,
        `Sector: ${brand.sector || ''}`,
        `Propuesta de valor: ${String(brand.valueProposition || '').slice(0, aiMode === 'economico' ? 350 : 600)}`,
        `Servicios: ${Array.isArray(brand.services) ? brand.services.slice(0, 8).join(', ') : ''}`,
        `Tono: ${brand.tone || 'Cercano y profesional'}`,
        `Público: ${String(brand.targetAudience || '').slice(0, aiMode === 'economico' ? 200 : 350)}`,
        brand.confirmedDetails
          ? `Aclaraciones:\n${String(brand.confirmedDetails).slice(0, aiMode === 'economico' ? 350 : 600)}`
          : '',
        templateGuides ? `Esqueleto de plantillas a adaptar:\n${templateGuides}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const totalUsage: ServerUsagePayload = {
        model: 'cascada-ia',
        provider: 'local',
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        estimatedCostEur: 0,
        cacheHit: false,
      };

      const itemFieldSpec =
        'Cada objeto de publicación debe tener exactamente estas claves: ' +
        'platform ("instagram" o "facebook"), format ("carrusel", "post", "reel_guion" o "historia"), ' +
        'headline (string), bodyText (string), caption (string), hashtags (array de strings), cta (string), imageSuggestion (string).';

      if (aiMode === 'economico') {
        sendEvent('progress', {
          blockIndex: 1,
          totalBlocks: CONTENT_BLOCKS.length,
          blockId: CONTENT_BLOCKS[0].id,
          blockLabel: CONTENT_BLOCKS[0].label,
          message: 'Generando los 4 bloques en 1 llamada compacta según prioridad de modelos...',
        });

        const { text, usage } = await executeOrderedAiCompletion({
          preferredModelId,
          prompt:
            `Genera exactamente un objeto JSON con las claves "block1Posts", "block2Posts", "block3Posts" y "block4Posts" (cada una un array de 5 publicaciones):\n` +
            `- block1Posts (5): "${CONTENT_BLOCKS[0].label}" — ${CONTENT_BLOCKS[0].goal}\n` +
            `- block2Posts (5): "${CONTENT_BLOCKS[1].label}" — ${CONTENT_BLOCKS[1].goal}\n` +
            `- block3Posts (5): "${CONTENT_BLOCKS[2].label}" — ${CONTENT_BLOCKS[2].goal}\n` +
            `- block4Posts (5): "${CONTENT_BLOCKS[3].label}" — ${CONTENT_BLOCKS[3].goal}\n\n` +
            `${itemFieldSpec}\n\n` +
            `Marca:\n${brandContext}\n\n` +
            `Alterna "instagram" y "facebook" y varía formatos ("carrusel", "post", "reel_guion", "historia").`,
          systemInstruction:
            'Redactor senior en español de España. Nunca inventes precios, cifras, premios, certificados, reseñas ni garantías. ' +
            'Modo ultra-económico: sé directo y breve (headline <=8 palabras, bodyText 2 líneas, caption 25-45 palabras, 3 hashtags minúscula sin espacios, cta corta, imageSuggestion breve).',
          geminiSchemaConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                block1Posts: { type: Type.ARRAY, items: postItemSchema },
                block2Posts: { type: Type.ARRAY, items: postItemSchema },
                block3Posts: { type: Type.ARRAY, items: postItemSchema },
                block4Posts: { type: Type.ARRAY, items: postItemSchema },
              },
              required: ['block1Posts', 'block2Posts', 'block3Posts', 'block4Posts'],
            },
          },
        });

        totalUsage.model = usage.model;
        totalUsage.provider = usage.provider;
        totalUsage.inputTokens += usage.inputTokens;
        totalUsage.outputTokens += usage.outputTokens;
        totalUsage.totalTokens += usage.totalTokens;
        totalUsage.estimatedCostEur = Number(
          (totalUsage.estimatedCostEur + usage.estimatedCostEur).toFixed(6)
        );
        totalUsage.zeroCost = usage.zeroCost;

        const parsedAll = JSON.parse((text || '{}').trim());
        const keys = ['block1Posts', 'block2Posts', 'block3Posts', 'block4Posts'] as const;

        for (let bIdx = 0; bIdx < CONTENT_BLOCKS.length; bIdx++) {
          const block = CONTENT_BLOCKS[bIdx];
          sendEvent('progress', {
            blockIndex: bIdx + 1,
            totalBlocks: CONTENT_BLOCKS.length,
            blockId: block.id,
            blockLabel: block.label,
            message: `Estructurando ${block.label}...`,
          });
          const normalized = normalizeGeneratedPostsForBlock(
            parsedAll[keys[bIdx]],
            block,
            startDate
          );
          sendEvent('block', {
            blockIndex: bIdx + 1,
            blockId: block.id,
            posts: normalized,
          });
        }
      } else {
        const blockPairs: [number, number][] = [
          [0, 1],
          [2, 3],
        ];

        for (const [firstIdx, secondIdx] of blockPairs) {
          const firstBlock = CONTENT_BLOCKS[firstIdx];
          const secondBlock = CONTENT_BLOCKS[secondIdx];

          sendEvent('progress', {
            blockIndex: firstIdx + 1,
            totalBlocks: CONTENT_BLOCKS.length,
            blockId: firstBlock.id,
            blockLabel: firstBlock.label,
            message: `Redactando ${firstBlock.label} y ${secondBlock.label}...`,
          });

          const { text, usage } = await executeOrderedAiCompletion({
            preferredModelId,
            prompt:
              `Genera un objeto JSON con las claves "firstBlockPosts" (5 piezas) y "secondBlockPosts" (5 piezas):\n` +
              `- firstBlockPosts (5): "${firstBlock.label}" — ${firstBlock.goal}\n` +
              `- secondBlockPosts (5): "${secondBlock.label}" — ${secondBlock.goal}\n\n` +
              `${itemFieldSpec}\n\n` +
              `Marca verificada:\n${brandContext}\n\n` +
              `Alterna "instagram" y "facebook" y varía formatos ("carrusel", "post", "reel_guion", "historia").`,
            systemInstruction:
              'Redactor senior en español de España (vosotros/tú natural, ortografía impecable de España). ' +
              'REGLA ESTRICTA: No inventes precios, descuentos, años, certificados, premios, reseñas ni garantías ausentes en los datos. ' +
              'Sé conciso para optimizar lectura móvil: headline <=10 palabras, bodyText 2-4 líneas, caption 40-85 palabras, 4-5 hashtags en minúsculas sin espacios, cta directa e imageSuggestion breve y realista.',
            geminiSchemaConfig: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  firstBlockPosts: { type: Type.ARRAY, items: postItemSchema },
                  secondBlockPosts: { type: Type.ARRAY, items: postItemSchema },
                },
                required: ['firstBlockPosts', 'secondBlockPosts'],
              },
            },
          });

          totalUsage.model = usage.model;
          totalUsage.provider = usage.provider;
          totalUsage.inputTokens += usage.inputTokens;
          totalUsage.outputTokens += usage.outputTokens;
          totalUsage.totalTokens += usage.totalTokens;
          totalUsage.estimatedCostEur = Number(
            (totalUsage.estimatedCostEur + usage.estimatedCostEur).toFixed(6)
          );
          totalUsage.zeroCost = usage.zeroCost;

          const parsedBatch = JSON.parse((text || '{}').trim());
          const firstNormalized = normalizeGeneratedPostsForBlock(
            parsedBatch.firstBlockPosts,
            firstBlock,
            startDate
          );
          const secondNormalized = normalizeGeneratedPostsForBlock(
            parsedBatch.secondBlockPosts,
            secondBlock,
            startDate
          );

          sendEvent('block', {
            blockIndex: firstIdx + 1,
            blockId: firstBlock.id,
            posts: firstNormalized,
          });

          sendEvent('progress', {
            blockIndex: secondIdx + 1,
            totalBlocks: CONTENT_BLOCKS.length,
            blockId: secondBlock.id,
            blockLabel: secondBlock.label,
            message: `Completando ${secondBlock.label}...`,
          });

          sendEvent('block', {
            blockIndex: secondIdx + 1,
            blockId: secondBlock.id,
            posts: secondNormalized,
          });
        }
      }

      sendEvent('done', {
        totalPosts: 20,
        usage: totalUsage,
        budget: getDailyBudgetStatus(),
      });
      res.end();
    } catch (err) {
      const errInfo = classifyGeminiError(err);
      sendEvent('error', {
        message: errInfo.message,
        budgetExceeded: Boolean(errInfo.budgetExceeded),
        budget: getDailyBudgetStatus(),
      });
      res.end();
    }
  });

  app.post('/api/regenerate', async (req: Request, res: Response) => {
    try {
      const mode = req.body?.mode === 'block' ? 'block' : 'single';
      const brand = req.body?.brand;
      const blockId = req.body?.blockId;
      const instruction =
        typeof req.body?.instruction === 'string' ? req.body.instruction.slice(0, 400) : '';
      const currentPost = req.body?.post;
      const preferredModelId =
        typeof req.body?.preferredModelId === 'string' ? req.body.preferredModelId : undefined;
      const templateContext =
        typeof req.body?.templateContext === 'string'
          ? req.body.templateContext.slice(0, 800)
          : '';

      if (!brand || typeof brand.name !== 'string') {
        return res.status(400).json({ error: 'Faltan los datos de marca para regenerar.' });
      }

      const block = CONTENT_BLOCKS.find((b) => b.id === blockId) || CONTENT_BLOCKS[0];

      const brandContext = [
        `Negocio: ${brand.name}`,
        `Sector: ${brand.sector || ''}`,
        `Propuesta: ${String(brand.valueProposition || '').slice(0, 500)}`,
        `Servicios: ${Array.isArray(brand.services) ? brand.services.slice(0, 8).join(', ') : ''}`,
        `Tono: ${brand.tone || ''}`,
        `Público: ${String(brand.targetAudience || '').slice(0, 300)}`,
        brand.confirmedDetails ? `Aclaraciones: ${String(brand.confirmedDetails).slice(0, 500)}` : '',
        templateContext ? `Plantilla base sugerida:\n${templateContext}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      if (mode === 'single' && currentPost) {
        const { text, usage } = await executeOrderedAiCompletion({
          preferredModelId,
          prompt:
            `Reescribe esta publicación como un objeto JSON con claves (platform, format, headline, bodyText, caption, hashtags, cta, imageSuggestion) para ${currentPost.platform || 'instagram'} (${currentPost.format || 'post'}) del bloque "${block.label}".\n` +
            `Actual: "${currentPost.headline}" — ${String(currentPost.caption || '').slice(0, 400)}\n` +
            (instruction ? `Indicaciones: ${instruction}\n` : 'Enfoque fresco fiel a la marca.\n') +
            `\nDatos:\n${brandContext}`,
          systemInstruction:
            'Redacta en español de España (caption 35-75 palabras, 4 hashtags). Nunca inventes precios, cifras, premios, opiniones, certificados ni garantías.',
          geminiSchemaConfig: {
            responseMimeType: 'application/json',
            responseSchema: postItemSchema,
          },
        });

        const parsed = JSON.parse((text || '{}').trim());
        const item = parsed.post && typeof parsed.post === 'object' ? parsed.post : parsed;
        const platform: 'instagram' | 'facebook' = item.platform === 'facebook' ? 'facebook' : 'instagram';
        return res.json({
          mode: 'single',
          usage,
          budget: getDailyBudgetStatus(),
          post: {
            platform,
            format: ['carrusel', 'post', 'reel_guion', 'historia'].includes(item.format)
              ? item.format
              : 'post',
            headline: String(item.headline || currentPost.headline).slice(0, 240),
            bodyText: String(item.bodyText || '').slice(0, 2000),
            caption: String(item.caption || '').slice(0, 2500),
            hashtags: Array.isArray(item.hashtags)
              ? item.hashtags.slice(0, 8).map((h: unknown) => {
                  const tag = String(h).trim();
                  return tag.startsWith('#') ? tag.slice(0, 60) : `#${tag.slice(0, 59)}`;
                })
              : [],
            cta: String(item.cta || '').slice(0, 280),
            imageSuggestion: String(item.imageSuggestion || '').slice(0, 800),
            metaReadyPayload: buildMetaPreview(platform),
          },
        });
      }

      // Regenerar bloque completo (5 publicaciones)
      const { text, usage } = await executeOrderedAiCompletion({
        preferredModelId,
        prompt:
          `Genera un objeto JSON con la clave "posts" conteniendo un array de 5 publicaciones nuevas para "${block.label}".\n` +
          `Cada objeto de "posts" debe tener: platform, format, headline, bodyText, caption, hashtags (array), cta, imageSuggestion.\n` +
          `Objetivo: ${block.goal}\n` +
          (instruction ? `Indicaciones: ${instruction}\n` : '') +
          `\nDatos:\n${brandContext}`,
        systemInstruction:
          'Redacta 5 publicaciones en español de España alternando Instagram y Facebook (caption 35-75 palabras, 4 hashtags). Nunca inventes precios, cifras, premios, opiniones, certificados ni garantías.',
        geminiSchemaConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              posts: {
                type: Type.ARRAY,
                items: postItemSchema,
              },
            },
            required: ['posts'],
          },
        },
      });

      const parsedBlock = JSON.parse((text || '{}').trim());
      const items = Array.isArray(parsedBlock)
        ? parsedBlock
        : Array.isArray(parsedBlock.posts)
          ? parsedBlock.posts
          : [];
      const posts = normalizeGeneratedPostsForBlock(items, block).map(
        ({ scheduledDate: _sd, scheduledTime: _st, status: _s, errorReason: _e, ...rest }) => rest
      );

      return res.json({
        mode: 'block',
        blockId: block.id,
        posts,
        usage,
        budget: getDailyBudgetStatus(),
      });
    } catch (err) {
      const errInfo = classifyGeminiError(err);
      return res.status(errInfo.httpStatus).json({
        error: errInfo.message,
        budgetExceeded: Boolean(errInfo.budgetExceeded),
        budget: getDailyBudgetStatus(),
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BexIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error al iniciar el servidor BexIA:', err);
  process.exit(1);
});
