import { addDays, format, isValid, parseISO } from 'date-fns';
import {
  HABITACIONES,
  type EstadoReserva,
  type HabitacionId,
  type Reserva,
} from '../types/reserva';

const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL as
  | string
  | undefined;

type RawRecord = Record<string, unknown>;

function pickString(record: RawRecord, keys: string[]): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim() !== '') {
      return val.trim();
    }
    if (typeof val === 'number') {
      return String(val);
    }
  }
  return '';
}

function pickPositiveInt(record: RawRecord, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return Math.floor(val);
    }
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number.parseInt(val.trim(), 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return undefined;
}

function normalizeHabitacion(raw: string): HabitacionId | null {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '');

  const match = cleaned.match(/([1-4])$/);
  if (match) {
    const candidate = `Habitacion-${match[1]}` as HabitacionId;
    if (HABITACIONES.some((h) => h.id === candidate)) {
      return candidate;
    }
  }
  return null;
}

function normalizeEstado(raw: string): EstadoReserva {
  const value = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  if (
    value.includes('confirm') ||
    value.includes('pagad') ||
    value.includes('aprob')
  ) {
    return 'Confirmada';
  }
  if (
    value.includes('bloq') ||
    value.includes('block') ||
    value.includes('manten') ||
    value.includes('cerrad')
  ) {
    return 'Bloqueada';
  }
  return 'Pendiente';
}

function normalizeDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const trimmed = raw.trim();

  // YYYY-MM-DD or full ISO timestamp
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) {
    const parsed = parseISO(isoMatch[1]);
    return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : null;
  }

  // DD/MM/YYYY or DD-MM-YYYY (con o sin hora)
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s.*)?$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const parsed = parseISO(iso);
    return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : null;
  }

  const fallback = new Date(trimmed);
  return isValid(fallback) ? format(fallback, 'yyyy-MM-dd') : null;
}

function normalizeReserva(raw: RawRecord, index: number): Reserva | null {
  const habitacionRaw = pickString(raw, [
    'habitacion',
    'Habitacion',
    'habitación',
    'Habitación',
    'room',
    'Room',
  ]);
  const habitacion = normalizeHabitacion(habitacionRaw);
  if (!habitacion) return null;

  const checkIn = normalizeDate(
    raw.checkIn ??
      raw.check_in ??
      raw.checkin ??
      raw.CheckIn ??
      raw['Check-in'] ??
      raw['Check-In'] ??
      raw['Check In'] ??
      raw.fechaEntrada ??
      raw.fecha_entrada ??
      raw.entrada ??
      raw.Entrada ??
      raw.inicio ??
      raw.startDate
  );

  const checkOut = normalizeDate(
    raw.checkOut ??
      raw.check_out ??
      raw.checkout ??
      raw.CheckOut ??
      raw['Check-out'] ??
      raw['Check-Out'] ??
      raw['Check Out'] ??
      raw.fechaSalida ??
      raw.fecha_salida ??
      raw.salida ??
      raw.Salida ??
      raw.fin ??
      raw.endDate
  );

  if (!checkIn || !checkOut) return null;

  const estadoRaw = pickString(raw, [
    'estado',
    'Estado',
    'status',
    'Status',
  ]);
  const estado = normalizeEstado(estadoRaw);

  const huesped =
    pickString(raw, [
      'nombre_cliente',
      'nombreCliente',
      'Nombre Cliente',
      'Nombre_Cliente',
      'huesped',
      'Huesped',
      'huésped',
      'Huésped',
      'nombre',
      'Nombre',
      'cliente',
      'Cliente',
      'guest',
      'Guest',
    ]) || (estado === 'Bloqueada' ? 'Bloqueo interno' : 'Sin nombre');

  const id =
    pickString(raw, [
      'id_reserva',
      'ID_Reserva',
      'idReserva',
      'reservaId',
      'id',
      'ID',
      'Id',
      'codigo',
    ]) || `res-${habitacion}-${checkIn}-${index}`;

  const telefono = pickString(raw, ['telefono', 'Telefono', 'teléfono', 'phone']);
  const notas = pickString(raw, [
    'notas',
    'Notas',
    'observaciones',
    'Observaciones',
    'comentarios',
    'notes',
  ]);
  const cantidadPersonas = pickPositiveInt(raw, [
    'cantidad_personas',
    'cantidadPersonas',
    'personas',
    'Personas',
    'huespedes',
    'huéspedes',
    'pax',
    'guests',
    'cantidad',
  ]);

  return {
    id,
    habitacion,
    huesped,
    checkIn,
    checkOut,
    estado,
    ...(cantidadPersonas ? { cantidadPersonas } : {}),
    ...(telefono ? { telefono } : {}),
    ...(notas ? { notas } : {}),
  };
}

function extractRecords(payload: unknown): RawRecord[] {
  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is RawRecord => typeof item === 'object' && item !== null
    );
  }
  if (typeof payload === 'object' && payload !== null) {
    const obj = payload as Record<string, unknown>;
    const nested = obj.reservas ?? obj.data ?? obj.items ?? obj.rows ?? obj.result;
    if (Array.isArray(nested)) {
      return nested.filter(
        (item): item is RawRecord => typeof item === 'object' && item !== null
      );
    }
    // Soporta formato agrupado por habitación: { reservas: { "Habitacion-1": [...], ... } }
    if (typeof nested === 'object' && nested !== null) {
      const flattened: RawRecord[] = [];
      for (const [roomKey, value] of Object.entries(
        nested as Record<string, unknown>
      )) {
        if (!Array.isArray(value)) continue;
        for (const item of value) {
          if (typeof item === 'object' && item !== null) {
            const record = item as RawRecord;
            const hasRoom = Boolean(
              pickString(record, [
                'habitacion',
                'Habitacion',
                'habitación',
                'Habitación',
                'room',
                'Room',
              ])
            );
            flattened.push(
              hasRoom ? record : { ...record, habitacion: roomKey }
            );
          }
        }
      }
      return flattened;
    }
  }
  return [];
}

export function isAppsScriptConfigured(): boolean {
  return Boolean(APPS_SCRIPT_URL && APPS_SCRIPT_URL.trim().length > 0);
}

export async function fetchReservas(signal?: AbortSignal): Promise<Reserva[]> {
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_URL.trim()) {
    throw new Error(
      'No se encontró VITE_APPS_SCRIPT_URL en las variables de entorno.'
    );
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Error al consultar Apps Script (HTTP ${response.status}).`);
  }

  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'La respuesta del Apps Script no es un JSON válido. Verifica que el despliegue sea público y retorne JSON.'
    );
  }

  const records = extractRecords(json);
  return records
    .map((record, index) => normalizeReserva(record, index))
    .filter((item): item is Reserva => item !== null);
}

export type ReservaInput = Omit<Reserva, 'id'>;

async function postToAppsScript(
  payload: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_URL.trim()) {
    throw new Error(
      'No se encontró VITE_APPS_SCRIPT_URL en las variables de entorno.'
    );
  }

  // text/plain evita el preflight CORS OPTIONS que Google Apps Script no soporta
  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    redirect: 'follow',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Error en Apps Script (HTTP ${response.status}).`);
  }

  const text = await response.text();
  if (!text.trim()) return null;

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed.ok === false || parsed.status === 'error' || parsed.error) {
      const msg =
        typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.message === 'string'
            ? parsed.message
            : 'Apps Script rechazó la operación.';
      throw new Error(msg);
    }
    return parsed;
  } catch (err) {
    if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
      throw err;
    }
    return null;
  }
}

export async function createReserva(input: ReservaInput): Promise<Reserva> {
  const result = await postToAppsScript({
    action: 'create',
    habitacion: input.habitacion,
    nombre_cliente: input.huesped,
    nombreCliente: input.huesped,
    nombre: input.huesped,
    huesped: input.huesped,
    check_in: input.checkIn,
    check_out: input.checkOut,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    estado: input.estado,
    cantidad_personas: input.cantidadPersonas ?? '',
    personas: input.cantidadPersonas ?? '',
    telefono: input.telefono ?? '',
    notas: input.notas ?? '',
  });

  const nested =
    result && typeof result.data === 'object' && result.data !== null
      ? (result.data as RawRecord)
      : result && typeof result.reserva === 'object' && result.reserva !== null
        ? (result.reserva as RawRecord)
        : null;

  const returnedId =
    (result &&
      pickString(result, ['id_reserva', 'ID_Reserva', 'idReserva', 'id'])) ||
    (nested &&
      pickString(nested, ['id_reserva', 'ID_Reserva', 'idReserva', 'id'])) ||
    `res-${Date.now()}`;

  return {
    id: returnedId,
    ...input,
  };
}

export async function updateReserva(reserva: Reserva): Promise<Reserva> {
  await postToAppsScript({
    action: 'update',
    id_reserva: reserva.id,
    id: reserva.id,
    habitacion: reserva.habitacion,
    nombre_cliente: reserva.huesped,
    nombreCliente: reserva.huesped,
    nombre: reserva.huesped,
    huesped: reserva.huesped,
    check_in: reserva.checkIn,
    check_out: reserva.checkOut,
    checkIn: reserva.checkIn,
    checkOut: reserva.checkOut,
    estado: reserva.estado,
    cantidad_personas: reserva.cantidadPersonas ?? '',
    personas: reserva.cantidadPersonas ?? '',
    telefono: reserva.telefono ?? '',
    notas: reserva.notas ?? '',
  });

  return reserva;
}

export async function deleteReserva(id: string): Promise<void> {
  await postToAppsScript({
    action: 'delete',
    id_reserva: id,
    id,
  });
}

export function createDemoReservas(baseDate: Date = new Date()): Reserva[] {
  const d = (offset: number) => format(addDays(baseDate, offset), 'yyyy-MM-dd');
  return [
    {
      id: 'demo-1',
      habitacion: 'Habitacion-1',
      huesped: 'Camila Rojas',
      checkIn: d(-1),
      checkOut: d(2),
      estado: 'Confirmada',
      cantidadPersonas: 2,
      telefono: '+56 9 8412 3301',
      notas: 'Llegada estimada 16:00 hrs.',
    },
    {
      id: 'demo-2',
      habitacion: 'Habitacion-1',
      huesped: 'Martín Silva',
      checkIn: d(5),
      checkOut: d(9),
      estado: 'Pendiente',
      cantidadPersonas: 3,
      notas: 'Pendiente de transferencia de abono.',
    },
    {
      id: 'demo-3',
      habitacion: 'Habitacion-2',
      huesped: 'Familia Fuentes',
      checkIn: d(1),
      checkOut: d(6),
      estado: 'Confirmada',
      cantidadPersonas: 4,
      telefono: '+56 9 7120 9944',
      notas: 'Solicitan cuna adicional.',
    },
    {
      id: 'demo-4',
      habitacion: 'Habitacion-3',
      huesped: 'Mantención calefacción',
      checkIn: d(2),
      checkOut: d(4),
      estado: 'Bloqueada',
      notas: 'Revisión técnica programada.',
    },
    {
      id: 'demo-5',
      habitacion: 'Habitacion-3',
      huesped: 'Valentina Pérez',
      checkIn: d(7),
      checkOut: d(11),
      estado: 'Confirmada',
      cantidadPersonas: 2,
    },
    {
      id: 'demo-6',
      habitacion: 'Habitacion-4',
      huesped: 'Diego Morales',
      checkIn: d(0),
      checkOut: d(3),
      estado: 'Pendiente',
      cantidadPersonas: 1,
      notas: 'Confirmar hora de check-in por WhatsApp.',
    },
    {
      id: 'demo-7',
      habitacion: 'Habitacion-4',
      huesped: 'Sofía Herrera',
      checkIn: d(10),
      checkOut: d(15),
      estado: 'Confirmada',
      cantidadPersonas: 2,
    },
  ];
}
