import { useMemo } from 'react';
import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  isWeekend,
  parseISO,
  startOfDay,
} from 'date-fns';
import { es } from 'date-fns/locale';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import {
  HABITACIONES,
  type EstadoReserva,
  type HabitacionId,
  type Reserva,
} from '../types/reserva';

const DAYS_COUNT = 14;

interface TimelineGridProps {
  reservas: Reserva[];
  startDate: Date;
  onShiftDays: (delta: number) => void;
  onGoToToday: () => void;
  onSelectReserva: (reserva: Reserva) => void;
  isLoading: boolean;
}

interface PositionedReserva {
  reserva: Reserva;
  startCol: number;
  endCol: number;
  clippedLeft: boolean;
  clippedRight: boolean;
  nights: number;
}

const STATUS_STYLES: Record<
  EstadoReserva,
  { label: string; dot: string; block: string }
> = {
  Pendiente: {
    label: 'Pendiente',
    dot: 'bg-amber-500',
    block:
      'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200/80',
  },
  Confirmada: {
    label: 'Confirmada',
    dot: 'bg-emerald-800',
    block:
      'bg-emerald-800 border-emerald-900 text-white hover:bg-emerald-900',
  },
  Bloqueada: {
    label: 'Bloqueada',
    dot: 'bg-stone-500',
    block:
      'bg-stone-200 border-stone-400 text-stone-800 hover:bg-stone-300/80',
  },
};

function formatShortDayName(date: Date): string {
  const raw = format(date, 'eee', { locale: es }).replace('.', '');
  return raw.charAt(0).toUpperCase() + raw.slice(1, 3);
}

function formatShortMonth(date: Date): string {
  const raw = format(date, 'MMM', { locale: es }).replace('.', '');
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function TimelineGrid({
  reservas,
  startDate,
  onShiftDays,
  onGoToToday,
  onSelectReserva,
  isLoading,
}: TimelineGridProps) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const windowStart = useMemo(() => startOfDay(startDate), [startDate]);
  const windowEndExclusive = useMemo(
    () => addDays(windowStart, DAYS_COUNT),
    [windowStart]
  );

  const days = useMemo(
    () => Array.from({ length: DAYS_COUNT }, (_, idx) => addDays(windowStart, idx)),
    [windowStart]
  );

  const rangeLabel = useMemo(() => {
    const first = days[0];
    const last = days[days.length - 1];
    const sameMonth = first.getMonth() === last.getMonth();
    const sameYear = first.getFullYear() === last.getFullYear();

    if (sameMonth && sameYear) {
      return `${format(first, 'd', { locale: es })} – ${format(
        last,
        "d 'de' MMMM yyyy",
        { locale: es }
      )}`;
    }
    if (sameYear) {
      return `${format(first, "d 'de' MMM", { locale: es })} – ${format(
        last,
        "d 'de' MMM yyyy",
        { locale: es }
      )}`;
    }
    return `${format(first, 'd MMM yyyy', { locale: es })} – ${format(
      last,
      'd MMM yyyy',
      { locale: es }
    )}`;
  }, [days]);

  const { byRoom, visibleCounts } = useMemo(() => {
    const map: Record<HabitacionId, PositionedReserva[]> = {
      'Habitacion-1': [],
      'Habitacion-2': [],
      'Habitacion-3': [],
      'Habitacion-4': [],
    };

    const counts: Record<EstadoReserva, number> = {
      Pendiente: 0,
      Confirmada: 0,
      Bloqueada: 0,
    };

    for (const reserva of reservas) {
      const checkInDate = startOfDay(parseISO(reserva.checkIn));
      const rawOutDate = startOfDay(parseISO(reserva.checkOut));
      const nights = Math.max(
        1,
        differenceInCalendarDays(rawOutDate, checkInDate)
      );
      const effectiveOutDate = addDays(checkInDate, nights);

      if (effectiveOutDate <= windowStart || checkInDate >= windowEndExclusive) {
        continue;
      }

      const startOffset = differenceInCalendarDays(checkInDate, windowStart);
      const endOffset = differenceInCalendarDays(effectiveOutDate, windowStart);

      const clampedStart = Math.max(0, startOffset);
      const clampedEnd = Math.min(DAYS_COUNT, endOffset);

      if (clampedEnd <= clampedStart) continue;

      counts[reserva.estado] += 1;
      map[reserva.habitacion].push({
        reserva,
        startCol: clampedStart + 1,
        endCol: clampedEnd + 1,
        clippedLeft: startOffset < 0,
        clippedRight: endOffset > DAYS_COUNT,
        nights,
      });
    }

    for (const room of HABITACIONES) {
      map[room.id].sort((a, b) => a.startCol - b.startCol);
    }

    return { byRoom: map, visibleCounts: counts };
  }, [reservas, windowStart, windowEndExclusive]);

  const isViewingToday = isSameDay(windowStart, today);

  return (
    <section className="hidden flex-1 flex-col gap-4 md:flex" aria-label="Calendario de ocupación">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 md:justify-start">
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-xs"
            role="group"
            aria-label="Navegar fechas"
          >
            <button
              type="button"
              onClick={() => onShiftDays(-14)}
              title="Retroceder 14 días"
              aria-label="Retroceder 14 días"
              className="hidden h-10 w-10 place-items-center rounded-lg text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer md:grid"
            >
              <ChevronsLeft size={19} />
            </button>
            <button
              type="button"
              onClick={() => onShiftDays(-7)}
              title="Retroceder 7 días"
              aria-label="Retroceder 7 días"
              className="grid h-10 w-10 place-items-center rounded-lg text-stone-700 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={onGoToToday}
              disabled={isViewingToday}
              className="h-10 rounded-lg px-3.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-default disabled:text-stone-400 cursor-pointer md:text-base"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => onShiftDays(7)}
              title="Avanzar 7 días"
              aria-label="Avanzar 7 días"
              className="grid h-10 w-10 place-items-center rounded-lg text-stone-700 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
            >
              <ChevronRight size={20} />
            </button>
            <button
              type="button"
              onClick={() => onShiftDays(14)}
              title="Avanzar 14 días"
              aria-label="Avanzar 14 días"
              className="hidden h-10 w-10 place-items-center rounded-lg text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer md:grid"
            >
              <ChevronsRight size={19} />
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-base font-bold capitalize text-stone-900 md:text-lg">
            <CalendarDays size={19} className="text-emerald-800" aria-hidden="true" />
            <span>{rangeLabel}</span>
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Leyenda de estados">
          {(['Confirmada', 'Pendiente', 'Bloqueada'] as EstadoReserva[]).map(
            (estado) => (
              <div key={estado} className="inline-flex items-center gap-2 text-sm font-medium text-stone-700 md:text-base">
                <span
                  className={`inline-block h-3 w-3 rounded-full ${STATUS_STYLES[estado].dot}`}
                  aria-hidden="true"
                />
                <span>{STATUS_STYLES[estado].label}</span>
                <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-bold text-stone-900 shadow-2xs md:text-sm">
                  {visibleCounts[estado]}
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Timeline Card */}
      <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        {isLoading && (
          <div
            className="absolute inset-x-0 top-0 z-20 h-1 overflow-hidden bg-emerald-100"
            aria-hidden="true"
          >
            <div className="h-full w-1/3 animate-pulse rounded-full bg-emerald-700" />
          </div>
        )}

        <div className="overflow-x-auto">
          <div
            className="w-full min-w-[1140px]"
            role="grid"
            aria-label="Grilla de 14 días"
          >
            {/* Header Row */}
            <div
              className="grid grid-cols-[132px_minmax(0,1fr)] border-b border-stone-200 bg-stone-50/90 md:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]"
              role="row"
            >
              <div
                className="sticky left-0 z-10 flex min-h-20 items-center border-r border-stone-200 bg-stone-50 px-3.5 text-xs font-bold uppercase tracking-wider text-stone-500 md:px-5"
                role="columnheader"
              >
                Habitación
              </div>
              <div className="grid grid-cols-14">
                {days.map((day, index) => {
                  const isTodayCell = isSameDay(day, today);
                  const isWeekendCell = isWeekend(day);
                  const showMonth = index === 0 || day.getDate() === 1;

                  return (
                    <div
                      key={day.toISOString()}
                      role="columnheader"
                      className={[
                        'flex flex-col items-center justify-center gap-0.5 border-r border-stone-200/80 px-1 py-2.5 text-center last:border-r-0',
                        isTodayCell
                          ? 'bg-emerald-50/90'
                          : isWeekendCell
                            ? 'bg-stone-100/80'
                            : '',
                      ].join(' ')}
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-800 leading-none">
                        {showMonth ? formatShortMonth(day) : '\u00A0'}
                      </span>
                      <span className="text-xs font-semibold text-stone-500">
                        {formatShortDayName(day)}
                      </span>
                      <span
                        className={[
                          'grid h-8 w-8 place-items-center rounded-full text-base font-bold',
                          isTodayCell
                            ? 'bg-emerald-800 text-white shadow-xs'
                            : 'text-stone-900',
                        ].join(' ')}
                      >
                        {format(day, 'd')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Room Rows */}
            {HABITACIONES.map((room) => {
              const roomBlocks = byRoom[room.id];

              return (
                <div
                  key={room.id}
                  className="grid grid-cols-[132px_minmax(0,1fr)] border-b border-stone-200/90 last:border-b-0 md:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]"
                  role="row"
                >
                  <div
                    className="sticky left-0 z-10 flex min-h-[92px] flex-col justify-center gap-0.5 border-r border-stone-200 bg-white px-3.5 py-3 md:min-h-[104px] md:px-5"
                    role="rowheader"
                  >
                    <span className="text-base font-bold leading-tight text-stone-900 md:text-lg">
                      {room.nombre}
                    </span>
                    <span className="text-xs font-medium text-stone-500">
                      {room.id}
                    </span>
                  </div>

                  <div className="relative min-h-[92px] md:min-h-[104px]">
                    {/* Background day cells */}
                    <div className="absolute inset-0 grid grid-cols-14">
                      {days.map((day) => {
                        const isTodayCell = isSameDay(day, today);
                        const isWeekendCell = isWeekend(day);
                        return (
                          <div
                            key={day.toISOString()}
                            className={[
                              'h-full border-r border-stone-100 last:border-r-0',
                              isTodayCell
                                ? 'bg-emerald-50/55'
                                : isWeekendCell
                                  ? 'bg-stone-100/55'
                                  : '',
                            ].join(' ')}
                          />
                        );
                      })}
                    </div>

                    {/* Reservation blocks overlay */}
                    <div className="relative z-2 grid min-h-[92px] grid-cols-14 items-center py-2.5 md:min-h-[104px]">
                      {isLoading && roomBlocks.length === 0 ? (
                        <div
                          className="col-start-2 col-end-7 h-14 animate-pulse rounded-xl bg-stone-200/70"
                          aria-hidden="true"
                        />
                      ) : (
                        roomBlocks.map(
                          ({
                            reserva,
                            startCol,
                            endCol,
                            clippedLeft,
                            clippedRight,
                            nights,
                          }) => {
                            const spanDays = endCol - startCol;

                            return (
                              <button
                                key={reserva.id}
                                type="button"
                                style={{
                                  gridColumn: `${startCol} / ${endCol}`,
                                  gridRow: 1,
                                }}
                                onClick={() => onSelectReserva(reserva)}
                                title={`${reserva.huesped}${
                                  reserva.cantidadPersonas
                                    ? ` (${reserva.cantidadPersonas} ${
                                        reserva.cantidadPersonas === 1
                                          ? 'persona'
                                          : 'personas'
                                      })`
                                    : ''
                                } · ${reserva.estado} (${reserva.checkIn} → ${reserva.checkOut})`}
                                className={[
                                  'mx-1 flex min-h-[60px] flex-col items-start justify-center gap-0.5 overflow-hidden rounded-xl border px-3 py-2 text-left shadow-xs transition duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1 cursor-pointer md:min-h-[68px]',
                                  STATUS_STYLES[reserva.estado].block,
                                  clippedLeft
                                    ? 'ml-0 rounded-l-none border-l-dashed'
                                    : '',
                                  clippedRight
                                    ? 'mr-0 rounded-r-none border-r-dashed'
                                    : '',
                                ].join(' ')}
                              >
                                <span className="w-full truncate text-sm font-bold leading-snug md:text-base">
                                  {reserva.huesped}
                                </span>
                                {(spanDays >= 2 || reserva.cantidadPersonas) && (
                                  <span className="w-full truncate text-xs font-medium opacity-90 md:text-sm">
                                    {spanDays >= 2
                                      ? `${nights} ${nights === 1 ? 'noche' : 'noches'}`
                                      : ''}
                                    {spanDays >= 2 && reserva.cantidadPersonas
                                      ? ' · '
                                      : ''}
                                    {reserva.cantidadPersonas
                                      ? `${reserva.cantidadPersonas} pers.`
                                      : ''}
                                  </span>
                                )}
                              </button>
                            );
                          }
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-sm text-stone-500">
        Desliza horizontalmente en móvil para ver los 14 días. Haz clic en cualquier bloque para editar, eliminar o enviar WhatsApp.
      </p>
    </section>
  );
}
