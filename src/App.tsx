import { useCallback, useEffect, useState } from 'react';
import { addDays, startOfDay } from 'date-fns';
import { AlertCircle, Info, Sparkles } from 'lucide-react';
import { Header } from './components/Header';
import { TimelineGrid } from './components/TimelineGrid';
import { MobileReservaList } from './components/MobileReservaList';
import { ReservaFormModal } from './components/ReservaFormModal';
import {
  ToastContainer,
  type ToastItem,
  type ToastVariant,
} from './components/ToastContainer';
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

export function App() {
  const configured = isAppsScriptConfigured();

  const [reservas, setReservas] = useState<Reserva[]>(() =>
    configured ? [] : createDemoReservas(new Date())
  );
  const [startDate, setStartDate] = useState<Date>(() => startOfDay(new Date()));
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(() =>
    configured ? null : new Date()
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(!configured);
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
      setReservas(data);
      setLastUpdated(new Date());
      pushToast(
        'Datos actualizados',
        'info',
        `${data.length} ${data.length === 1 ? 'reserva cargada' : 'reservas cargadas'}.`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las reservas.';
      setError(message);
      pushToast('Error al recargar', 'error', message);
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
        setReservas(data);
        setError(null);
        setIsDemoMode(false);
        setLastUpdated(new Date());
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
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

      if (existingId) {
        const updated = await updateReserva({ id: existingId, ...data });
        setReservas((prev) =>
          prev.map((item) => (item.id === existingId ? updated : item))
        );
        pushToast(
          'Reserva actualizada',
          'success',
          `${data.huesped} · ${data.habitacion}`
        );
      } else {
        const created = await createReserva(data);
        setReservas((prev) => [...prev, created]);
        pushToast(
          'Reserva creada',
          'success',
          `${data.huesped} · ${data.habitacion}`
        );
      }

      setLastUpdated(new Date());
      setModalState({ open: false });
    },
    [isDemoMode, pushToast]
  );

  const handleDeleteReserva = useCallback(
    async (id: string) => {
      const target = reservas.find((item) => item.id === id);
      if (!isDemoMode) {
        await deleteReserva(id);
      }
      setReservas((prev) => prev.filter((item) => item.id !== id));
      setLastUpdated(new Date());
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
      />

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-5 px-4 py-5 md:px-8 md:py-6">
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

        {!error && !isLoading && reservas.length === 0 && isAppsScriptConfigured() && (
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
