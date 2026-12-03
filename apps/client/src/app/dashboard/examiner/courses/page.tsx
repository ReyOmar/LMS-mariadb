'use client';

import { BookOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AREA, PageHeading } from '@/components/ui/PageHeading';
import { PageLoader } from '@/components/ui/PageLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadFailed } from '@/components/ui/LoadFailed';
import { CourseCatalog } from '@/components/features/CourseCatalog';
import { useCourseCatalog } from '@/app/dashboard/course-builder/useCourseCatalog';
import { builderUrl } from '@/app/dashboard/course-builder/components/paths';

/**
 * Mis cursos: los que el examinador tiene asignados y supervisa; cada uno se abre en el constructor. La API
 * sólo le devuelve los suyos, así que el catálogo es el mismo que el del constructor.
 */
export default function ExaminerCoursesPage() {
  const router = useRouter();
  const catalog = useCourseCatalog();

  if (!catalog.courses) {
    return catalog.error ? (
      <LoadFailed message={catalog.error} onRetry={() => void catalog.retry()} />
    ) : (
      <PageLoader message="Cargando tus cursos..." />
    );
  }

  return (
    <div className="animate-fade-slide-in">
      <PageHeading
        eyebrow={AREA.evaluation}
        title="Mis cursos"
        lead="Los cursos que tienes asignados para supervisar y evaluar."
        className="mb-6 sm:mb-8"
      />

      {catalog.courses.length === 0 ? (
        <EmptyState
          className="bg-card border border-dashed border-border rounded-2xl"
          icon={<BookOpen className="h-10 w-10" />}
          title="No hay cursos asignados"
          description="Aún no tienes cursos asignados. Contacta con un administrador para que te asigne cursos para supervisar."
        />
      ) : (
        <CourseCatalog courses={catalog.courses} onOpen={(course) => router.push(builderUrl(course.guid))} />
      )}
    </div>
  );
}
