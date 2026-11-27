import React, { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Globe } from 'lucide-react';
import { DEMO_PRESETS, type DemoPreset } from '../data/demoPresets';

interface LandingViewProps {
  onValidateAndAnalyzeUrl: (url: string) => Promise<void>;
  onContinueManually: (url: string) => void;
  onSelectDemoPreset: (preset: DemoPreset) => void;
  onNavigatePlanes: () => void;
  analyzing: boolean;
  urlError: string;
  analysisError: string;
  urlWarning: string;
  onClearMessages: () => void;
}

export function LandingView({
  onValidateAndAnalyzeUrl,
  onContinueManually,
  onSelectDemoPreset,
  onNavigatePlanes,
  analyzing,
  urlError,
  analysisError,
  urlWarning,
  onClearMessages,
}: LandingViewProps) {
  const [urlInput, setUrlInput] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onValidateAndAnalyzeUrl(urlInput);
  }

  return (
    <div className="pb-24 md:pb-12">
      {/* Hero Principal */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-14 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="text-xs sm:text-sm font-medium text-slate-600">
              <span>Instagram y Facebook</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Revisión previa por bloques</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Sin inventar datos</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08] text-balance">
              Convierte la web de tu negocio en 20 publicaciones listas para revisar y programar.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              BexIA lee los metadatos y textos públicos de tu web en local (0 €), extrae tu propuesta y servicios reales, te sugiere copias en tabla desde plantillas y solo consume IA cuando tú lo decides.
            </p>

            {/* Formulario único de entrada de URL (única acción principal en el Hero) */}
            <form onSubmit={handleSubmit} className="space-y-3 max-w-2xl">
              <label htmlFor="business-url-input" className="block text-sm font-semibold text-slate-800">
                Introduce la web de tu negocio
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Globe
                    className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="business-url-input"
                    type="text"
                    inputMode="url"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError || analysisError || urlWarning) onClearMessages();
                    }}
                    placeholder="https://tunegocio.es"
                    className="w-full min-h-[48px] pl-11 pr-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-base focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <button
                  type="submit"
                  disabled={analyzing}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {analyzing ? 'Validando y leyendo web...' : 'Analizar mi web (0 €)'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {urlError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">No pudimos validar esa dirección</p>
                    <p className="mt-0.5">{urlError}</p>
                  </div>
                </div>
              )}

              {analysisError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">La URL es válida, pero falló la lectura automática con IA</p>
                      <p className="mt-0.5">{analysisError}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pl-7">
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => void onValidateAndAnalyzeUrl(urlInput)}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-red-800 text-white text-xs font-semibold hover:bg-red-900 cursor-pointer disabled:opacity-60"
                    >
                      Reintentar análisis
                    </button>
                    <button
                      type="button"
                      onClick={() => onContinueManually(urlInput)}
                      className="min-h-[40px] px-4 py-2 rounded-lg border border-red-300 bg-white text-red-900 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                    >
                      Completar resumen manualmente
                    </button>
                  </div>
                </div>
              )}

              {urlWarning && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{urlWarning}</span>
                </div>
              )}
            </form>

            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                4 bloques estratégicos (20 piezas)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                Confirmación previa si faltan datos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                Regenera una pieza o un bloque entero
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_bexia_studio_1795453443190.jpg"
                alt="Mesa de trabajo editorial con ordenador y móvil preparando publicaciones para redes sociales"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Negocios de ejemplo navegables al instante */}
      <section className="border-t border-slate-200 bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Explora el flujo completo con un negocio de ejemplo
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1">
                Abre al instante 20 publicaciones ya estructuradas, prueba el calendario editorial y simula estados sin esperar.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {DEMO_PRESETS.map((preset) => (
              <article
                key={preset.id}
                className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                    <img
                      src={preset.imageUrl}
                      alt={`${preset.title} en ${preset.city}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      {preset.brand.sector} · {preset.city}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">{preset.title}</h3>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {preset.brand.valueProposition}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => onSelectDemoPreset(preset)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cargar demo de {preset.city}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Flujo en 4 pasos */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Cómo pasa tu web a 20 publicaciones revisables
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Control total antes de programar: revisas los datos detectados, ajustas el tono y decides qué pasa al calendario.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <p className="text-sm font-mono font-medium text-blue-700 tabular-nums">01.</p>
            <h3 className="text-lg font-bold text-slate-900">Validación de URL</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Comprobamos que tu dominio responde bien y leemos titulares, servicios y textos reales de tu web.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <p className="text-sm font-mono font-medium text-blue-700 tabular-nums">02.</p>
            <h3 className="text-lg font-bold text-slate-900">Resumen editable</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Si falta ubicación, horarios o público, BexIA te pide confirmación en lugar de inventar datos.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <p className="text-sm font-mono font-medium text-blue-700 tabular-nums">03.</p>
            <h3 className="text-lg font-bold text-slate-900">4 bloques de contenido</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Propuesta de valor, servicios, educación y conversión: texto, caption, hashtags, CTA y guía visual.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <p className="text-sm font-mono font-medium text-blue-700 tabular-nums">04.</p>
            <h3 className="text-lg font-bold text-slate-900">Calendario y registro Meta</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Organiza tus fechas, simula la publicación con estados reales y prepara los eventos para Meta Graph API.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Planes pensados para pymes y despachos AsExIA
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Empieza gratis con 1 negocio y pasa a Negocio (29 €/mes) o Agencia (79 €/mes) cuando gestiones más marcas.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigatePlanes}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver planes y tarifas
          </button>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>BexIA · Contenido estructurado para Instagram y Facebook · Consola AsExIA</p>
          <p>Prototipo funcional con simulación segura de publicación Meta Graph API.</p>
        </div>
      </footer>
    </div>
  );
}
