import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  FlaskConical,
  RotateCcw,
  Save,
  Shield,
  Table,
} from 'lucide-react';
import {
  BLOCK_DEFINITIONS,
  type AdminAiConfig,
  type BusinessRecord,
  type DailyBudgetStatus,
  type EventLogItem,
  type MessageTemplateRecord,
  type ModelTestResult,
  type PlatformType,
  type PostFormat,
  type PostItem,
  type UserProfile,
  type VariantCountOption,
} from '../types';

interface AsExiaAdminViewProps {
  currentUser: UserProfile | null;
  adminUsers: UserProfile[];
  businesses: BusinessRecord[];
  posts: PostItem[];
  events: EventLogItem[];
  adminAiConfig: AdminAiConfig;
  dailyBudget: DailyBudgetStatus | null;
  templates: MessageTemplateRecord[];
  onSaveAdminAiConfig: (config: AdminAiConfig) => Promise<void>;
  onSaveTemplate: (tpl: MessageTemplateRecord) => Promise<void>;
  onTestModel: (modelId: string, sampleBrand: string) => Promise<ModelTestResult>;
  onSelectBusiness: (businessId: string) => void;
  onAdminResetPost: (post: PostItem, nextStatus: 'programado' | 'publicado') => Promise<void>;
  onOpenAuth: () => void;
}

type AdminTab = 'supervision' | 'modelos' | 'plantillas';

const COST_TIER_LABELS: Record<string, string> = {
  gratis: '0 € local',
  capa_gratuita: 'Capa gratuita',
  economico: 'Económico',
  premium: 'Pago / Respaldo',
};

const FORMAT_LABELS: Record<PostFormat, string> = {
  carrusel: 'Carrusel',
  post: 'Post',
  reel_guion: 'Guion Reel',
  historia: 'Historia',
};

function formatEur4(v: number): string {
  return `${v.toLocaleString('es-ES', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })} €`;
}

export function AsExiaAdminView({
  currentUser,
  adminUsers,
  businesses,
  posts,
  events,
  adminAiConfig,
  dailyBudget,
  templates,
  onSaveAdminAiConfig,
  onSaveTemplate,
  onTestModel,
  onSelectBusiness,
  onAdminResetPost,
  onOpenAuth,
}: AsExiaAdminViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('modelos');
  const [draftConfig, setDraftConfig] = useState<AdminAiConfig>(adminAiConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  // Banco de pruebas de modelos
  const [sampleBrand, setSampleBrand] = useState(
    'Clínica dental en Valencia, trato cercano, ortodoncia invisible e higiene preventiva.'
  );
  const [testingModelId, setTestingModelId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<ModelTestResult[]>([]);

  // Gestión de plantillas y variantes
  const [tplPlatformFilter, setTplPlatformFilter] = useState<'todas' | PlatformType>('todas');
  const [tplFormatFilter, setTplFormatFilter] = useState<'todos' | PostFormat>('todos');
  const [editingTpl, setEditingTpl] = useState<MessageTemplateRecord | null>(null);
  const [savingTpl, setSavingTpl] = useState(false);

  // Sincronización manual cuando cambia prop adminAiConfig
  const [lastSyncedAt, setLastSyncedAt] = useState(adminAiConfig.updatedAtIso || '');
  if ((adminAiConfig.updatedAtIso || '') !== lastSyncedAt) {
    setDraftConfig(adminAiConfig);
    setLastSyncedAt(adminAiConfig.updatedAtIso || '');
  }

  const isGlobalAdmin = currentUser?.role === 'admin';
  const errorPosts = posts.filter((p) => p.status === 'error');
  const publishedCount = posts.filter((p) => p.status === 'publicado').length;

  function moveModel(idx: number, delta: -1 | 1) {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= draftConfig.models.length) return;
    const copy = [...draftConfig.models];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    setDraftConfig({
      ...draftConfig,
      models: copy.map((m, i) => ({ ...m, priority: i + 1 })),
    });
  }

  function toggleModelEnabled(idx: number) {
    const copy = draftConfig.models.map((m, i) =>
      i === idx ? { ...m, enabled: !m.enabled } : m
    );
    setDraftConfig({ ...draftConfig, models: copy });
  }

  async function handleRunModelTest(modelId: string) {
    setTestingModelId(modelId);
    try {
      const result = await onTestModel(modelId, sampleBrand);
      setTestResults((prev) => [result, ...prev.filter((r) => r.modelId !== modelId)].slice(0, 8));
    } finally {
      setTestingModelId(null);
    }
  }

  const filteredTemplates = templates.filter((t) => {
    if (tplPlatformFilter !== 'todas' && t.platform !== tplPlatformFilter) return false;
    if (tplFormatFilter !== 'todos' && t.format !== tplFormatFilter) return false;
    return true;
  });

  const providersStatus = dailyBudget?.availableProviders || {
    local: true,
    groq: false,
    openrouter: false,
    gemini: false,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Consola AsExIA · Control de gasto, orden de modelos y plantillas
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Panel de administración AsExIA
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isGlobalAdmin
              ? 'Sesión de administración verificada: puedes guardar el orden de modelos, tope diario y plantillas en servidor y Firebase.'
              : 'Puedes probar modelos, ajustar el orden en esta sesión o iniciar sesión como administrador AsExIA para persistir reglas globales en Firebase.'}
          </p>
        </div>

        {!currentUser && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Acceder como AsExIA
          </button>
        )}
      </div>

      {/* Selector de pestañas AsExIA */}
      <div
        role="tablist"
        aria-label="Secciones de administración AsExIA"
        className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit"
      >
        {(
          [
            { id: 'modelos', label: 'Modelos y tope IA', icon: Cpu },
            { id: 'plantillas', label: 'Plantillas y variantes', icon: Table },
            { id: 'supervision', label: 'Supervisión y eventos', icon: Shield },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* PESTAÑA 1: MODELOS, ORDEN DE CASCADA, TOPE DE GASTO Y BANCO DE PRUEBAS */}
      {activeTab === 'modelos' && (
        <div className="space-y-6">
          {/* KPIs de presupuesto y claves detectadas en servidor */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Gasto servidor hoy</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatEur4(dailyBudget?.spentEur ?? 0)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Tope diario configurado</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {draftConfig.dailyBudgetEur.toLocaleString('es-ES', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                €
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Peticiones externas hoy</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {dailyBudget?.requestsToday ?? 0}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Claves activas en servidor</p>
              <p className="text-xs font-medium text-slate-700 mt-2 leading-relaxed">
                Local: <strong className="text-emerald-700">Sí</strong> · Groq:{' '}
                <strong className={providersStatus.groq ? 'text-emerald-700' : 'text-slate-400'}>
                  {providersStatus.groq ? 'Sí' : 'No'}
                </strong>{' '}
                · OpenRouter:{' '}
                <strong
                  className={providersStatus.openrouter ? 'text-emerald-700' : 'text-slate-400'}
                >
                  {providersStatus.openrouter ? 'Sí' : 'No'}
                </strong>{' '}
                · Gemini:{' '}
                <strong className={providersStatus.gemini ? 'text-emerald-700' : 'text-slate-400'}>
                  {providersStatus.gemini ? 'Sí' : 'No'}
                </strong>
              </p>
            </div>
          </div>

          {/* Tabla ordenable de modelos */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Prioridad y orden de modelos a utilizar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Las claves de Groq, OpenRouter o Gemini se leen únicamente desde variables seguras del servidor (Settings &gt; Secrets).
                </p>
              </div>
              <button
                type="button"
                disabled={savingConfig}
                onClick={async () => {
                  setSavingConfig(true);
                  try {
                    await onSaveAdminAiConfig(draftConfig);
                  } finally {
                    setSavingConfig(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-blue-800 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {savingConfig ? 'Guardando...' : 'Guardar configuración'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Orden</th>
                    <th className="py-2.5 px-4 font-semibold">Modelo / Proveedor</th>
                    <th className="py-2.5 px-4 font-semibold">Coste</th>
                    <th className="py-2.5 px-4 font-semibold">Credencial servidor</th>
                    <th className="py-2.5 px-4 font-semibold">Estado</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Probar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {draftConfig.models.map((m, idx) => {
                    const keyReady = providersStatus[m.provider];
                    const isTestingThis = testingModelId === m.id;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono tabular-nums font-bold text-slate-900 w-5">
                              {idx + 1}.
                            </span>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveModel(idx, -1)}
                              aria-label={`Subir ${m.label}`}
                              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draftConfig.models.length - 1}
                              onClick={() => moveModel(idx, 1)}
                              aria-label={`Bajar ${m.label}`}
                              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{m.label}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{m.modelName}</span> · {m.notes}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs">
                          <div className="font-semibold text-slate-800">
                            {COST_TIER_LABELS[m.costTier] || m.costTier}
                          </div>
                          <div className="font-mono tabular-nums text-slate-500">
                            {m.inputRateEurPer1M === 0 && m.outputRateEurPer1M === 0
                              ? '0,0000 €/1M'
                              : `${m.inputRateEurPer1M} / ${m.outputRateEurPer1M} €/1M`}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs">
                          {m.provider === 'local' ? (
                            <span className="text-emerald-700 font-semibold">Sin clave (local)</span>
                          ) : keyReady ? (
                            <span className="text-emerald-700 font-semibold">Lista en Secrets</span>
                          ) : (
                            <span className="text-amber-700 font-medium">Falta variable</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={m.enabled}
                              onChange={() => toggleModelEnabled(idx)}
                              className="w-4 h-4 rounded border-slate-300 text-blue-700"
                            />
                            {m.enabled ? 'Activo' : 'Inactivo'}
                          </label>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isTestingThis}
                            onClick={() => void handleRunModelTest(m.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <FlaskConical className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                            {isTestingThis ? 'Probando...' : 'Probar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Reglas de contención de gasto */}
            <div className="p-5 border-t border-slate-200 bg-slate-50/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label
                  htmlFor="daily-budget-input"
                  className="block font-semibold text-slate-800 mb-1"
                >
                  Tope de gasto diario (€)
                </label>
                <input
                  id="daily-budget-input"
                  type="number"
                  step="0.05"
                  min="0"
                  max="100"
                  value={draftConfig.dailyBudgetEur}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      dailyBudgetEur: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="default-variants-select"
                  className="block font-semibold text-slate-800 mb-1"
                >
                  Variantes por defecto en tablas
                </label>
                <select
                  id="default-variants-select"
                  value={draftConfig.defaultVariantCount}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      defaultVariantCount: Number(e.target.value) as VariantCountOption,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                >
                  <option value={1}>1 variante</option>
                  <option value={3}>3 variantes</option>
                  <option value={5}>5 variantes</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.localHtmlOnlyByDefault}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      localHtmlOnlyByDefault: e.target.checked,
                    })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  <strong className="block text-slate-900">Lectura web local (0 €) por defecto</strong>
                  <span className="text-slate-500">
                    Lee HTML, OpenGraph y JSON-LD sin llamar a ninguna API salvo clic explícito.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.allowPaidAiFallback}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      allowPaidAiFallback: e.target.checked,
                    })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  <strong className="block text-slate-900">Permitir salto a Gemini Hydrogen</strong>
                  <span className="text-slate-500">
                    Desactivado por seguridad para evitar gasto o límite de cuota.
                  </span>
                </span>
              </label>
            </div>
          </section>

          {/* Banco de pruebas en vivo */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Banco de pruebas para comparar resultados y gasto
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Escribe un negocio de muestra y pulsa «Probar» en cualquier fila de la tabla superior para comparar redacción, latencia y coste real.
              </p>
            </div>

            <input
              type="text"
              value={sampleBrand}
              onChange={(e) => setSampleBrand(e.target.value)}
              aria-label="Contexto de negocio para prueba de modelo"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />

            {testResults.length === 0 ? (
              <p className="text-xs text-slate-500">
                Aún no has ejecutado ninguna prueba en esta sesión.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Modelo</th>
                      <th className="py-2 px-3 font-semibold">Latencia</th>
                      <th className="py-2 px-3 font-semibold">Tokens</th>
                      <th className="py-2 px-3 font-semibold">Coste</th>
                      <th className="py-2 px-3 font-semibold">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {testResults.map((res) => (
                      <tr key={res.modelId}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap align-top">
                          {res.modelName}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap align-top">
                          {res.latencyMs} ms
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap align-top">
                          {res.usage.totalTokens}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap align-top">
                          {formatEur4(res.usage.estimatedCostEur)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-pre-line">
                          {res.ok ? (
                            res.outputText
                          ) : (
                            <span className="text-red-700 font-medium">{res.error}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PESTAÑA 2: PLANTILLAS PREGENERADAS POR RED, FORMATO Y BLOQUE */}
      {activeTab === 'plantillas' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Catálogo de plantillas y respuestas por red y formato
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Variables disponibles: {'{negocio}'}, {'{sector}'}, {'{propuesta}'}, {'{servicio}'}, {'{tono}'}, {'{publico}'}, {'{web}'}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar plantillas por red"
                value={tplPlatformFilter}
                onChange={(e) => setTplPlatformFilter(e.target.value as 'todas' | PlatformType)}
                className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
              >
                <option value="todas">Todas las redes</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
              </select>
              <select
                aria-label="Filtrar plantillas por formato"
                value={tplFormatFilter}
                onChange={(e) => setTplFormatFilter(e.target.value as 'todos' | PostFormat)}
                className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
              >
                <option value="todos">Todos los formatos</option>
                {(Object.keys(FORMAT_LABELS) as PostFormat[]).map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {FORMAT_LABELS[fmt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Red / Formato</th>
                      <th className="py-2.5 px-3.5 font-semibold">Plantilla y bloque</th>
                      <th className="py-2.5 px-3.5 font-semibold text-center">Variantes</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredTemplates.map((tpl) => {
                      const blockName =
                        BLOCK_DEFINITIONS.find((b) => b.id === tpl.blockId)?.shortLabel ||
                        tpl.blockId;
                      return (
                        <tr key={tpl.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="capitalize font-semibold text-slate-900">
                              {tpl.platform}
                            </div>
                            <div className="text-slate-500">{FORMAT_LABELS[tpl.format]}</div>
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-slate-900">{tpl.title}</div>
                            <div className="text-slate-500">
                              {blockName} · {tpl.active ? 'Activa' : 'Inactiva'}
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-center font-mono tabular-nums text-slate-800">
                            {tpl.variants.length}
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingTpl({ ...tpl, variants: [...tpl.variants] })}
                              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              {!editingTpl ? (
                <p className="text-sm text-slate-600">
                  Selecciona «Editar» en cualquier plantilla de la tabla para ajustar su estructura y sus 5 variantes de respuesta.
                </p>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingTpl(true);
                    try {
                      await onSaveTemplate(editingTpl);
                    } finally {
                      setSavingTpl(false);
                    }
                  }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">Editando plantilla</h3>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingTpl.active}
                        onChange={(e) =>
                          setEditingTpl({ ...editingTpl, active: e.target.checked })
                        }
                        className="w-4 h-4 rounded border-slate-300 text-blue-700"
                      />
                      Activa
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Título</label>
                    <input
                      type="text"
                      required
                      value={editingTpl.title}
                      onChange={(e) => setEditingTpl({ ...editingTpl, title: e.target.value })}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Titular base
                    </label>
                    <input
                      type="text"
                      required
                      value={editingTpl.skeletonHeadline}
                      onChange={(e) =>
                        setEditingTpl({ ...editingTpl, skeletonHeadline: e.target.value })
                      }
                      className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Estructura visual / cuerpo
                    </label>
                    <textarea
                      rows={2}
                      value={editingTpl.skeletonBody}
                      onChange={(e) =>
                        setEditingTpl({ ...editingTpl, skeletonBody: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      CTA base
                    </label>
                    <input
                      type="text"
                      value={editingTpl.skeletonCta}
                      onChange={(e) =>
                        setEditingTpl({ ...editingTpl, skeletonCta: e.target.value })
                      }
                      className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-slate-700">
                      Variantes sugeridas en tabla (hasta 5)
                    </span>
                    {[0, 1, 2, 3, 4].map((vIdx) => (
                      <textarea
                        key={vIdx}
                        rows={2}
                        placeholder={`Variante #${vIdx + 1}`}
                        value={editingTpl.variants[vIdx] || ''}
                        onChange={(e) => {
                          const next = [...editingTpl.variants];
                          next[vIdx] = e.target.value;
                          setEditingTpl({
                            ...editingTpl,
                            variants: next.slice(0, 5),
                          });
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer disabled:opacity-60"
                  >
                    {savingTpl ? 'Guardando plantilla...' : 'Guardar plantilla'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: SUPERVISIÓN OPERATIVA Y EVENTOS META */}
      {activeTab === 'supervision' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Negocios supervisados</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {businesses.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Publicaciones activas</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{posts.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Publicadas (simulado)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {publishedCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-medium text-slate-500">Eventos registrados</p>
              <p className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">{events.length}</p>
            </div>
          </div>

          {isGlobalAdmin && adminUsers.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900">
                  Usuarios registrados ({adminUsers.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Nombre</th>
                      <th className="py-2.5 px-4 font-semibold">Rol</th>
                      <th className="py-2.5 px-4 font-semibold">Plan</th>
                      <th className="py-2.5 px-4 font-semibold">Estado</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Tarjeta sim.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {adminUsers.map((u) => (
                      <tr key={u.uid} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{u.displayName}</td>
                        <td className="py-3 px-4 capitalize text-slate-700">{u.role}</td>
                        <td className="py-3 px-4 capitalize font-semibold text-slate-900">{u.plan}</td>
                        <td className="py-3 px-4 capitalize text-slate-600">{u.planStatus}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {u.simulatedCardLast4 ? `•••• ${u.simulatedCardLast4}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Negocios en cartera</h2>
            </div>
            {businesses.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Todavía no hay negocios guardados en esta sesión.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{biz.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {biz.sector} · {biz.websiteUrl} · {biz.isDemo ? 'Demo' : 'Real'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBusiness(biz.id)}
                      className="min-h-[40px] px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Abrir publicaciones
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {errorPosts.length > 0 && (
            <section className="bg-white border border-red-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-red-200 bg-red-50/50 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700" aria-hidden="true" />
                <h2 className="text-base font-bold text-red-950">
                  Publicaciones con error ({errorPosts.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-200">
                {errorPosts.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        #{p.index} · {p.headline}
                      </p>
                      <p className="text-xs text-red-700">{p.errorReason}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdminResetPost(p, 'programado')}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Pasar a programado
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdminResetPost(p, 'publicado')}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Resolver publicado
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Registro de eventos para Meta Graph API
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Trazabilidad completa de validaciones, regeneraciones y simulaciones de publicación.
              </p>
            </div>

            {events.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Aún no se han registrado eventos en esta sesión.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Fecha y hora</th>
                      <th className="py-2.5 px-4 font-semibold">Evento</th>
                      <th className="py-2.5 px-4 font-semibold">Canal</th>
                      <th className="py-2.5 px-4 font-semibold">Endpoint Meta</th>
                      <th className="py-2.5 px-4 font-semibold">Resumen</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {new Date(ev.createdAtIso).toLocaleString('es-ES', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                          {ev.eventType}
                        </td>
                        <td className="py-3 px-4 capitalize text-xs font-semibold text-slate-700">
                          {ev.platform}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {ev.metaEndpointPreview}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 max-w-md">{ev.summary}</td>
                        <td
                          className={`py-3 px-4 text-right text-xs font-semibold uppercase ${
                            ev.status === 'ok'
                              ? 'text-emerald-700'
                              : ev.status === 'error'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {ev.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
