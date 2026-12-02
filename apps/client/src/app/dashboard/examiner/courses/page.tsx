'use client';

import { BookOpen, Presentation } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PageLoader } from '@/components/ui/PageLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadFailed } from '@/components/ui/LoadFailed';
import { CourseCatalog } from '@/components/features/CourseCatalog';
import { useCourseCatalog } from '@/app/dashboard/course-builder/useCourseCatalog';
import { builderUrl } from '@/app/dashboard/course-builder/components/paths';

/**
 * Mis asignaciones: los cursos que el examinador supervisa; cada uno se abre en el constructor. La API
 * sólo le devuelve los suyos, así que el catálogo es el mismo que el del constructor.
 */
export default function ExaminerCoursesPage() {
  const router = useRouter();
  const catalog = useCourseCatalog();

  if (!catalog.courses) {
    return catalog.error ? (
      <LoadFailed message={catalog.error} onRetry={() => void catalog.retry()} />
    ) : (
      <PageLoader message="Cargando asignaciones..." />
    );
  }

  return (
    <div className="animate-fade-slide-in">
      <header className="mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
          <Presentation className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
          Mis asignaciones
        </h1>
        <p className="text-muted-foreground mt-1">Cursos que tienes asignados para supervisar y evaluar.</p>
      </header>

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
