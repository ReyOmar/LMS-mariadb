'use client';

import api from '@/lib/api';
import { useLiveData } from '@/hooks/useLiveData';
import { COURSE_LIST_EVENTS } from '@/lib/realtime/events';
import type { Course } from '@/types/models';

async function fetchCourses(): Promise<Course[]> {
  const { data } = await api.get<Course[]>('/courses');
  return data;
}

/** Cursos del catálogo del constructor; si una recarga falla se conservan los que ya se veían. */
export function useCourseCatalog() {
  const {
    data: courses,
    error,
    retry,
  } = useLiveData(fetchCourses, 'No se pudieron cargar los cursos.', COURSE_LIST_EVENTS);
  return { courses, error, retry };
}
