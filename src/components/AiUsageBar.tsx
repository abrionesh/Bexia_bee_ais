import { useState } from 'react';
import { ChevronDown, ChevronUp, Coins, RotateCcw, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import type { AiGenerationMode, AiUsageTotals, DailyBudgetStatus } from '../types';

interface AiUsageBarProps {
  usage: AiUsageTotals;
  aiMode: AiGenerationMode;
  dailyBudget: DailyBudgetStatus | null;
  onChangeMode: (mode: AiGenerationMode) => void;
  onForceZeroCost: () => void;
  onResetUsage: () => void;
  onNavigateCampaigns: () => void;
  onNavigatePlanes: () => void;
  onNavigateAdmin: () => void;
}

const MODE_OPTIONS: {
  id: AiGenerationMode;
  label: string;
  shortCost: string;
  detail: string;
}[] = [
  {
    id: 'plantilla',
    label: 'Plantillas contextuales (Por defecto)',
    shortCost: '0 € · 0 tokens',
    detail: 'Usa tu catálogo de plantillas por red y formato + lectura HTML local sin consumo de IA.',
  },
  {
    id: 'economico',
    label: 'IA ultra-económica / Gratuita',
    shortCost: '1 llamada · gratis / ~0,0008 €',
    detail: 'Usa la cascada ordenada en AsExIA (Groq / OpenRouter :free / Flash-Lite) en 1 petición.',
  },
  {
    id: 'estandar',
    label: 'IA estándar',
    shortCost: '2 llamadas · ~0,0015 €',
    detail: 'Redacción más extensa en 2 bloques paralelos de 10 publicaciones.',
  },
];

function formatEur(value: number): string {
  return `${value.toLocaleString('es-ES', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })} €`;
}

function formatBudgetCap(value: number): string {
  return `${value.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function formatTokens(value: number): string {
  return value.toLocaleString('es-ES');
}

export function AiUsageBar({
  usage,
  aiMode,
  dailyBudget,
  onChangeMode,
  onForceZeroCost,
  onResetUsage,
  onNavigateCampaigns,
  onNavigatePlanes,
  onNavigateAdmin,
}: AiUsageBarProps) {
  const [expanded, setExpanded] = useState(false);

  const budgetCapEur = dailyBudget?.budgetEur && dailyBudget.budgetEur > 0 ? dailyBudget.budgetEur : 0.25;
  const serverSpentEur = dailyBudget?.spentEur ?? usage.estimatedCostEur;
  const fillPct = Math.min(100, Math.round((serverSpentEur / budgetCapEur) * 100));
  const activeModeInfo = MODE_OPTIONS.find((m) => m.id === aiMode) || MODE_OPTIONS[0];
  const isZeroCostMode = aiMode === 'plantilla';
  const budgetExhausted = Boolean(dailyBudget?.exhausted);

  return (
    <section
      aria-label="Uso y gasto de inteligencia artificial"
      className="bg-slate-50 border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Métricas principales sin píldoras */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Coins className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
              Gasto hoy:
              <span className="font-mono tabular-nums text-blue-800">
                {formatEur(serverSpentEur)}
              </span>
              <span className="font-mono tabular-nums text-slate-500 font-normal">
                / Tope {formatBudgetCap(budgetCapEur)}
              </span>
            </span>

            <span className="text-slate-300" aria-hidden="true">·</span>

            <span className="font-mono tabular-nums text-slate-700">
              Sesión: {formatEur(usage.estimatedCostEur)} ({formatTokens(usage.totalTokens)} tokens)
            </span>

            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">·</span>

            <span className="tabular-nums text-slate-600">
              {isZeroCostMode ? (
                <span className="text-emerald-700 font-semibold">Modo 0 € activo</span>
              ) : (
                <span>
                  {usage.totalRequests} {usage.totalRequests === 1 ? 'petición' : 'peticiones'} IA
                </span>
              )}
              {usage.cachedOrZeroCostCount > 0 && (
                <span className="text-emerald-700 font-medium ml-1.5">
                  · {usage.cachedOrZeroCostCount} a 0 € (~{formatEur(usage.estimatedSavedEur)} ahorrados)
                </span>
              )}
            </span>

            {/* Barra de progreso frente al tope diario */}
            <div className="hidden sm:flex items-center gap-2 min-w-[110px]">
              <div
                className="w-24 h-1.5 bg-slate-200 rounded-sm overflow-hidden"
                title={`Consumo diario ${fillPct}% del tope ${formatBudgetCap(budgetCapEur)}`}
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    budgetExhausted ? 'bg-red-600' : fillPct >= 80 ? 'bg-amber-600' : 'bg-blue-700'
                  }`}
                  style={{ width: `${Math.max(serverSpentEur > 0 ? 4 : 0, fillPct)}%` }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {fillPct}%
              </span>
            </div>

            {budgetExhausted && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Tope diario alcanzado
              </span>
            )}
          </div>

          {/* Selector de modo económico y acciones rápidas */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ai-mode-bar-select" className="text-xs font-medium text-slate-600">
              Motor:
            </label>
            <select
              id="ai-mode-bar-select"
              value={aiMode}
              onChange={(e) => onChangeMode(e.target.value as AiGenerationMode)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
            >
              {MODE_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.shortCost})
                </option>
              ))}
            </select>

            {(!isZeroCostMode || budgetExhausted) && (
              <button
                type="button"
                onClick={onForceZeroCost}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
              >
                Usar solo 0 €
              </button>
            )}

            <button
              type="button"
              onClick={onNavigateCampaigns}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              Ver y reutilizar campañas
            </button>

            <button
              type="button"
              onClick={onNavigatePlanes}
              className="md:hidden min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              Planes
            </button>

            <button
              type="button"
              onClick={onNavigateAdmin}
              className="md:hidden min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              AsExIA
            </button>

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {expanded ? 'Ocultar detalle' : 'Ahorro y modelos'}
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Panel desplegable de alternativas económicas e historial reciente */}
        {expanded && (
          <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  Control de gasto por defecto (0 € sin orden expresa)
                </p>
                <span className="text-slate-500">Activo: {activeModeInfo.label}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MODE_OPTIONS.map((opt) => {
                  const selected = aiMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeMode(opt.id)}
                      className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'border-blue-700 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">{opt.label}</div>
                      <div className="font-mono tabular-nums text-[11px] text-blue-800 mt-0.5">
                        {opt.shortCost}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-snug">{opt.detail}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
                <span>• Lectura web local (HTML + OpenGraph + JSON-LD): 0 €.</span>
                <span>• Cascada multi-proveedor configurable y ordenable en AsExIA.</span>
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="text-blue-700 font-semibold hover:underline cursor-pointer"
                >
                  Configurar modelos y plantillas en AsExIA
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                  Últimas operaciones registradas
                </p>
                <button
                  type="button"
                  onClick={onResetUsage}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reiniciar sesión
                </button>
              </div>

              {usage.recentCalls.length === 0 ? (
                <div className="p-3 rounded-xl border border-slate-200 bg-white text-slate-500">
                  Sin gasto de IA registrado en esta sesión. Por defecto se usa el lector HTML local y plantillas contextuales a 0,0000 €.
                </div>
              ) : (
                <div className="border border-slate-200 bg-white rounded-xl divide-y divide-slate-100 max-h-36 overflow-y-auto">
                  {usage.recentCalls.slice(0, 6).map((call, idx) => (
                    <div
                      key={`${call.timestampIso || idx}_${idx}`}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">
                          {call.actionLabel || 'Operación BexIA'}
                        </div>
                        <div className="text-slate-500 truncate">
                          {call.zeroCost
                            ? `${call.model} (0 €)`
                            : call.cacheHit
                              ? 'Caché 24 h (0 €)'
                              : `${call.model} · ${formatTokens(call.totalTokens)} tokens`}
                        </div>
                      </div>
                      <span
                        className={`font-mono tabular-nums font-semibold shrink-0 ${
                          call.zeroCost || call.cacheHit ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {formatEur(call.estimatedCostEur)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
