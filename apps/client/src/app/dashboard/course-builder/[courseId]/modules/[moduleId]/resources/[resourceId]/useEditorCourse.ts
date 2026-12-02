'use client';

import { useCallback } from 'react';
import api from '@/lib/api';
import { useLoaded } from '@/hooks/useLoaded';
import type { Course } from '@/types/models';

/** El curso del recurso, con su estado y su temario, tal como lo ve quien lo gestiona. */
export function useEditorCourse(courseGuid: string) {
  const fetchCourse = useCallback(async () => {
    const { data } = await api.get<Course>(`/courses/${courseGuid}/manage`);
    return data;
  }, [courseGuid]);

  const { data: course, error, retry } = useLoaded(fetchCourse, 'No se pudo abrir el recurso.');
  return { course, error, retry };
}
