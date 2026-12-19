import { useMemo, useState } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  BedDouble,
  Calendar,
  ChevronRight,
  Users,
} from 'lucide-react';
import {
  HABITACIONES,
  type EstadoReserva,
  type HabitacionId,
  type Reserva,
} from '../types/reserva';

type RoomFilter = 'ALL' | HabitacionId;

interface MobileReservaListProps {
  reservas: Reserva[];
  onSelectReserva: (reserva: Reserva) => void;
  isLoading: boolean;
}

const STATUS_BADGE: Record<
  EstadoReserva,
  { label: string; badge: string; dot: string }
> = {
  Pendiente: {
    label: 'Pendiente',
    badge: 'bg-amber-100 border-amber-300 text-amber-950',
    dot: 'bg-amber-500',
  },
  Confirmada: {
    label: 'Confirmada',
    badge: 'bg-emerald-800 border-emerald-900 text-white',
    dot: 'bg-emerald-300',
  },
  Bloqueada: {
    label: 'Bloqueada',
    badge: 'bg-stone-200 border-stone-300 text-stone-800',
    dot: 'bg-stone-500',
  },
};

export function MobileReservaList({
  reservas,
  onSelectReserva,
  isLoading,
}: MobileReservaListProps) {
  const [selectedRoom, setSelectedRoom] = useState<RoomFilter>('ALL');

  const countsByRoom = useMemo(() => {
    const counts: Record<RoomFilter, number> = {
      ALL: reservas.length,
      'Habitacion-1': 0,
      'Habitacion-2': 0,
      'Habitacion-3': 0,
      'Habitacion-4': 0,
    };
    for (const r of reservas) {
      counts[r.habitacion] += 1;
    }
    return counts;
  }, [reservas]);

  const filteredReservas = useMemo(() => {
    const list =
      selectedRoom === 'ALL'
        ? reservas
        : reservas.filter((r) => r.habitacion === selectedRoom);

    return [...list].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  }, [reservas, selectedRoom]);

  const filterOptions: { id: RoomFilter; label: string }[] = [
    { id: 'ALL', label: 'Todas' },
    ...HABITACIONES.map((h) => ({ id: h.id as RoomFilter, label: h.codigoCorto })),
  ];

  return (
    <section
      className="flex flex-col gap-4 md:hidden"
      aria-label="Lista de reservas móvil"
    >
      {/* Room Filter Selector */}
      <div
        className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Filtrar por habitación"
      >
        {filterOptions.map((option) => {
          const isActive = selectedRoom === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedRoom(option.id)}
              className={[
                'inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition cursor-pointer',
                isActive
                  ? 'border-emerald-800 bg-emerald-800 text-white shadow-xs'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-100',
              ].join(' ')}
            >
              <span>{option.label}</span>
              <span
                className={[
                  'rounded-full px-2 py-0.5 text-xs font-bold',
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-stone-700',
                ].join(' ')}
              >
                {countsByRoom[option.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Cards List */}
      {isLoading && filteredReservas.length === 0 ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white p-4"
            >
              <div className="h-4 w-24 rounded bg-stone-200" />
              <div className="mt-3 h-5 w-48 rounded bg-stone-200" />
              <div className="mt-3 h-4 w-36 rounded bg-stone-100" />
            </div>
          ))}
        </div>
      ) : filteredReservas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
          <BedDouble
            size={28}
            className="mx-auto text-stone-400"
            aria-hidden="true"
          />
          <p className="mt-2.5 text-base font-semibold text-stone-700">
            Sin reservas en esta vista
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Toca <strong>+ Nueva Reserva</strong> para agendar una estadía.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredReservas.map((reserva) => {
            const room = HABITACIONES.find((h) => h.id === reserva.habitacion);
            const checkInDate = parseISO(reserva.checkIn);
            const checkOutDate = parseISO(reserva.checkOut);
            const nights = Math.max(
              1,
              differenceInCalendarDays(checkOutDate, checkInDate)
            );
            const statusStyle = STATUS_BADGE[reserva.estado];

            return (
              <button
                key={reserva.id}
                type="button"
                onClick={() => onSelectReserva(reserva)}
                className="group flex w-full flex-col gap-2.5 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-xs transition hover:border-stone-300 hover:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusStyle.badge}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${statusStyle.dot}`}
                        aria-hidden="true"
                      />
                      {statusStyle.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                      <BedDouble size={13} aria-hidden="true" />
                      {room ? room.nombre : reserva.habitacion}
                    </span>
                  </div>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-700"
                    aria-hidden="true"
                  />
                </div>

                <div>
                  <h3 className="text-base font-bold leading-snug text-stone-900">
                    {reserva.huesped}
                  </h3>
                  {reserva.notas && (
                    <p className="mt-0.5 line-clamp-1 text-sm text-stone-500">
                      {reserva.notas}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-stone-100 pt-2.5 text-sm font-medium text-stone-700">
                  <span className="inline-flex items-center gap-1.5 capitalize">
                    <Calendar
                      size={15}
                      className="text-emerald-800"
                      aria-hidden="true"
                    />
                    {format(checkInDate, 'EEE d MMM', { locale: es })} →{' '}
                    {format(checkOutDate, 'EEE d MMM', { locale: es })}
                  </span>
                  <span className="text-stone-500">
                    {nights} {nights === 1 ? 'noche' : 'noches'}
                  </span>
                  {reserva.cantidadPersonas && (
                    <span className="inline-flex items-center gap-1 text-stone-600">
                      <Users size={14} aria-hidden="true" />
                      {reserva.cantidadPersonas} pers.
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
