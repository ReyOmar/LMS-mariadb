'use client';

import { useRouter } from 'next/navigation';
import api, { errorMessage } from '@/lib/api';
import { useSession } from '@/contexts/SessionContext';
import { useAlerts } from '@/contexts/AlertContext';
import { useInFlight } from '@/hooks/useInFlight';
import { AREA, PageHeading } from '@/components/ui/PageHeading';
import { PageLoader } from '@/components/ui/PageLoader';
import { LoadFailed } from '@/components/ui/LoadFailed';
import { CourseCatalog } from '@/components/features/CourseCatalog';
import type { Course } from '@/types/models';
import { useCourseCatalog } from '../useCourseCatalog';
import { NoCourses } from './NoCourses';
import { builderUrl } from './paths';

/** Catálogo del administrador: abrir un curso o crear uno nuevo. */
export function CourseCatalogView() {
  const router = useRouter();
  const { user } = useSession();
  const { showAlert } = useAlerts();
  const catalog = useCourseCatalog();
  const creating = useInFlight<'course'>();

  const createCourse = () =>
    void creating.run('course', async () => {
      try {
        const { data } = await api.post<Course>('/courses', { title: 'Curso nuevo', teacherGuid: user?.guid });
        router.push(builderUrl(data.guid));
      } catch (error) {
        showAlert.error('No se pudo crear el curso', errorMessage(error));
      }
    });

  if (!catalog.courses) {
    return catalog.error ? (
      <LoadFailed message={catalog.error} onRetry={() => void catalog.retry()} />
    ) : (
      <PageLoader message="Cargando cursos..." />
    );
  }

  return (
    <div className="animate-in slide-in-from-bottom-4 duration-700">
      <PageHeading
        eyebrow={AREA.siteAdmin}
        title="Gestión de cursos"
        lead="Crea los cursos y organízalos en módulos y recursos."
        className="mb-6 sm:mb-8"
      />

      {catalog.courses.length === 0 ? (
        <NoCourses onCreate={createCourse} />
      ) : (
        <CourseCatalog
          courses={catalog.courses}
          onCreate={createCourse}
          onOpen={(course) => router.push(builderUrl(course.guid))}
        />
      )}
    </div>
  );
}
