import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { PostItem, PostStatus } from '../types';

interface PostsDashboardViewProps {
  businessName: string;
  posts: PostItem[];
  onSchedulePost: (post: PostItem) => Promise<void>;
  onSimulatePublish: (post: PostItem) => Promise<void>;
  onSimulateError: (post: PostItem) => Promise<void>;
  onRetryErrorPost: (post: PostItem) => Promise<void>;
  onScheduleAllDrafts: () => Promise<void>;
}

const STATUS_META: Record<
  PostStatus,
  { label: string; colorClass: string; icon: typeof Clock }
> = {
  borrador: {
    label: 'Borrador',
    colorClass: 'text-slate-700',
    icon: Clock,
  },
  programado: {
    label: 'Programado',
    colorClass: 'text-blue-700',
    icon: Clock,
  },
  publicado: {
    label: 'Publicado',
    colorClass: 'text-emerald-700',
    icon: CheckCircle2,
  },
  error: {
    label: 'Error',
    colorClass: 'text-red-700',
    icon: AlertTriangle,
  },
};

export function PostsDashboardView({
  businessName,
  posts,
  onSchedulePost,
  onSimulatePublish,
  onSimulateError,
  onRetryErrorPost,
  onScheduleAllDrafts,
}: PostsDashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<'todas' | PostStatus>('todas');
  const [platformFilter, setPlatformFilter] = useState<'todas' | 'instagram' | 'facebook'>('todas');
  const [inspectPost, setInspectPost] = useState<PostItem | null>(null);

  const counts = {
    todas: posts.length,
    borrador: posts.filter((p) => p.status === 'borrador').length,
    programado: posts.filter((p) => p.status === 'programado').length,
    publicado: posts.filter((p) => p.status === 'publicado').length,
    error: posts.filter((p) => p.status === 'error').length,
  };

  const filtered = posts.filter((p) => {
    if (statusFilter !== 'todas' && p.status !== statusFilter) return false;
    if (platformFilter !== 'todas' && p.platform !== platformFilter) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Panel de publicaciones · {businessName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Control de estados y simulación Meta
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Instagram y Facebook aún no están conectados directamente: cada acción registra el evento exacto para la futura Meta Graph API.
          </p>
        </div>

        {counts.borrador > 0 && (
          <button
            type="button"
            onClick={onScheduleAllDrafts}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Programar {counts.borrador} borradores
          </button>
        )}
      </div>

      {/* Resumen numérico en 4 métricas limpias */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Borradores</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{counts.borrador}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Programadas</p>
          <p className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">{counts.programado}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Publicadas (simulado)</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{counts.publicado}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Con error</p>
          <p className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{counts.error}</p>
        </div>
      </div>

      {/* Filtros de estado y red */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(['todas', 'borrador', 'programado', 'publicado', 'error'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'todas' ? 'Todas' : STATUS_META[st].label}{' '}
              <span className="tabular-nums opacity-75">({counts[st]})</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start">
          {(['todas', 'instagram', 'facebook'] as const).map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === plat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {plat === 'todas' ? 'Ambas redes' : plat}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de publicaciones */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          No hay publicaciones que coincidan con el filtro actual.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200">
          {filtered.map((post) => {
            const meta = STATUS_META[post.status];
            const Icon = meta.icon;
            return (
              <div
                key={post.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      #{post.index}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-semibold text-slate-700">{post.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {post.scheduledDate} {post.scheduledTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${meta.colorClass}`}>
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {meta.label}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900 truncate">{post.headline}</h2>
                  <p className="text-sm text-slate-600 line-clamp-1">{post.caption}</p>

                  {post.status === 'error' && post.errorReason && (
                    <p className="text-xs text-red-700 font-medium pt-0.5">{post.errorReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspectPost(post)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Payload Meta
                  </button>

                  {post.status === 'borrador' && (
                    <button
                      type="button"
                      onClick={() => onSchedulePost(post)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      Programar
                    </button>
                  )}

                  {(post.status === 'borrador' || post.status === 'programado') && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSimulatePublish(post)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        Simular publicación
                      </button>
                      <button
                        type="button"
                        onClick={() => onSimulateError(post)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                      >
                        Simular error
                      </button>
                    </>
                  )}

                  {post.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => onRetryErrorPost(post)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Reintentar publicación
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de vista previa de evento Meta Graph API */}
      {inspectPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-slate-900">
                Preparación Meta Graph API · #{inspectPost.index}
              </h2>
              <button
                type="button"
                onClick={() => setInspectPost(null)}
                aria-label="Cerrar vista previa"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Estructura preparada para publicar en{' '}
              <strong className="capitalize">{inspectPost.platform}</strong> cuando conectes tu cuenta de Meta Business.
            </p>
            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {JSON.stringify(
                {
                  endpoint: inspectPost.metaReadyPayload.endpoint,
                  channel: inspectPost.platform,
                  scheduledFor: `${inspectPost.scheduledDate}T${inspectPost.scheduledTime}:00+01:00`,
                  caption: `${inspectPost.caption}\n\n${inspectPost.hashtags.join(' ')}`,
                  callToAction: inspectPost.cta,
                  mediaBrief: inspectPost.imageSuggestion,
                  publishMode: 'simulated_event_only',
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
