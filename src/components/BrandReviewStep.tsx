import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Plus, Sparkles, Table, Trash2 } from 'lucide-react';
import { getTemplateSuggestionsForPost } from '../data/messageTemplates';
import {
  FIELD_LIMITS,
  type AiGenerationMode,
  type BrandProfile,
  type DailyBudgetStatus,
  type MessageTemplateRecord,
  type PlatformType,
  type PostFormat,
  type VariantCountOption,
} from '../types';

interface BrandReviewStepProps {
  brand: BrandProfile;
  onChange: (updated: BrandProfile) => void;
  aiMode: AiGenerationMode;
  onChangeAiMode: (mode: AiGenerationMode) => void;
  variantCount: VariantCountOption;
  onChangeVariantCount: (n: VariantCountOption) => void;
  templates: MessageTemplateRecord[];
  extractionSource: 'local-html' | 'ai' | 'manual' | 'demo';
  refiningWithAi: boolean;
  onRefineWithAi: () => Promise<void>;
  dailyBudget: DailyBudgetStatus | null;
  onGeneratePosts: () => void;
  onBack: () => void;
  isDemoMode: boolean;
}

const FORMAT_LABELS: Record<PostFormat, string> = {
  carrusel: 'Carrusel',
  post: 'Post',
  reel_guion: 'Guion Reel',
  historia: 'Historia',
};

export function BrandReviewStep({
  brand,
  onChange,
  aiMode,
  onChangeAiMode,
  variantCount,
  onChangeVariantCount,
  templates,
  extractionSource,
  refiningWithAi,
  onRefineWithAi,
  dailyBudget,
  onGeneratePosts,
  onBack,
  isDemoMode,
}: BrandReviewStepProps) {
  const [newService, setNewService] = useState('');
  const [validationError, setValidationError] = useState('');
  const [previewPlatform, setPreviewPlatform] = useState<PlatformType>('instagram');
  const [previewFormat, setPreviewFormat] = useState<PostFormat>('carrusel');

  const hasMissingQuestions =
    Boolean(brand.insufficientInfo) || brand.missingInfoQuestions.length > 0;

  const sampleBlockId =
    previewFormat === 'post' && previewPlatform === 'facebook'
      ? 'servicios'
      : 'propuesta_valor';

  const previewRows = useMemo(
    () =>
      getTemplateSuggestionsForPost(
        {
          platform: previewPlatform,
          format: previewFormat,
          blockId: sampleBlockId,
          index: 1,
        },
        brand,
        templates,
        variantCount
      ),
    [previewPlatform, previewFormat, sampleBlockId, brand, templates, variantCount]
  );

  function addService() {
    const trimmed = newService.trim().slice(0, FIELD_LIMITS.serviceItem);
    if (!trimmed) return;
    if (brand.services.length >= FIELD_LIMITS.servicesMax) return;
    onChange({ ...brand, services: [...brand.services, trimmed] });
    setNewService('');
  }

  function removeService(idx: number) {
    onChange({
      ...brand,
      services: brand.services.filter((_, i) => i !== idx),
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!brand.name.trim()) {
      setValidationError('Indica el nombre del negocio para continuar.');
      return;
    }
    if (!brand.valueProposition.trim()) {
      setValidationError('Describe brevemente la propuesta de valor antes de generar.');
      return;
    }
    if (hasMissingQuestions && !brand.confirmedDetails.trim()) {
      setValidationError(
        'Falta confirmar los datos señalados arriba. Responde brevemente en el cuadro de confirmación para evitar que la IA invente información.'
      );
      return;
    }
    setValidationError('');
    onGeneratePosts();
  }

  const budgetExhausted = Boolean(dailyBudget?.exhausted);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al inicio
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-slate-500 truncate max-w-[260px]">
            {isDemoMode
              ? 'Modo ejemplo'
              : extractionSource === 'local-html'
                ? 'Lectura local HTML/JSON-LD (0 €)'
                : extractionSource === 'ai'
                  ? 'Refinado con IA'
                  : 'Edición manual'}{' '}
            · {brand.websiteUrl}
          </span>

          {!isDemoMode && brand.websiteUrl && (
            <button
              type="button"
              disabled={refiningWithAi || budgetExhausted}
              onClick={() => void onRefineWithAi()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              {refiningWithAi
                ? 'Refinando con IA...'
                : extractionSource === 'local-html'
                  ? 'Refinar resumen con IA (opcional)'
                  : 'Reanalizar con IA'}
            </button>
          )}
        </div>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Revisa y ajusta el resumen de tu marca
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Lectura inicial sin consumo de APIs. Revisa los campos detectados, elige cuántas sugerencias quieres en tabla y decide si redactar gratis o con IA.
        </p>
      </div>

      {hasMissingQuestions && (
        <section
          aria-label="Confirmación de información insuficiente"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-amber-950">
                Información pendiente de confirmar
              </h2>
              <p className="text-sm text-amber-900">
                Para no inventar datos, confirma estos puntos antes de generar las 20 publicaciones:
              </p>
            </div>
          </div>

          {brand.missingInfoQuestions.length > 0 && (
            <ul className="list-disc pl-8 space-y-1 text-sm text-amber-950">
              {brand.missingInfoQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          )}

          <div className="pt-1">
            <label
              htmlFor="confirmed-details"
              className="block text-sm font-semibold text-amber-950 mb-1"
            >
              Tus respuestas y datos confirmados
            </label>
            <textarea
              id="confirmed-details"
              rows={3}
              maxLength={FIELD_LIMITS.confirmedDetails}
              value={brand.confirmedDetails}
              onChange={(e) => onChange({ ...brand, confirmedDetails: e.target.value })}
              placeholder="Ej. Atendemos en Valencia con cita previa de lunes a viernes. Contacto directo por web o teléfono."
              className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
        </section>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="brand-name" className="block text-sm font-semibold text-slate-800 mb-1">
              Nombre comercial
            </label>
            <input
              id="brand-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.businessName}
              value={brand.name}
              onChange={(e) => onChange({ ...brand, name: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div>
            <label htmlFor="brand-sector" className="block text-sm font-semibold text-slate-800 mb-1">
              Sector
            </label>
            <input
              id="brand-sector"
              type="text"
              maxLength={FIELD_LIMITS.sector}
              value={brand.sector}
              onChange={(e) => onChange({ ...brand, sector: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
        </div>

        <div>
          <label htmlFor="brand-prop" className="block text-sm font-semibold text-slate-800 mb-1">
            Propuesta de valor
          </label>
          <textarea
            id="brand-prop"
            rows={3}
            required
            maxLength={FIELD_LIMITS.valueProposition}
            value={brand.valueProposition}
            onChange={(e) => onChange({ ...brand, valueProposition: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            Servicios y líneas principales ({brand.services.length}/{FIELD_LIMITS.servicesMax})
          </label>
          <div className="space-y-2">
            {brand.services.map((srv, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.serviceItem}
                  value={srv}
                  onChange={(e) => {
                    const copy = [...brand.services];
                    copy[idx] = e.target.value;
                    onChange({ ...brand, services: copy });
                  }}
                  aria-label={`Servicio ${idx + 1}`}
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                <button
                  type="button"
                  onClick={() => removeService(idx)}
                  aria-label={`Eliminar servicio ${srv}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 mt-3">
            <input
              type="text"
              value={newService}
              maxLength={FIELD_LIMITS.serviceItem}
              onChange={(e) => setNewService(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addService();
                }
              }}
              placeholder="Añadir otro servicio..."
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            <button
              type="button"
              onClick={addService}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Añadir
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="brand-tone" className="block text-sm font-semibold text-slate-800 mb-1">
              Tono de comunicación
            </label>
            <input
              id="brand-tone"
              type="text"
              maxLength={FIELD_LIMITS.tone}
              value={brand.tone}
              onChange={(e) => onChange({ ...brand, tone: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div>
            <label htmlFor="brand-audience" className="block text-sm font-semibold text-slate-800 mb-1">
              Público objetivo
            </label>
            <input
              id="brand-audience"
              type="text"
              maxLength={FIELD_LIMITS.targetAudience}
              value={brand.targetAudience}
              onChange={(e) => onChange({ ...brand, targetAudience: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
        </div>

        {/* Vista previa en tabla de plantillas contextuales y cantidad configurable */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Table className="w-4 h-4 text-blue-700" aria-hidden="true" />
                Plantillas pregeneradas por red y formato (0 €)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Elige cuántas respuestas sugeridas mostrar en tabla para elegir o pasar como base a la IA.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Red de muestra"
                value={previewPlatform}
                onChange={(e) => setPreviewPlatform(e.target.value as PlatformType)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
              >
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
              </select>

              <select
                aria-label="Formato de muestra"
                value={previewFormat}
                onChange={(e) => setPreviewFormat(e.target.value as PostFormat)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
              >
                {(Object.keys(FORMAT_LABELS) as PostFormat[]).map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {FORMAT_LABELS[fmt]}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                {([1, 3, 5] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onChangeVariantCount(cnt)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                      variantCount === cnt
                        ? 'bg-white text-blue-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 font-semibold w-12">Opción</th>
                    <th className="py-2 px-3 font-semibold">Titular sugerido</th>
                    <th className="py-2 px-3 font-semibold">Texto contextual adaptado</th>
                    <th className="py-2 px-3 font-semibold">CTA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {previewRows.map((row) => (
                    <tr key={row.variantIndex}>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-blue-800">
                        #{row.variantIndex}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 min-w-[160px]">
                        {row.headline}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 leading-relaxed min-w-[240px]">
                        {row.caption}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 min-w-[150px]">{row.cta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            {validationError}
          </div>
        )}

        {/* Selección de modo económico / plantillas 0 € */}
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Cómo generar las 20 publicaciones
            </span>
            <span className="text-[11px] text-slate-500">
              Por defecto: Plantillas contextuales (0 €) · Sin gasto automático de IA
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'plantilla',
                  title: 'Plantillas contextuales (Recomendado)',
                  meta: '0 llamadas · 0,0000 €',
                  desc: 'Rellena tu catálogo por red y formato al instante con tus datos.',
                },
                {
                  id: 'economico',
                  title: 'IA ultra-económica / Gratuita',
                  meta: '1 llamada · Gratis / ~0,0008 €',
                  desc: 'Usa las plantillas como esqueleto y redacta con la cascada de modelos.',
                },
                {
                  id: 'estandar',
                  title: 'IA estándar',
                  meta: '2 llamadas · ~0,0015 €',
                  desc: 'Copy más largo en 2 tandas de 10 piezas (solo bajo orden expresa).',
                },
              ] as const
            ).map((opt) => {
              const selected = aiMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAiMode(opt.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-700 bg-blue-50/70'
                      : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                  <div className="text-[11px] font-mono tabular-nums text-blue-800 mt-0.5">
                    {opt.meta}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Generaremos 4 bloques de 5 publicaciones (20 en total).</span>
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 text-white text-sm sm:text-base font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {aiMode === 'plantilla'
              ? 'Generar 20 publicaciones (0 €)'
              : 'Generar 20 publicaciones con IA'}
          </button>
        </div>
      </form>
    </div>
  );
}
