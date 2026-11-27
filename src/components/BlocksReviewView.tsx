import React, { useState } from 'react';
import {
  CalendarPlus,
  Check,
  Edit3,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Table,
  X,
} from 'lucide-react';
import { getTemplateSuggestionsForPost } from '../data/messageTemplates';
import {
  BLOCK_DEFINITIONS,
  FIELD_LIMITS,
  type BlockId,
  type BrandProfile,
  type MessageTemplateRecord,
  type PlanId,
  type PlatformType,
  type PostItem,
  type VariantCountOption,
} from '../types';

interface BlocksReviewViewProps {
  businessName: string;
  brand: BrandProfile;
  posts: PostItem[];
  templates: MessageTemplateRecord[];
  variantCount: VariantCountOption;
  onChangeVariantCount: (count: VariantCountOption) => void;
  onUpdatePost: (post: PostItem, updates: Partial<PostItem>, note?: string) => Promise<void>;
  onRegeneratePost: (
    post: PostItem,
    instruction?: string,
    templateContext?: string
  ) => Promise<void>;
  onRegenerateBlock: (blockId: BlockId, instruction?: string) => Promise<void>;
  onNavigateCalendar: () => void;
  onNavigatePlanes: () => void;
  regeneratingKey: string | null;
  currentPlan: PlanId;
  regenUsed: number;
  regenLimit: number | null;
}

const FORMAT_LABELS: Record<PostItem['format'], string> = {
  carrusel: 'Carrusel',
  post: 'Post',
  reel_guion: 'Guion Reel',
  historia: 'Historia',
};

const STATUS_LABELS: Record<PostItem['status'], string> = {
  borrador: 'Borrador',
  programado: 'Programado',
  publicado: 'Publicado',
  error: 'Error',
};

export function BlocksReviewView({
  businessName,
  brand,
  posts,
  templates,
  variantCount,
  onChangeVariantCount,
  onUpdatePost,
  onRegeneratePost,
  onRegenerateBlock,
  onNavigateCalendar,
  onNavigatePlanes,
  regeneratingKey,
  currentPlan,
  regenUsed,
  regenLimit,
}: BlocksReviewViewProps) {
  const [activeBlock, setActiveBlock] = useState<BlockId>('propuesta_valor');
  const [platformFilter, setPlatformFilter] = useState<'todas' | PlatformType>('todas');
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [openSuggestionsPostId, setOpenSuggestionsPostId] = useState<string | null>(null);
  const [blockInstruction, setBlockInstruction] = useState('');
  const [showBlockPrompt, setShowBlockPrompt] = useState(false);

  const isFreePlan = currentPlan === 'inicial';
  const regenExhausted = regenLimit !== null && regenUsed >= regenLimit;
  const remainingRegens = regenLimit !== null ? Math.max(0, regenLimit - regenUsed) : null;

  const currentBlockDef =
    BLOCK_DEFINITIONS.find((b) => b.id === activeBlock) || BLOCK_DEFINITIONS[0];

  const blockPosts = posts.filter((p) => {
    if (p.blockId !== activeBlock) return false;
    if (platformFilter !== 'todas' && p.platform !== platformFilter) return false;
    return true;
  });

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPost) return;
    await onUpdatePost(
      editingPost,
      {
        headline: editingPost.headline,
        bodyText: editingPost.bodyText,
        caption: editingPost.caption,
        hashtags: editingPost.hashtags,
        cta: editingPost.cta,
        imageSuggestion: editingPost.imageSuggestion,
        platform: editingPost.platform,
        format: editingPost.format,
      },
      `Editada publicación #${editingPost.index}.`
    );
    setEditingPost(null);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Revisión por bloques · {businessName} · {posts.length} publicaciones
            {remainingRegens !== null &&
              ` · ${remainingRegens}/${regenLimit} regeneraciones disponibles`}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Revisa cada bloque antes de pasar al calendario
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
            <span className="text-xs font-medium text-slate-600">Variantes en tabla:</span>
            <div className="flex items-center gap-1">
              {([1, 3, 5] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChangeVariantCount(cnt)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                    variantCount === cnt
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateCalendar}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            Ir al calendario editorial
          </button>
        </div>
      </div>

      {/* Selector de Bloques (4 bloques) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Bloques de contenido"
          className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl"
        >
          {BLOCK_DEFINITIONS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={activeBlock === b.id}
              onClick={() => setActiveBlock(b.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeBlock === b.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {b.shortLabel}
            </button>
          ))}
        </div>

        {/* Filtro de Red Social */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          {(['todas', 'instagram', 'facebook'] as const).map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === plat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {plat === 'todas' ? 'Todas' : plat === 'instagram' ? 'Instagram' : 'Facebook'}
            </button>
          ))}
        </div>
      </div>

      {/* Cabecera del bloque activo + Regenerar bloque completo */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{currentBlockDef.label}</h2>
          <p className="text-sm text-slate-600 mt-0.5">{currentBlockDef.description}</p>
        </div>
        {isFreePlan ? (
          <button
            type="button"
            onClick={onNavigatePlanes}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
            Regenerar bloque (Plan Negocio)
          </button>
        ) : (
          <button
            type="button"
            disabled={regeneratingKey === `block_${activeBlock}`}
            onClick={() => setShowBlockPrompt((v) => !v)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                regeneratingKey === `block_${activeBlock}` ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            {regeneratingKey === `block_${activeBlock}`
              ? 'Regenerando bloque...'
              : 'Regenerar bloque'}
          </button>
        )}
      </div>

      {regenExhausted && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
          <span>
            Has utilizado las {regenLimit} regeneraciones con IA incluidas en el plan Inicial. Puedes aplicar gratis cualquier variante de plantilla en tabla o activar un plan superior.
          </span>
          <button
            type="button"
            onClick={onNavigatePlanes}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver planes
          </button>
        </div>
      )}

      {showBlockPrompt && (
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={blockInstruction}
            onChange={(e) => setBlockInstruction(e.target.value)}
            placeholder="Indicación opcional (ej. tono más cercano o enfocado a clientes locales)..."
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
          <button
            type="button"
            disabled={regeneratingKey === `block_${activeBlock}`}
            onClick={async () => {
              await onRegenerateBlock(activeBlock, blockInstruction);
              setShowBlockPrompt(false);
              setBlockInstruction('');
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Confirmar regeneración de 5 piezas
          </button>
        </div>
      )}

      {/* Lista de publicaciones del bloque */}
      {blockPosts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          No hay publicaciones en este bloque para el filtro seleccionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {blockPosts.map((post) => {
            const isRegenerating = regeneratingKey === `post_${post.id}`;
            const showSuggestions = openSuggestionsPostId === post.id;
            const suggestions = showSuggestions
              ? getTemplateSuggestionsForPost(post, brand, templates, variantCount)
              : [];

            return (
              <article
                key={post.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="font-medium">
                      <span className="font-mono text-slate-900 tabular-nums">#{post.index}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="capitalize text-slate-800 font-semibold">
                        {post.platform}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{FORMAT_LABELS[post.format]}</span>
                    </div>
                    <span
                      className={`font-semibold ${
                        post.status === 'publicado'
                          ? 'text-emerald-700'
                          : post.status === 'programado'
                            ? 'text-blue-700'
                            : post.status === 'error'
                              ? 'text-red-700'
                              : 'text-slate-600'
                      }`}
                    >
                      {STATUS_LABELS[post.status]}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">
                    {post.headline}
                  </h3>

                  {post.bodyText && (
                    <div className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                      {post.bodyText}
                    </div>
                  )}

                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {post.caption}
                  </p>

                  {post.hashtags.length > 0 && (
                    <p className="text-xs text-blue-800 font-medium break-words">
                      {post.hashtags.join(' ')}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-2 text-xs sm:text-sm">
                    <p className="text-slate-800">
                      <span className="font-semibold text-slate-900">Llamada a la acción: </span>
                      {post.cta}
                    </p>
                    <p className="text-slate-600 flex items-start gap-2">
                      <ImageIcon className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                      <span>
                        <strong className="text-slate-800 font-semibold">Sugerencia visual: </strong>
                        {post.imageSuggestion}
                      </span>
                    </p>
                  </div>

                  {/* Tabla desplegable de variantes desde plantillas (0 €) */}
                  {showSuggestions && (
                    <div className="pt-3 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {suggestions.length} {suggestions.length === 1 ? 'variante' : 'variantes'} sugeridas ({suggestions[0]?.templateTitle})
                        </span>
                        <span className="text-emerald-700 font-mono tabular-nums font-semibold">
                          0,0000 €
                        </span>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <tr>
                                <th className="py-2 px-2.5 font-semibold">#</th>
                                <th className="py-2 px-2.5 font-semibold">Texto sugerido</th>
                                <th className="py-2 px-2.5 font-semibold text-right">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                              {suggestions.map((row) => (
                                <tr key={row.variantIndex}>
                                  <td className="py-2 px-2.5 font-mono tabular-nums text-slate-500 align-top">
                                    {row.variantIndex}
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-700 space-y-1 align-top">
                                    <div className="font-semibold text-slate-900">{row.headline}</div>
                                    <div className="leading-snug">{row.caption}</div>
                                    <div className="text-[11px] text-slate-500">CTA: {row.cta}</div>
                                  </td>
                                  <td className="py-2 px-2.5 text-right align-top whitespace-nowrap space-y-1">
                                    <button
                                      type="button"
                                      disabled={post.status === 'publicado'}
                                      onClick={() =>
                                        void onUpdatePost(
                                          post,
                                          {
                                            headline: row.headline,
                                            bodyText: row.bodyText,
                                            caption: row.caption,
                                            cta: row.cta,
                                          },
                                          `Aplicada variante #${row.variantIndex} (0 €) en publicación #${post.index}.`
                                        )
                                      }
                                      className="block w-full min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                                    >
                                      Usar (0 €)
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        isRegenerating ||
                                        post.status === 'publicado' ||
                                        regenExhausted
                                      }
                                      onClick={() =>
                                        void onRegeneratePost(
                                          post,
                                          'Mejora y adapta ligeramente esta base manteniendo brevedad.',
                                          `Titular base: ${row.headline}\nCuerpo: ${row.bodyText}\nCaption base: ${row.caption}\nCTA: ${row.cta}`
                                        )
                                      }
                                      className="block w-full min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                                    >
                                      Pulir con IA
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {post.scheduledDate} · {post.scheduledTime}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSuggestionsPostId(showSuggestions ? null : post.id)
                      }
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        showSuggestions
                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <Table className="w-3.5 h-3.5" aria-hidden="true" />
                      {showSuggestions ? 'Ocultar tabla' : `Ver ${variantCount} variantes (0 €)`}
                    </button>

                    <button
                      type="button"
                      disabled={post.status === 'publicado'}
                      onClick={() => setEditingPost({ ...post })}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Editar
                    </button>

                    <button
                      type="button"
                      disabled={isRegenerating || post.status === 'publicado' || regenExhausted}
                      onClick={() => onRegeneratePost(post)}
                      title={
                        regenExhausted
                          ? 'Límite de regeneraciones del plan Inicial alcanzado'
                          : undefined
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      {isRegenerating ? 'Regenerando...' : 'Regenerar'}
                    </button>

                    {post.status === 'borrador' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePost(
                            post,
                            { status: 'programado' },
                            `Publicación #${post.index} programada para ${post.scheduledDate}.`
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Programar
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de edición individual */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-post-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="edit-post-title" className="text-lg font-bold text-slate-900">
                Editar publicación #{editingPost.index}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                aria-label="Cerrar editor"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Red</label>
                <select
                  value={editingPost.platform}
                  onChange={(e) =>
                    setEditingPost({
                      ...editingPost,
                      platform: e.target.value as PlatformType,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Formato</label>
                <select
                  value={editingPost.format}
                  onChange={(e) =>
                    setEditingPost({
                      ...editingPost,
                      format: e.target.value as PostItem['format'],
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="carrusel">Carrusel</option>
                  <option value="post">Post</option>
                  <option value="reel_guion">Guion Reel</option>
                  <option value="historia">Historia</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Titular</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.headline}
                value={editingPost.headline}
                onChange={(e) => setEditingPost({ ...editingPost, headline: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Texto visual / estructura
              </label>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.bodyText}
                value={editingPost.bodyText}
                onChange={(e) => setEditingPost({ ...editingPost, bodyText: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Caption</label>
              <textarea
                rows={4}
                required
                maxLength={FIELD_LIMITS.caption}
                value={editingPost.caption}
                onChange={(e) => setEditingPost({ ...editingPost, caption: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Llamada a la acción (CTA)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.cta}
                value={editingPost.cta}
                onChange={(e) => setEditingPost({ ...editingPost, cta: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hashtags (separados por espacio)
              </label>
              <input
                type="text"
                value={editingPost.hashtags.join(' ')}
                onChange={(e) =>
                  setEditingPost({
                    ...editingPost,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 12),
                  })
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sugerencia de imagen
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.imageSuggestion}
                value={editingPost.imageSuggestion}
                onChange={(e) =>
                  setEditingPost({ ...editingPost, imageSuggestion: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
