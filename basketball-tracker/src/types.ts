export type Rol = 'jugador' | 'entrenador'

export interface Profile {
  id: string
  nombre: string
  rol: Rol
}

export interface Rutina {
  id: string
  usuario_id: string
  nombre: string
  descripcion: string
  created_at: string
}

export interface SerieRutina {
  id: string
  rutina_id: string
  zona: string
  tipo_tiro: string
  cantidad_intentos: number
  orden: number
}

export interface Sesion {
  id: string
  usuario_id: string
  rutina_id: string
  fecha: string
  rutinas?: { nombre: string }
}

export interface SerieEjecutada {
  id: string
  sesion_id: string
  zona: string
  tipo_tiro: string
  intentos: number
  encestadas: number
}

export const ZONAS = [
  'Media distancia - Esquina izquierda',
  'Media distancia - Esquina derecha',
  'Media distancia - Codo izquierdo',
  'Media distancia - Codo derecho',
  'Tiro libre',
  'Triple - Esquina izquierda',
  'Triple - 45° derecha',
  'Triple - 90° frontal',
  'Triple - 45° izquierda',
  'Triple - Esquina derecha',
] as const

export const TIPOS_TIRO = [
  'Estático',
  'Rompimiento derecha',
  'Rompimiento izquierda',
  'Triple',
  'Tiro Libre',
] as const
