'use client';

import api, { errorMessage } from '@/lib/api';
import { useAlerts } from '@/contexts/AlertContext';
import { useInFlight } from '@/hooks/useInFlight';
import { useLiveData } from '@/hooks/useLiveData';
import { COURSE_LIST_EVENTS } from '@/lib/realtime/events';
import type { AssignableCourse, CourseHolder } from './assignment';

async function fetchCourses(): Promise<AssignableCourse[]> {
  const { data } = await api.get<AssignableCourse[]>('/courses');
  return Array.isArray(data) ? data : [];
}

/** Cursos de la sede, al día con lo que otros administradores crean, asignan o borran, y su responsable. */
export function useCourseDirectory() {
  const { notify } = useAlerts();
  const {
    data: courses,
    error,
    retry,
    update,
  } = useLiveData(fetchCourses, 'No se pudieron cargar los cursos.', COURSE_LIST_EVENTS);
  const changing = useInFlight<string>();

  /** Pone el curso a cargo de otra persona; un segundo clic mientras tanto no lanza otra petición. */
  const changeHolder = (courseGuid: string, holder: CourseHolder, successMessage: string) =>
    changing.run(courseGuid, async () => {
      try {
        await api.post(`/courses/${encodeURIComponent(courseGuid)}/assign`, { teacherGuid: holder.guid });
        update((current) =>
          current.map((course) =>
            course.guid === courseGuid ? { ...course, teacherGuid: holder.guid, teacher: holder } : course,
          ),
        );
        notify.success(successMessage);
      } catch (failure) {
        notify.error('No se pudo cambiar el responsable', errorMessage(failure));
      }
    });

  return { courses, error, retry, changeHolder, isChangingHolder: changing.has };
}
