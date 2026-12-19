import { Download, Plus, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface HeaderProps {
  onNewReservation: () => void;
  onRefresh: () => void;
  isLoading: boolean;
  lastUpdated: Date | null;
  isDemoMode: boolean;
  canInstall?: boolean;
  onInstall?: () => void;
}

export function Header({
  onNewReservation,
  onRefresh,
  isLoading,
  lastUpdated,
  isDemoMode,
  canInstall = false,
  onInstall,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1680px] items-center justify-between gap-3 px-4 py-3.5 md:px-8 md:py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <img
            src="/logo-casa-huilo.jpg"
            alt="Logo Casa Huilo Hostal"
            className="h-12 w-12 shrink-0 object-contain md:h-14 md:w-14"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-xl font-bold tracking-tight text-stone-900 md:text-2xl">
                Casa-Huilo
              </h1>
              {isDemoMode && (
                <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-900">
                  Demo
                </span>
              )}
            </div>
            <p className="truncate text-sm text-stone-500">
              Hostal · Panel de Reservas
              {lastUpdated && (
                <span className="hidden sm:inline">
                  {' · '}Actualizado{' '}
                  {format(lastUpdated, 'HH:mm', { locale: es })}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {canInstall && onInstall && (
            <button
              type="button"
              onClick={onInstall}
              aria-label="Instalar aplicación Casa-Huilo"
              title="Instalar app"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-sm font-semibold text-emerald-900 shadow-xs transition hover:border-emerald-400 hover:bg-emerald-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 cursor-pointer md:h-12 md:px-4 md:text-base"
            >
              <Download size={18} aria-hidden="true" />
              <span className="hidden md:inline">Instalar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Recargar datos de reservas"
            title="Recargar datos"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-semibold text-stone-800 shadow-xs transition hover:border-stone-400 hover:bg-stone-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 cursor-pointer md:h-12 md:px-4 md:text-base"
          >
            <RefreshCw
              size={18}
              className={isLoading ? 'animate-spin text-emerald-800' : 'text-stone-700'}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {isLoading ? 'Cargando...' : 'Recargar'}
            </span>
          </button>

          <button
            type="button"
            onClick={onNewReservation}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 cursor-pointer md:h-12 md:px-5 md:text-base"
          >
            <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
            <span>Nueva Reserva</span>
          </button>
        </div>
      </div>
    </header>
  );
}
