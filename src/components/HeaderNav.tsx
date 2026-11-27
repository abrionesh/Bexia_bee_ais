import { CalendarDays, FolderKanban, LayoutGrid, Layers, Sparkles } from 'lucide-react';
import type { AppView, UserProfile } from '../types';

interface HeaderNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  hasWorkspace: boolean;
}

export function HeaderNav({
  currentView,
  onNavigate,
  user,
  onOpenAuth,
  onSignOut,
  hasWorkspace,
}: HeaderNavProps) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          {/* Zona 1: Wordmark limpio de una línea */}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
          >
            BexIA
          </button>

          {/* Zona 2: Enlaces de navegación de una sola línea */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'landing' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('campanas')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'campanas' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              Campañas
            </button>
            <button
              type="button"
              onClick={() => onNavigate(hasWorkspace ? 'bloques' : 'marca')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'bloques' || currentView === 'marca'
                  ? 'text-blue-700 font-semibold'
                  : ''
              }`}
            >
              Bloques
            </button>
            <button
              type="button"
              onClick={() => onNavigate('calendario')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'calendario' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              Calendario
            </button>
            <button
              type="button"
              onClick={() => onNavigate('publicaciones')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'publicaciones' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              Publicaciones
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planes')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'planes' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              Planes
            </button>
            <button
              type="button"
              onClick={() => onNavigate('asexia')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-slate-900 transition-colors cursor-pointer ${
                currentView === 'asexia' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              AsExIA
            </button>
          </nav>

          {/* Zona 3: Única acción principal de cabecera */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Salir ({user.displayName.split(' ')[0]})
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 text-white text-xs sm:text-sm font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar sesión
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Barra inferior móvil (compacta < 15% altura viewport, zona ergonómica de pulgar) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium cursor-pointer ${
              currentView === 'landing' ? 'text-blue-700' : 'text-slate-600'
            }`}
          >
            <Sparkles className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5 truncate max-w-[64px]">Inicio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('campanas')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium cursor-pointer ${
              currentView === 'campanas' ? 'text-blue-700' : 'text-slate-600'
            }`}
          >
            <FolderKanban className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5 truncate max-w-[64px]">Campañas</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(hasWorkspace ? 'bloques' : 'marca')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium cursor-pointer ${
              currentView === 'bloques' || currentView === 'marca'
                ? 'text-blue-700'
                : 'text-slate-600'
            }`}
          >
            <Layers className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5 truncate max-w-[64px]">Bloques</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendario')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium cursor-pointer ${
              currentView === 'calendario' ? 'text-blue-700' : 'text-slate-600'
            }`}
          >
            <CalendarDays className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5 truncate max-w-[64px]">Calendario</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('publicaciones')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium cursor-pointer ${
              currentView === 'publicaciones' || currentView === 'asexia' || currentView === 'planes'
                ? 'text-blue-700'
                : 'text-slate-600'
            }`}
          >
            <LayoutGrid className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5 truncate max-w-[64px]">Panel</span>
          </button>
        </div>
      </nav>
    </>
  );
}
