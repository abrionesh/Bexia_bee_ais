import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Heart,
  Layers,
  MessageCircle,
  Plus,
  Send,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import type { DemoPreset } from '../data/demoPresets';
import {
  BLOCK_DEFINITIONS,
  type BrandProfile,
  type BusinessRecord,
  type LocalSavedCampaign,
  type PostItem,
  type UserProfile,
} from '../types';

interface CampaignsViewProps {
  businesses: BusinessRecord[];
  activeBusinessId: string;
  activePosts: PostItem[];
  localCampaigns: LocalSavedCampaign[];
  demoPresets: DemoPreset[];
  user: UserProfile | null;
  onLoadCampaignPosts: (businessId: string) => Promise<PostItem[]>;
  onReuseCampaign: (
    brand: BrandProfile,
    posts: PostItem[],
    startDate: string,
    target: 'nuevo' | 'marca'
  ) => Promise<void>;
  onOpenCampaignWorkspace: (
    brand: BrandProfile,
    posts: PostItem[],
    businessId: string,
    isDemo: boolean
  ) => void;
  onNewUrl: () => void;
}

interface UnifiedCampaign {
  id: string;
  sourceLabel: string;
  isDemo: boolean;
  isCloud: boolean;
  brand: BrandProfile;
  posts: PostItem[] | null;
  imageUrl?: string;
  updatedLabel: string;
}

function defaultNextMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function buildHandle(name: string): string {
  const clean = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return `@${clean || 'tunegocio'}`;
}

function getSlidesFromPost(post: PostItem): string[] {
  const lines = post.bodyText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (post.format === 'carrusel' && lines.length >= 2) {
    return [post.headline, ...lines];
  }
  return [post.headline, ...(lines.length > 0 ? [lines.join(' · ')] : [])];
}

function formatShortStatus(status: PostItem['status']): string {
  if (status === 'publicado') return 'Publicado';
  if (status === 'programado') return 'Programado';
  if (status === 'error') return 'Error';
  return 'Borrador';
}

export function CampaignsView({
  businesses,
  activeBusinessId,
  activePosts,
  localCampaigns,
  demoPresets,
  user,
  onLoadCampaignPosts,
  onReuseCampaign,
  onOpenCampaignWorkspace,
  onNewUrl,
}: CampaignsViewProps) {
  const [filterSource, setFilterSource] = useState<'todas' | 'propias' | 'ejemplos'>('todas');
  const [selectedId, setSelectedId] = useState<string>('');
  const [loadedPostsMap, setLoadedPostsMap] = useState<Record<string, PostItem[]>>({});
  const [loadingPostsId, setLoadingPostsId] = useState<string | null>(null);

  // Simulador social
  const [simPlatform, setSimPlatform] = useState<'instagram' | 'facebook'>('instagram');
  const [igViewMode, setIgViewMode] = useState<'grid' | 'post'>('grid');
  const [selectedPostIndex, setSelectedPostIndex] = useState(0);
  const [carouselSlideIdx, setCarouselSlideIdx] = useState(0);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [savedPostIds, setSavedPostIds] = useState<Record<string, boolean>>({});

  // Reutilización 0 €
  const [reuseOpen, setReuseOpen] = useState(false);
  const [reuseTitle, setReuseTitle] = useState('');
  const [reuseStartDate, setReuseStartDate] = useState(defaultNextMonday);
  const [reusing, setReusing] = useState(false);

  const campaigns: UnifiedCampaign[] = useMemo(() => {
    const items: UnifiedCampaign[] = [];
    const seenIds = new Set<string>();

    // 1. Negocios guardados en Cloud Firestore del usuario
    if (user) {
      for (const b of businesses) {
        if (b.isDemo) continue;
        seenIds.add(b.id);
        items.push({
          id: b.id,
          sourceLabel: 'Firebase Firestore',
          isDemo: false,
          isCloud: true,
          brand: {
            name: b.name,
            websiteUrl: b.websiteUrl,
            sector: b.sector,
            valueProposition: b.valueProposition,
            services: b.services,
            tone: b.tone,
            targetAudience: b.targetAudience,
            insufficientInfo: b.missingInfoQuestions.length > 0,
            missingInfoQuestions: b.missingInfoQuestions,
            confirmedDetails: b.confirmedDetails,
          },
          posts: b.id === activeBusinessId && activePosts.length > 0 ? activePosts : null,
          updatedLabel: b.updatedAt ? b.updatedAt.slice(0, 10) : 'Guardada',
        });
      }
    }

    // 2. Campañas guardadas en sesión local (generadas o reutilizadas)
    for (const lc of localCampaigns) {
      if (seenIds.has(lc.id)) continue;
      seenIds.add(lc.id);
      const label =
        lc.sourceMode === 'reutilizada'
          ? 'Reutilizada (0 €)'
          : lc.sourceMode === 'plantilla'
          ? 'Plantilla local (0 €)'
          : 'Generada en sesión';
      items.push({
        id: lc.id,
        sourceLabel: label,
        isDemo: false,
        isCloud: false,
        brand: lc.brand,
        posts: lc.posts,
        updatedLabel: lc.createdAtIso.slice(0, 10),
      });
    }

    // 3. Ejemplos navegables curados
    for (const demo of demoPresets) {
      if (seenIds.has(demo.id)) continue;
      items.push({
        id: demo.id,
        sourceLabel: `Ejemplo · ${demo.city}`,
        isDemo: true,
        isCloud: false,
        brand: demo.brand,
        posts: demo.posts,
        imageUrl: demo.imageUrl,
        updatedLabel: '20 piezas listas',
      });
    }

    return items;
  }, [user, businesses, activeBusinessId, activePosts, localCampaigns, demoPresets]);

  const filteredCampaigns = useMemo(() => {
    if (filterSource === 'propias') return campaigns.filter((c) => !c.isDemo);
    if (filterSource === 'ejemplos') return campaigns.filter((c) => c.isDemo);
    return campaigns;
  }, [campaigns, filterSource]);

  const selectedCampaign = useMemo(() => {
    const direct =
      filteredCampaigns.find((c) => c.id === selectedId) ||
      campaigns.find((c) => c.id === selectedId);
    if (direct) return direct;
    const activeMatch = campaigns.find((c) => c.id === activeBusinessId);
    return activeMatch || filteredCampaigns[0] || campaigns[0];
  }, [filteredCampaigns, campaigns, selectedId, activeBusinessId]);

  useEffect(() => {
    if (!selectedCampaign) return;
    if (selectedCampaign.posts && selectedCampaign.posts.length > 0) return;
    if (loadedPostsMap[selectedCampaign.id]) return;

    let cancelled = false;
    setLoadingPostsId(selectedCampaign.id);
    onLoadCampaignPosts(selectedCampaign.id)
      .then((posts) => {
        if (!cancelled) {
          setLoadedPostsMap((prev) => ({ ...prev, [selectedCampaign.id]: posts }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPostsId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCampaign, loadedPostsMap, onLoadCampaignPosts]);

  const selectedPosts: PostItem[] = useMemo(() => {
    if (!selectedCampaign) return [];
    if (selectedCampaign.posts && selectedCampaign.posts.length > 0) {
      return selectedCampaign.posts;
    }
    return loadedPostsMap[selectedCampaign.id] || [];
  }, [selectedCampaign, loadedPostsMap]);

  const platformFilteredPosts = useMemo(() => {
    const byPlatform = selectedPosts.filter((p) => p.platform === simPlatform);
    return byPlatform.length > 0 ? byPlatform : selectedPosts;
  }, [selectedPosts, simPlatform]);

  const activeSimPost =
    platformFilteredPosts[Math.min(selectedPostIndex, Math.max(0, platformFilteredPosts.length - 1))] ||
    selectedPosts[0];

  const slides = useMemo(
    () => (activeSimPost ? getSlidesFromPost(activeSimPost) : []),
    [activeSimPost]
  );

  function selectCampaign(camp: UnifiedCampaign) {
    setSelectedId(camp.id);
    setSelectedPostIndex(0);
    setCarouselSlideIdx(0);
    setReuseOpen(false);
    setReuseTitle(`${camp.brand.name} (Nueva campaña)`);
  }

  async function handleConfirmReuse(target: 'nuevo' | 'marca') {
    if (!selectedCampaign || selectedPosts.length === 0) return;
    setReusing(true);
    try {
      const updatedBrand: BrandProfile = {
        ...selectedCampaign.brand,
        name: (reuseTitle.trim() || selectedCampaign.brand.name).slice(0, 160),
      };
      await onReuseCampaign(updatedBrand, selectedPosts, reuseStartDate, target);
      setReuseOpen(false);
    } finally {
      setReusing(false);
    }
  }

  const ownCount = campaigns.filter((c) => !c.isDemo).length;
  const igCount = selectedPosts.filter((p) => p.platform === 'instagram').length;
  const fbCount = selectedPosts.filter((p) => p.platform === 'facebook').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      {/* Cabecera de vista */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Campañas creadas y simulador de redes
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Visualiza cómo quedarían las 20 publicaciones en Instagram y Facebook antes de publicarlas o reutiliza una campaña con 0 € de gasto en IA.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewUrl}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Analizar nueva web
        </button>
      </div>

      {/* Layout principal: Lista de campañas (izq) + Simulador visual y reutilización (der) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: Catálogo de campañas creadas y ejemplos */}
        <section aria-label="Listado de campañas" className="lg:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'todas', label: `Todas (${campaigns.length})` },
                  { id: 'propias', label: `Tus campañas (${ownCount})` },
                  { id: 'ejemplos', label: `Ejemplos (${demoPresets.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterSource(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    filterSource === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCampaigns.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Aún no has creado campañas propias en esta cuenta
              </p>
              <p className="text-xs text-slate-600">
                Analiza tu web desde Inicio o reutiliza uno de nuestros ejemplos como punto de partida sin gastar IA.
              </p>
              <button
                type="button"
                onClick={() => setFilterSource('todas')}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Ver campañas de ejemplo
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCampaigns.map((camp) => {
                const isSelected = selectedCampaign?.id === camp.id;
                const postCount =
                  camp.posts?.length ?? loadedPostsMap[camp.id]?.length ?? 20;
                return (
                  <div
                    key={camp.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isSelected
                        ? 'bg-white border-blue-700 ring-1 ring-blue-700/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectCampaign(camp)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                            {camp.brand.name}
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {camp.brand.sector || 'Servicios'} · {camp.sourceLabel} ·{' '}
                            <span className="font-mono tabular-nums">{postCount} piezas</span>
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                          {camp.updatedLabel}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                        {camp.brand.valueProposition}
                      </p>
                    </button>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          selectCampaign(camp);
                          const postsToUse =
                            camp.posts || loadedPostsMap[camp.id] || [];
                          if (postsToUse.length > 0) {
                            onOpenCampaignWorkspace(
                              camp.brand,
                              postsToUse,
                              camp.id,
                              camp.isDemo
                            );
                          }
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        Abrir en bloques
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          selectCampaign(camp);
                          setReuseTitle(`${camp.brand.name} · Nueva ronda`);
                          setReuseOpen(true);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Reutilizar (0 €)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Columna derecha: Simulador visual Instagram / Facebook + Reutilización */}
        <section aria-label="Simulador de redes sociales" className="lg:col-span-7 space-y-4">
          {selectedCampaign && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
              {/* Cabecera del simulador */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">
                    Simulación visual previa a Meta Graph API · {selectedCampaign.sourceLabel}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 truncate mt-0.5">
                    {selectedCampaign.brand.name}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSimPlatform('instagram');
                      setSelectedPostIndex(0);
                      setCarouselSlideIdx(0);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      simPlatform === 'instagram'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Instagram ({igCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimPlatform('facebook');
                      setSelectedPostIndex(0);
                      setCarouselSlideIdx(0);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      simPlatform === 'facebook'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Facebook ({fbCount})
                  </button>
                </div>
              </div>

              {/* Panel de reutilización rápida sin IA */}
              {reuseOpen && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-950">
                        Reutilizar esta campaña sin coste de IA (0 €)
                      </h3>
                      <p className="text-xs text-emerald-900 mt-0.5">
                        Clonamos las {selectedPosts.length} piezas con fechas nuevas desde el día que elijas en estado borrador, o te llevamos los datos de marca para adaptarla.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReuseOpen(false)}
                      className="text-xs font-semibold text-emerald-900 hover:underline cursor-pointer"
                    >
                      Cerrar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reuse-title" className="block text-xs font-semibold text-emerald-950 mb-1">
                        Nombre de la nueva campaña
                      </label>
                      <input
                        id="reuse-title"
                        type="text"
                        value={reuseTitle}
                        onChange={(e) => setReuseTitle(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="reuse-date" className="block text-xs font-semibold text-emerald-950 mb-1">
                        Fecha de inicio del nuevo calendario
                      </label>
                      <input
                        id="reuse-date"
                        type="date"
                        value={reuseStartDate}
                        onChange={(e) => setReuseStartDate(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={reusing || selectedPosts.length === 0}
                      onClick={() => handleConfirmReuse('nuevo')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                      {reusing ? 'Clonando...' : 'Clonar con nuevas fechas (0 €)'}
                    </button>
                    <button
                      type="button"
                      disabled={reusing || selectedPosts.length === 0}
                      onClick={() => handleConfirmReuse('marca')}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-emerald-300 bg-white text-emerald-950 text-xs font-semibold hover:bg-emerald-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                      Adaptar datos de marca primero
                    </button>
                  </div>
                </div>
              )}

              {loadingPostsId === selectedCampaign.id ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Cargando publicaciones de la campaña...
                </div>
              ) : selectedPosts.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Esta campaña aún no tiene publicaciones guardadas.
                </div>
              ) : simPlatform === 'instagram' ? (
                /* Simulador de Instagram: Perfil en cuadrícula + Vista publicación/carrusel */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIgViewMode('grid')}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          igViewMode === 'grid'
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Perfil y cuadrícula ({platformFilteredPosts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setIgViewMode('post')}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          igViewMode === 'post'
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Vista publicación
                      </button>
                    </div>

                    <span className="text-xs text-slate-500">
                      Pulsa cualquier pieza para ver su texto y carrusel
                    </span>
                  </div>

                  <div className="max-w-md mx-auto border border-slate-200 rounded-3xl bg-white overflow-hidden shadow-xs">
                    {/* Cabecera de perfil simulado Instagram */}
                    <div className="p-4 border-b border-slate-100 space-y-3">
                      <div className="flex items-center gap-3.5">
                        {selectedCampaign.imageUrl ? (
                          <img
                            src={selectedCampaign.imageUrl}
                            alt={selectedCampaign.brand.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center text-lg font-bold shrink-0">
                            {selectedCampaign.brand.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {buildHandle(selectedCampaign.brand.name)}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {selectedCampaign.brand.sector || 'Negocio local'}
                          </div>
                          <div className="flex items-center gap-4 mt-1.5 text-xs text-slate-800 font-mono tabular-nums">
                            <span>
                              <strong>{platformFilteredPosts.length}</strong> publ.
                            </span>
                            <span>
                              <strong>4</strong> bloques
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-700 leading-relaxed">
                        <p className="font-semibold text-slate-900">{selectedCampaign.brand.name}</p>
                        <p className="line-clamp-2 mt-0.5">{selectedCampaign.brand.valueProposition}</p>
                        <p className="text-blue-700 truncate mt-0.5">{selectedCampaign.brand.websiteUrl}</p>
                      </div>
                    </div>

                    {igViewMode === 'grid' ? (
                      /* Cuadrícula 3 columnas Instagram */
                      <div className="grid grid-cols-3 gap-0.5 bg-slate-100">
                        {platformFilteredPosts.map((post, idx) => {
                          const blockTint =
                            post.blockId === 'propuesta_valor'
                              ? 'bg-slate-900 text-white'
                              : post.blockId === 'servicios'
                              ? 'bg-blue-900 text-white'
                              : post.blockId === 'educacion_comunidad'
                              ? 'bg-slate-100 text-slate-900'
                              : 'bg-emerald-900 text-white';
                          return (
                            <button
                              key={post.id}
                              type="button"
                              onClick={() => {
                                setSelectedPostIndex(idx);
                                setCarouselSlideIdx(0);
                                setIgViewMode('post');
                              }}
                              className={`aspect-square p-2.5 flex flex-col justify-between text-left hover:opacity-90 transition-opacity cursor-pointer ${blockTint}`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px] opacity-80">
                                <span className="font-mono tabular-nums">#{post.index}</span>
                                <span className="uppercase tracking-wide">
                                  {post.format === 'carrusel'
                                    ? 'Carrusel'
                                    : post.format === 'reel_guion'
                                    ? 'Reel'
                                    : post.format === 'historia'
                                    ? 'Story'
                                    : 'Post'}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold leading-tight line-clamp-3">
                                {post.headline}
                              </div>
                              <div className="text-[10px] opacity-75 truncate">
                                {post.scheduledDate}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      /* Vista detalle publicación / carrusel interactivo */
                      activeSimPost && (
                        <div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-slate-100">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {buildHandle(selectedCampaign.brand.name)}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                #{activeSimPost.index} · {activeSimPost.scheduledDate} {activeSimPost.scheduledTime} · {formatShortStatus(activeSimPost.status)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIgViewMode('grid')}
                              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              Ver cuadrícula
                            </button>
                          </div>

                          {/* Lienzo cuadrado simulado con carrusel navegable */}
                          <div className="relative aspect-square bg-slate-900 text-white p-6 flex flex-col justify-between">
                            <div className="flex items-center justify-between text-[11px] text-slate-300">
                              <span>
                                {BLOCK_DEFINITIONS.find((b) => b.id === activeSimPost.blockId)?.shortLabel || 'Publicación'}
                              </span>
                              {slides.length > 1 && (
                                <span className="font-mono tabular-nums">
                                  {carouselSlideIdx + 1}/{slides.length}
                                </span>
                              )}
                            </div>

                            <div className="my-auto space-y-3">
                              <p className="text-lg font-bold leading-snug">
                                {slides[carouselSlideIdx] || activeSimPost.headline}
                              </p>
                              <div className="p-3 rounded-xl bg-white/10 text-[11px] text-slate-200 leading-relaxed">
                                <span className="font-semibold text-white">Sugerencia visual: </span>
                                {activeSimPost.imageSuggestion}
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-300">
                              <span>{activeSimPost.cta}</span>
                              {slides.length > 1 && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label="Diapositiva anterior"
                                    onClick={() =>
                                      setCarouselSlideIdx((i) => (i > 0 ? i - 1 : slides.length - 1))
                                    }
                                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Siguiente diapositiva"
                                    onClick={() =>
                                      setCarouselSlideIdx((i) => (i + 1) % slides.length)
                                    }
                                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Acciones y caption simulado */}
                          <div className="p-3.5 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  aria-label="Simular me gusta"
                                  onClick={() =>
                                    setLikedPostIds((prev) => ({
                                      ...prev,
                                      [activeSimPost.id]: !prev[activeSimPost.id],
                                    }))
                                  }
                                  className="cursor-pointer"
                                >
                                  <Heart
                                    className={`w-5 h-5 ${
                                      likedPostIds[activeSimPost.id]
                                        ? 'fill-red-600 text-red-600'
                                        : 'text-slate-800'
                                    }`}
                                  />
                                </button>
                                <MessageCircle className="w-5 h-5 text-slate-800" aria-hidden="true" />
                                <Send className="w-5 h-5 text-slate-800" aria-hidden="true" />
                              </div>
                              <button
                                type="button"
                                aria-label="Simular guardar"
                                onClick={() =>
                                  setSavedPostIds((prev) => ({
                                    ...prev,
                                    [activeSimPost.id]: !prev[activeSimPost.id],
                                  }))
                                }
                                className="cursor-pointer"
                              >
                                <Bookmark
                                  className={`w-5 h-5 ${
                                    savedPostIds[activeSimPost.id]
                                      ? 'fill-slate-900 text-slate-900'
                                      : 'text-slate-800'
                                  }`}
                                />
                              </button>
                            </div>

                            <div className="text-slate-800 leading-relaxed whitespace-pre-line">
                              <span className="font-bold mr-1.5">
                                {buildHandle(selectedCampaign.brand.name)}
                              </span>
                              {activeSimPost.caption}
                            </div>

                            {activeSimPost.hashtags.length > 0 && (
                              <p className="text-blue-700 break-words">
                                {activeSimPost.hashtags.join(' ')}
                              </p>
                            )}

                            {/* Navegar entre piezas */}
                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPostIndex((i) =>
                                    i > 0 ? i - 1 : platformFilteredPosts.length - 1
                                  );
                                  setCarouselSlideIdx(0);
                                }}
                                className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Anterior
                              </button>
                              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                Pieza {selectedPostIndex + 1} de {platformFilteredPosts.length}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPostIndex((i) => (i + 1) % platformFilteredPosts.length);
                                  setCarouselSlideIdx(0);
                                }}
                                className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Siguiente
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              ) : (
                /* Simulador de Página de Facebook */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {platformFilteredPosts.map((post, idx) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setSelectedPostIndex(idx)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg font-mono tabular-nums text-xs font-semibold cursor-pointer ${
                          idx === selectedPostIndex
                            ? 'bg-blue-700 text-white'
                            : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        #{post.index}
                      </button>
                    ))}
                  </div>

                  {activeSimPost && (
                    <div className="max-w-lg mx-auto border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                      <div className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {selectedCampaign.imageUrl ? (
                            <img
                              src={selectedCampaign.imageUrl}
                              alt={selectedCampaign.brand.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-blue-700 text-white flex items-center justify-center text-sm font-bold shrink-0">
                              {selectedCampaign.brand.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {selectedCampaign.brand.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Programado: {activeSimPost.scheduledDate} · {activeSimPost.scheduledTime} ·{' '}
                              {formatShortStatus(activeSimPost.status)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="px-4 pb-3 space-y-2 text-sm text-slate-800">
                        <p className="font-bold text-slate-900">{activeSimPost.headline}</p>
                        <p className="whitespace-pre-line leading-relaxed text-xs sm:text-sm">
                          {activeSimPost.caption}
                        </p>
                        {activeSimPost.bodyText && (
                          <p className="text-xs text-slate-600 whitespace-pre-line bg-slate-50 p-3 rounded-xl border border-slate-100">
                            {activeSimPost.bodyText}
                          </p>
                        )}
                        {activeSimPost.hashtags.length > 0 && (
                          <p className="text-xs text-blue-700">{activeSimPost.hashtags.join(' ')}</p>
                        )}
                      </div>

                      <div className="bg-slate-900 text-white px-5 py-6 space-y-2">
                        <div className="text-[11px] uppercase tracking-wide text-slate-300">
                          Vista previa de creatividad recomendada
                        </div>
                        <p className="text-sm text-slate-100 leading-relaxed">
                          {activeSimPost.imageSuggestion}
                        </p>
                      </div>

                      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 truncate">
                            {selectedCampaign.brand.websiteUrl}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {activeSimPost.cta}
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 shrink-0">
                          Más información
                        </span>
                      </div>

                      <div className="px-4 py-2.5 border-t border-slate-200 grid grid-cols-3 text-xs font-semibold text-slate-600">
                        <button
                          type="button"
                          onClick={() =>
                            setLikedPostIds((prev) => ({
                              ...prev,
                              [activeSimPost.id]: !prev[activeSimPost.id],
                            }))
                          }
                          className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg hover:bg-slate-50 cursor-pointer ${
                            likedPostIds[activeSimPost.id] ? 'text-blue-700' : ''
                          }`}
                        >
                          <ThumbsUp className="w-4 h-4" aria-hidden="true" />
                          Me gusta
                        </button>
                        <div className="min-h-[36px] inline-flex items-center justify-center gap-1.5">
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                          Comentar
                        </div>
                        <div className="min-h-[36px] inline-flex items-center justify-center gap-1.5">
                          <Share2 className="w-4 h-4" aria-hidden="true" />
                          Compartir
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
