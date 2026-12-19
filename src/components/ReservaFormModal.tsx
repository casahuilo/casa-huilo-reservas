import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  HABITACIONES,
  type EstadoReserva,
  type HabitacionId,
  type Reserva,
} from '../types/reserva';
import type { ReservaInput } from '../services/reservasApi';

interface ReservaFormModalProps {
  /** Si es null, abre en modo Crear; si tiene reserva, abre en modo Editar */
  reserva: Reserva | null;
  existingReservas: Reserva[];
  onClose: () => void;
  onSave: (data: ReservaInput, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const ESTADOS: {
  value: EstadoReserva;
  label: string;
  dot: string;
  active: string;
}[] = [
  {
    value: 'Pendiente',
    label: 'Pendiente',
    dot: 'bg-amber-500',
    active: 'border-amber-500 bg-amber-100 text-amber-950',
  },
  {
    value: 'Confirmada',
    label: 'Confirmada',
    dot: 'bg-emerald-800',
    active: 'border-emerald-800 bg-emerald-50 text-emerald-950',
  },
  {
    value: 'Bloqueada',
    label: 'Bloqueada',
    dot: 'bg-stone-500',
    active: 'border-stone-500 bg-stone-200 text-stone-900',
  },
];

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9 && digits.startsWith('9')) {
    return `56${digits}`;
  }
  return digits;
}

function formatReadableDate(iso: string): string {
  if (!iso) return '';
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return iso;
  return format(parsed, "EEE d 'de' MMM yyyy", { locale: es });
}

export function ReservaFormModal({
  reserva,
  existingReservas,
  onClose,
  onSave,
  onDelete,
}: ReservaFormModalProps) {
  const isEditing = reserva !== null;

  const [habitacion, setHabitacion] = useState<HabitacionId>(
    reserva?.habitacion ?? 'Habitacion-1'
  );
  const [estado, setEstado] = useState<EstadoReserva>(
    reserva?.estado ?? 'Pendiente'
  );
  const [huesped, setHuesped] = useState<string>(reserva?.huesped ?? '');
  const [checkIn, setCheckIn] = useState<string>(
    reserva?.checkIn ?? format(new Date(), 'yyyy-MM-dd')
  );
  const [checkOut, setCheckOut] = useState<string>(
    reserva?.checkOut ?? format(addDays(new Date(), 1), 'yyyy-MM-dd')
  );
  const [cantidadPersonas, setCantidadPersonas] = useState<number>(
    reserva?.cantidadPersonas ?? 2
  );
  const [telefono, setTelefono] = useState<string>(reserva?.telefono ?? '');
  const [notas, setNotas] = useState<string>(reserva?.notas ?? '');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isBusy = isSubmitting || isDeleting;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBusy, onClose]);

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 0;
    return differenceInCalendarDays(parseISO(checkOut), parseISO(checkIn));
  }, [checkIn, checkOut]);

  const dateError = useMemo(() => {
    if (!checkIn || !checkOut) {
      return 'Debes seleccionar fecha de entrada y salida.';
    }
    if (checkOut <= checkIn) {
      return 'La fecha de salida (check-out) debe ser posterior a la entrada (check-in).';
    }
    return null;
  }, [checkIn, checkOut]);

  const overlappingReserva = useMemo(() => {
    if (dateError || !checkIn || !checkOut) return null;
    return (
      existingReservas.find((item) => {
        if (item.habitacion !== habitacion) return false;
        if (reserva && item.id === reserva.id) return false;
        return checkIn < item.checkOut && checkOut > item.checkIn;
      }) ?? null
    );
  }, [dateError, checkIn, checkOut, existingReservas, habitacion, reserva]);

  const guestRequiredError =
    estado !== 'Bloqueada' && huesped.trim().length === 0;

  const peopleError =
    estado !== 'Bloqueada' &&
    (!Number.isFinite(cantidadPersonas) || cantidadPersonas < 1);

  const canSubmit = !dateError && !guestRequiredError && !peopleError && !isBusy;

  const whatsappUrl = useMemo(() => {
    if (!isEditing || estado === 'Bloqueada') return null;

    const roomInfo = HABITACIONES.find((h) => h.id === habitacion);
    const roomLabel = roomInfo ? roomInfo.nombre : habitacion;
    const guestLabel = huesped.trim() || 'huésped';
    const checkInLabel = formatReadableDate(checkIn);
    const checkOutLabel = formatReadableDate(checkOut);
    const nightsLabel =
      nights > 0 ? ` (${nights} ${nights === 1 ? 'noche' : 'noches'})` : '';

    const lines = [
      `¡Hola ${guestLabel}! Te confirmamos tu reserva en *Casa-Huilo*:`,
      `• Habitación: ${roomLabel}`,
      `• Check-in: ${checkInLabel}`,
      `• Check-out: ${checkOutLabel}${nightsLabel}`,
    ];

    if (Number.isFinite(cantidadPersonas) && cantidadPersonas > 0) {
      lines.push(
        `• Personas: ${cantidadPersonas} ${
          cantidadPersonas === 1 ? 'persona' : 'personas'
        }`
      );
    }

    lines.push('', '¡Te esperamos!');

    const phoneDigits = normalizeWhatsAppPhone(telefono);
    const base = phoneDigits
      ? `https://wa.me/${phoneDigits}`
      : 'https://wa.me/';

    return `${base}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [
    isEditing,
    estado,
    habitacion,
    huesped,
    checkIn,
    checkOut,
    nights,
    cantidadPersonas,
    telefono,
  ]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const normalizedGuest =
        huesped.trim() ||
        (estado === 'Bloqueada' ? 'Bloqueo interno' : 'Sin nombre');

      await onSave(
        {
          habitacion,
          estado,
          huesped: normalizedGuest,
          checkIn,
          checkOut,
          ...(estado !== 'Bloqueada'
            ? { cantidadPersonas: Math.max(1, Math.floor(cantidadPersonas)) }
            : {}),
          ...(telefono.trim() ? { telefono: telefono.trim() } : {}),
          ...(notas.trim() ? { notas: notas.trim() } : {}),
        },
        reserva?.id
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No se pudo guardar la reserva.'
      );
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!reserva || !onDelete || isBusy) return;
    setSubmitError(null);
    setIsDeleting(true);

    try {
      await onDelete(reserva.id);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No se pudo eliminar la reserva.'
      );
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const inputBaseClass =
    'w-full min-h-12 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-stone-100 disabled:text-stone-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 backdrop-blur-xs md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserva-form-title"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-2xl md:max-h-[88vh] md:max-w-xl md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div
          className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-stone-300 md:hidden"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 md:px-6">
          <div>
            <h2
              id="reserva-form-title"
              className="text-xl font-bold text-stone-900"
            >
              {isEditing ? 'Editar Reserva' : 'Nueva Reserva'}
            </h2>
            <p className="mt-0.5 text-sm text-stone-500">
              {isEditing
                ? 'Modifica los datos, confirma por WhatsApp o elimina la reserva.'
                : 'Completa los datos para agendar en Casa-Huilo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Cerrar formulario"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit} noValidate>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 md:px-6">
            {submitError && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-900"
                role="alert"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-600" />
                <span>{submitError}</span>
              </div>
            )}

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950 transition hover:border-emerald-400 hover:bg-emerald-100/80 active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#25D366] text-white shadow-xs"
                    aria-hidden="true"
                  >
                    <MessageCircle size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug md:text-base">
                      Enviar confirmación por WhatsApp
                    </p>
                    <p className="truncate text-xs text-emerald-800 md:text-sm">
                      {telefono.trim()
                        ? `Abrir chat con ${telefono.trim()}`
                        : 'Sin teléfono guardado · elegirás el contacto en WhatsApp'}
                    </p>
                  </div>
                </div>
                <ExternalLink
                  size={18}
                  className="shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              </a>
            )}

            {/* Habitación y Cantidad de personas */}
            <div
              className={
                estado !== 'Bloqueada'
                  ? 'grid grid-cols-1 gap-4 sm:grid-cols-2'
                  : undefined
              }
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reserva-habitacion"
                  className="text-sm font-semibold text-stone-800"
                >
                  Habitación
                </label>
                <select
                  id="reserva-habitacion"
                  className={`${inputBaseClass} cursor-pointer`}
                  value={habitacion}
                  onChange={(e) => setHabitacion(e.target.value as HabitacionId)}
                  disabled={isBusy}
                >
                  {HABITACIONES.map((hab) => (
                    <option key={hab.id} value={hab.id}>
                      {hab.nombre} ({hab.id})
                    </option>
                  ))}
                </select>
              </div>

              {estado !== 'Bloqueada' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reserva-personas"
                    className="text-sm font-semibold text-stone-800"
                  >
                    Cantidad de personas{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <div className="grid min-h-12 grid-cols-[48px_1fr_48px] items-center overflow-hidden rounded-xl border border-stone-300 bg-white focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/20">
                    <button
                      type="button"
                      onClick={() =>
                        setCantidadPersonas((prev) => Math.max(1, prev - 1))
                      }
                      disabled={isBusy || cantidadPersonas <= 1}
                      aria-label="Disminuir cantidad de personas"
                      className="grid h-full place-items-center bg-stone-50 text-stone-800 transition hover:bg-emerald-50 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      <Minus size={18} />
                    </button>
                    <div className="flex items-center justify-center gap-2 px-2 text-emerald-800">
                      <Users size={18} aria-hidden="true" />
                      <input
                        id="reserva-personas"
                        type="number"
                        min={1}
                        max={20}
                        className="w-10 border-0 bg-transparent text-center text-base font-bold text-stone-900 focus:outline-none"
                        value={cantidadPersonas}
                        onChange={(e) => {
                          const parsed = Number.parseInt(e.target.value, 10);
                          setCantidadPersonas(
                            Number.isFinite(parsed)
                              ? Math.max(1, Math.min(20, parsed))
                              : 1
                          );
                        }}
                        disabled={isBusy}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCantidadPersonas((prev) => Math.min(20, prev + 1))
                      }
                      disabled={isBusy || cantidadPersonas >= 20}
                      aria-label="Aumentar cantidad de personas"
                      className="grid h-full place-items-center bg-stone-50 text-stone-800 transition hover:bg-emerald-50 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Estado */}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-stone-800">
                Estado
              </span>
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Estado de la reserva"
              >
                {ESTADOS.map((item) => {
                  const isActive = estado === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      disabled={isBusy}
                      onClick={() => setEstado(item.value)}
                      className={[
                        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-2 text-sm font-bold transition cursor-pointer disabled:opacity-60',
                        isActive
                          ? item.active
                          : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50',
                      ].join(' ')}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${item.dot}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Huésped */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="reserva-huesped"
                className="text-sm font-semibold text-stone-800"
              >
                {estado === 'Bloqueada'
                  ? 'Motivo del bloqueo'
                  : 'Nombre del huésped'}
                {estado !== 'Bloqueada' && (
                  <span className="text-red-600" aria-hidden="true">
                    {' '}
                    *
                  </span>
                )}
              </label>
              <input
                id="reserva-huesped"
                type="text"
                className={inputBaseClass}
                value={huesped}
                onChange={(e) => setHuesped(e.target.value)}
                placeholder={
                  estado === 'Bloqueada'
                    ? 'Ej: Mantención calefacción'
                    : 'Ej: Camila Rojas'
                }
                disabled={isBusy}
                required={estado !== 'Bloqueada'}
                autoFocus={!isEditing}
              />
            </div>

            {/* Check-in / Check-out */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reserva-checkin"
                  className="text-sm font-semibold text-stone-800"
                >
                  Check-in <span className="text-red-600">*</span>
                </label>
                <input
                  id="reserva-checkin"
                  type="date"
                  className={`${inputBaseClass} ${
                    dateError
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-600/20'
                      : ''
                  }`}
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  disabled={isBusy}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reserva-checkout"
                  className="text-sm font-semibold text-stone-800"
                >
                  Check-out <span className="text-red-600">*</span>
                </label>
                <input
                  id="reserva-checkout"
                  type="date"
                  className={`${inputBaseClass} ${
                    dateError
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-600/20'
                      : ''
                  }`}
                  value={checkOut}
                  min={checkIn || undefined}
                  onChange={(e) => setCheckOut(e.target.value)}
                  disabled={isBusy}
                  required
                />
              </div>
            </div>

            {dateError ? (
              <p className="-mt-1 text-sm font-semibold text-red-700" role="alert">
                {dateError}
              </p>
            ) : (
              <div className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-medium text-emerald-900 border border-emerald-200">
                <Calendar size={16} className="text-emerald-800" aria-hidden="true" />
                <span>
                  Estadía de{' '}
                  <strong>
                    {nights} {nights === 1 ? 'noche' : 'noches'}
                  </strong>
                </span>
              </div>
            )}

            {overlappingReserva && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm text-amber-950"
                role="status"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
                <span>
                  Se solapa con <strong>{overlappingReserva.huesped}</strong> (
                  {overlappingReserva.checkIn} → {overlappingReserva.checkOut}).
                </span>
              </div>
            )}

            {/* Teléfono */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="reserva-telefono"
                className="text-sm font-semibold text-stone-800"
              >
                Teléfono{' '}
                <span className="font-normal text-stone-500">(opcional)</span>
              </label>
              <input
                id="reserva-telefono"
                type="tel"
                className={inputBaseClass}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: +56 9 8412 3301"
                disabled={isBusy}
              />
            </div>

            {/* Notas */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="reserva-notas"
                className="text-sm font-semibold text-stone-800"
              >
                Notas{' '}
                <span className="font-normal text-stone-500">(opcional)</span>
              </label>
              <textarea
                id="reserva-notas"
                className={`${inputBaseClass} min-h-24 resize-y leading-relaxed`}
                rows={3}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Hora estimada de llegada, abono, requerimientos..."
                disabled={isBusy}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-5 py-4 md:px-6">
            {isEditing && onDelete ? (
              confirmingDelete ? (
                <div className="flex w-full flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-bold text-red-900 md:text-base">
                    ¿Eliminar esta reserva?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={isBusy}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:opacity-60 cursor-pointer"
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmDelete()}
                      disabled={isBusy}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                    >
                      {isDeleting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Eliminando...</span>
                        </>
                      ) : (
                        <span>Sí, eliminar</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    disabled={isBusy}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-50 disabled:opacity-60 cursor-pointer md:h-12"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                    <span>Eliminar</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isBusy}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:opacity-60 cursor-pointer md:h-12 md:text-base"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer md:h-12 md:text-base"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <span>Guardar cambios</span>
                      )}
                    </button>
                  </div>
                </>
              )
            ) : (
              <div className="flex w-full items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isBusy}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:opacity-60 cursor-pointer md:h-12 md:text-base"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer md:h-12 md:text-base"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>Creando...</span>
                    </>
                  ) : (
                    <span>Crear Reserva</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
