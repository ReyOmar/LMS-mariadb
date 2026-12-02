'use client';

import api from '@/lib/api';
import { useLiveData } from '@/hooks/useLiveData';
import type { RealtimeEvent } from '@/lib/realtime/events';
import type { Certificate, Course, StudentMetrics } from '@/types/models';

/** Lo que cambia el tablero: calificaciones, matrículas, cambios de los cursos y certificados nuevos. */
const EVENTS: readonly RealtimeEvent[] = [
  'submission:graded',
  'enrollment:changed',
  'course:updated',
  'course:deleted',
  'course:maintenance',
  'certificate:new',
];

interface StudentDashboard {
  courses: Course[];
  metrics: StudentMetrics;
  /** El «último logro» del tablero. */
  latestCertificate: Certificate | null;
}

/** El certificado más reciente. */
function latestOf(certificates: Certificate[]): Certificate | null {
  return certificates.reduce<Certificate | null>(
    (latest, certificate) => (!latest || certificate.completedAt > latest.completedAt ? certificate : latest),
    null,
  );
}

async function fetchDashboard(): Promise<StudentDashboard> {
  // Cada curso trae ya su avance: no hace falta pedirlo curso a curso.
  const [courses, metrics, certificates] = await Promise.all([
    api.get<Course[]>('/courses'),
    api.get<StudentMetrics>('/students/metrics'),
    // El último logro es un detalle: si no carga, el resto del tablero sigue.
    api.get<Certificate[]>('/certificates').catch(() => ({ data: [] as Certificate[] })),
  ]);
  return {
    courses: Array.isArray(courses.data) ? courses.data : [],
    metrics: metrics.data,
    latestCertificate: latestOf(Array.isArray(certificates.data) ? certificates.data : []),
  };
}

/** Los cursos, las cifras y el último certificado del alumno, al día con lo que le afecta. */
export function useStudentDashboard() {
  return useLiveData(fetchDashboard, 'No se pudo cargar tu tablero.', EVENTS);
}
