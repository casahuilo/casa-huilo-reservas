export type HabitacionId =
  | 'Habitacion-1'
  | 'Habitacion-2'
  | 'Habitacion-3'
  | 'Habitacion-4';

export type EstadoReserva = 'Pendiente' | 'Confirmada' | 'Bloqueada';

export interface HabitacionInfo {
  id: HabitacionId;
  nombre: string;
  codigoCorto: string;
}

export const HABITACIONES: HabitacionInfo[] = [
  { id: 'Habitacion-1', nombre: 'Habitación 1', codigoCorto: 'Hab. 1' },
  { id: 'Habitacion-2', nombre: 'Habitación 2', codigoCorto: 'Hab. 2' },
  { id: 'Habitacion-3', nombre: 'Habitación 3', codigoCorto: 'Hab. 3' },
  { id: 'Habitacion-4', nombre: 'Habitación 4', codigoCorto: 'Hab. 4' },
];

export interface Reserva {
  id: string;
  habitacion: HabitacionId;
  huesped: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  estado: EstadoReserva;
  cantidadPersonas?: number;
  telefono?: string;
  notas?: string;
}
