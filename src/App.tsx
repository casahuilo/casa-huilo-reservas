import { useCallback, useEffect, useState } from 'react';
import { addDays, format, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertCircle, Info, Sparkles, WifiOff } from 'lucide-react';
import { Header } from './components/Header';
import { TimelineGrid } from './components/TimelineGrid';
import { MobileReservaList } from './components/MobileReservaList';
import { ReservaFormModal } from './components/ReservaFormModal';
import {
  ToastContainer,
  type ToastItem,
  type ToastVariant,
} from './components/ToastContainer';
import { usePwaInstall } from './hooks/usePwaInstall';
import {
  createDemoReservas,
  createReserva,
  deleteReserva,
  fetchReservas,
  isAppsScriptConfigured,
  updateReserva,
  type ReservaInput,
} from './services/reservasApi';
import type { Reserva } from './types/reserva';

type ModalState =
  | { open: false }
  | { open: true; reserva: Reserva | null };

const CACHE_STORAGE_KEY = 'casa-huilo:reservas-cache-v1';

interface CachedReservas {
  reservas: Reserva[];
  updatedAt: string;
}

function readCachedReservas(): CachedReservas | null {
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedReservas>;
    if (!Array.isArray(parsed.reservas) || typeof parsed.updatedAt !== 'string') {
      return null;
    }
    return {
      reservas: parsed.reservas,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

function writeCachedReservas(reservas: Reserva[], date: Date): void {
  try {
    const payload: CachedReservas = {
      reservas,
      updatedAt: date.toISOString(),
    };
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignora errores de cuota o modo privado
  }
}

export function App() {
  const configured = isAppsScriptConfigured();
  const { canInstall, promptInstall } = usePwaInstall();

  const [reservas, setReservas] = useState<Reserva[]>(() => {
    if (!configured) return createDemoReservas(new Date());
    return readCachedReservas()?.reservas ?? [];
  });
  const [startDate, setStartDate] = useState<Date>(() => startOfDay(new Date()));
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(() => {
    if (!configured) return new Date();
    const cached = readCachedReservas();
    return cached ? new Date(cached.updatedAt) : null;
  });
  const [isDemoMode, setIsDemoMode] = useState<boolean>(!configured);
  const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);
  const [isShowingCachedData, setIsShowingCachedData] = useState<boolean>(false);
  const [modalState, setModalState] = useState<ModalState>({ open: false });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, variant: ToastVariant = 'success', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3800);
    },
    []
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      pushToast('Conexión restablecida', 'info', 'Ya puedes recargar o guardar cambios.');
    };
    const handleOffline = () => {
      setIsOffline(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [pushToast]);

  const handleInstallApp = useCallback(async () => {
    const accepted = await promptInstall();
    if (accepted) {
      pushToast('App instalada', 'success', 'Casa-Huilo ya está disponible en tu dispositivo.');
    }
  }, [promptInstall, pushToast]);

  const handleRefresh = useCallback(async () => {
    if (!configured) {
      setReservas(createDemoReservas(new Date()));
      setIsDemoMode(true);
      setError(null);
      setLastUpdated(new Date());
      pushToast(
        'Datos de prueba restaurados',
        'info',
        'Configura VITE_APPS_SCRIPT_URL para conectar con Google Sheets.'
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsDemoMode(false);

    try {
      const data = await fetchReservas();
      const now = new Date();
      setReservas(data);
      setLastUpdated(now);
      setIsShowingCachedData(false);
      writeCachedReservas(data, now);
      pushToast(
        'Datos actualizados',
        'info',
        `${data.length} ${data.length === 1 ? 'reserva cargada' : 'reservas cargadas'}.`
      );
    } catch (err) {
      const cached = readCachedReservas();
      if (!navigator.onLine && cached) {
        setReservas(cached.reservas);
        setLastUpdated(new Date(cached.updatedAt));
        setIsShowingCachedData(true);
        pushToast(
          'Sin conexión',
          'info',
          'Mostrando los últimos datos guardados en el dispositivo.'
        );
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar las reservas.';
        setError(message);
        pushToast('Error al recargar', 'error', message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [configured, pushToast]);

  useEffect(() => {
    if (!configured) return;

    const controller = new AbortController();

    fetchReservas(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const now = new Date();
        setReservas(data);
        setError(null);
        setIsDemoMode(false);
        setIsShowingCachedData(false);
        setLastUpdated(now);
        writeCachedReservas(data, now);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const cached = readCachedReservas();
        if (cached && !navigator.onLine) {
          setReservas(cached.reservas);
          setLastUpdated(new Date(cached.updatedAt));
          setIsShowingCachedData(true);
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar las reservas.';
        setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [configured]);

  const handleShiftDays = useCallback((delta: number) => {
    setStartDate((prev) => addDays(prev, delta));
  }, []);

  const handleGoToToday = useCallback(() => {
    setStartDate(startOfDay(new Date()));
  }, []);

  const handleLoadDemo = useCallback(() => {
    setReservas(createDemoReservas(new Date()));
    setIsDemoMode(true);
    setError(null);
    setIsShowingCachedData(false);
    setLastUpdated(new Date());
    pushToast('Modo Demo activado', 'info', 'Mostrando reservas de ejemplo.');
  }, [pushToast]);

  const handleSaveReserva = useCallback(
    async (data: ReservaInput, existingId?: string) => {
      if (isDemoMode) {
        if (existingId) {
          setReservas((prev) =>
            prev.map((item) =>
              item.id === existingId ? { id: existingId, ...data } : item
            )
          );
          pushToast('Reserva actualizada', 'success', `${data.huesped} · ${data.habitacion}`);
        } else {
          const demoCreated: Reserva = {
            id: `demo-${Date.now()}`,
            ...data,
          };
          setReservas((prev) => [...prev, demoCreated]);
          pushToast('Reserva creada', 'success', `${data.huesped} · ${data.habitacion}`);
        }
        setLastUpdated(new Date());
        setModalState({ open: false });
        return;
      }

      if (!navigator.onLine) {
        throw new Error('Sin conexión a internet. Conéctate para guardar cambios.');
      }

      const now = new Date();
      if (existingId) {
        const updated = await updateReserva({ id: existingId, ...data });
        setReservas((prev) => {
          const next = prev.map((item) => (item.id === existingId ? updated : item));
          writeCachedReservas(next, now);
          return next;
        });
        pushToast(
          'Reserva actualizada',
          'success',
          `${data.huesped} · ${data.habitacion}`
        );
      } else {
        const created = await createReserva(data);
        setReservas((prev) => {
          const next = [...prev, created];
          writeCachedReservas(next, now);
          return next;
        });
        pushToast(
          'Reserva creada',
          'success',
          `${data.huesped} · ${data.habitacion}`
        );
      }

      setLastUpdated(now);
      setModalState({ open: false });
    },
    [isDemoMode, pushToast]
  );

  const handleDeleteReserva = useCallback(
    async (id: string) => {
      const target = reservas.find((item) => item.id === id);
      if (!isDemoMode) {
        if (!navigator.onLine) {
          throw new Error('Sin conexión a internet. Conéctate para eliminar la reserva.');
        }
        await deleteReserva(id);
      }
      const now = new Date();
      setReservas((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (!isDemoMode) writeCachedReservas(next, now);
        return next;
      });
      setLastUpdated(now);
      setModalState({ open: false });
      pushToast(
        'Reserva eliminada',
        'success',
        target ? `${target.huesped} · ${target.habitacion}` : undefined
      );
    },
    [isDemoMode, pushToast, reservas]
  );

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <Header
        onNewReservation={() => setModalState({ open: true, reserva: null })}
        onRefresh={() => void handleRefresh()}
        isLoading={isLoading}
        lastUpdated={lastUpdated}
        isDemoMode={isDemoMode}
        canInstall={canInstall}
        onInstall={() => void handleInstallApp()}
      />

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-5 px-4 py-5 md:px-8 md:py-6">
        {(isOffline || isShowingCachedData) && (
          <div
            className="flex items-start gap-3 rounded-2xl border border-stone-300 bg-stone-100 px-4 py-3 text-sm text-stone-800"
            role="status"
          >
            <WifiOff size={18} className="mt-0.5 shrink-0 text-stone-600" />
            <span>
              <strong>Sin conexión:</strong> estás viendo los últimos datos
              guardados
              {lastUpdated
                ? ` (${format(lastUpdated, "d MMM 'a las' HH:mm", { locale: es })})`
                : ''}
              . Para crear, editar o eliminar reservas necesitas conexión a internet.
            </span>
          </div>
        )}

        {!configured && (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
            <Info size={18} className="mt-0.5 shrink-0 text-emerald-800" />
            <span>
              <strong>Modo de respaldo activo:</strong> no se detectó{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs font-semibold">
                VITE_APPS_SCRIPT_URL
              </code>
              . Estás probando la interfaz con datos de ejemplo locales.
            </span>
          </div>
        )}

        {error && (
          <div
            className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 md:flex-row md:items-center"
            role="alert"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-amber-700"
              />
              <div>
                <strong className="block text-base font-bold text-amber-950">
                  No se pudo conectar con Google Apps Script
                </strong>
                <p className="mt-0.5 text-sm text-amber-900">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleRefresh()}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 cursor-pointer"
              >
                Reintentar
              </button>
              <button
                type="button"
                onClick={handleLoadDemo}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 cursor-pointer"
              >
                <Sparkles size={15} />
                <span>Ver datos de prueba</span>
              </button>
            </div>
          </div>
        )}

        {!error && !isLoading && reservas.length === 0 && configured && !isOffline && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-4 text-sm text-stone-600 md:text-base">
            <span>
              Conectado a Google Apps Script, pero aún no hay reservas registradas.
            </span>
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Sparkles size={15} />
              <span>Previsualizar con datos de prueba</span>
            </button>
          </div>
        )}

        <MobileReservaList
          reservas={reservas}
          onSelectReserva={(reserva) => setModalState({ open: true, reserva })}
          isLoading={isLoading}
        />

        <TimelineGrid
          reservas={reservas}
          startDate={startDate}
          onShiftDays={handleShiftDays}
          onGoToToday={handleGoToToday}
          onSelectReserva={(reserva) => setModalState({ open: true, reserva })}
          isLoading={isLoading}
        />
      </main>

      {modalState.open && (
        <ReservaFormModal
          key={modalState.reserva?.id ?? 'new'}
          reserva={modalState.reserva}
          existingReservas={reservas}
          onClose={() => setModalState({ open: false })}
          onSave={handleSaveReserva}
          onDelete={handleDeleteReserva}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
