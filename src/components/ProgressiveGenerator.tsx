import { AlertCircle, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { BLOCK_DEFINITIONS, type PostItem } from '../types';

interface ProgressiveGeneratorProps {
  brandName: string;
  currentBlockIndex: number;
  statusMessage: string;
  generatedPosts: PostItem[];
  error: string;
  onRetry: () => void;
  onBackToBrand: () => void;
}

export function ProgressiveGenerator({
  brandName,
  currentBlockIndex,
  statusMessage,
  generatedPosts,
  error,
  onRetry,
  onBackToBrand,
}: ProgressiveGeneratorProps) {
  const progressPercent = Math.min(100, Math.round((generatedPosts.length / 20) * 100));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-28 md:pb-12 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Generación progresiva · {brandName}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              Creando tus 20 publicaciones por bloques
            </h1>
          </div>
          <div className="text-right tabular-nums">
            <span className="text-2xl font-bold text-blue-700">{generatedPosts.length}</span>
            <span className="text-sm text-slate-500"> / 20 piezas</span>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="space-y-2">
          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            {!error && <Loader2 className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />}
            <span>{statusMessage || 'Preparando bloques editoriales...'}</span>
          </div>
        </div>

        {/* Lista de los 4 bloques */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {BLOCK_DEFINITIONS.map((block, idx) => {
            const blockNum = idx + 1;
            const blockPosts = generatedPosts.filter((p) => p.blockId === block.id);
            const isCompleted = blockPosts.length >= 5;
            const isActive = !isCompleted && currentBlockIndex === blockNum && !error;

            return (
              <div
                key={block.id}
                className={`border rounded-xl p-4 space-y-2 ${
                  isCompleted
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : isActive
                      ? 'border-blue-300 bg-blue-50/40'
                      : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">{block.label}</h2>
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  ) : isActive ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-700 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="text-xs text-slate-500 tabular-nums">Pendiente</span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{block.description}</p>
                {blockPosts.length > 0 && (
                  <ul className="pt-1 space-y-1 text-xs text-slate-700">
                    {blockPosts.map((p) => (
                      <li key={p.index} className="truncate">
                        <span className="font-mono text-slate-500 tabular-nums">#{p.index}</span>{' '}
                        {p.headline}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
              <div>
                <p className="font-semibold text-sm">Se detuvo la generación</p>
                <p className="text-sm mt-0.5">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-blue-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reintentar generación
              </button>
              <button
                type="button"
                onClick={onBackToBrand}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Volver al resumen de marca
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
