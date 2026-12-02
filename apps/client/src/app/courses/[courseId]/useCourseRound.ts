'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import api from '@/lib/api';
import { useRealtimeEvent, useRealtimeReconnect } from '@/contexts/RealtimeContext';
import type { Certificate, Course } from '@/types/models';
import { INITIAL_ROUND, roundReducer, shouldAskRound } from './components/course-round';

/** Pausa entre cerrar el resultado del cuestionario que terminó el curso y la felicitación. */
const CELEBRATION_DELAY_MS = 1000;

/**
 * El certificado que cerró la vuelta actual, o `null` si sigue en curso o no se pudo saber. Lo dice la
 * matrícula (`completedAt`): un certificado de una vuelta anterior no cierra el curso que se repite.
 *
 * @param completedAt Lo que dijo la ficha del curso al abrirlo; sin él, se pregunta.
 */
async function closedRound(
  courseGuid: string,
  completedAt?: string | null,
): Promise<{ certificateGuid: string | null } | null> {
  try {
    const finished =
      completedAt !== undefined
        ? completedAt
        : (await api.get<Course[]>('/courses')).data.find((course) => course.guid === courseGuid)?.completedAt;
    if (!finished) return null;

    // Llegan del más reciente al más antiguo: el primero de este curso es el de esta vuelta.
    const { data: certificates } = await api.get<Certificate[]>('/certificates');
    return { certificateGuid: certificates.find((certificate) => certificate.courseGuid === courseGuid)?.guid ?? null };
  } catch {
    return null;
  }
}

interface RoundSignals {
  /**
   * Cuándo terminó la vuelta, según la ficha del curso con que se abrió: con ella, abrir un curso
   * sin terminar no pide nada más. Sin definir si la ficha no lo dice.
   */
  completedAt?: string | null;
  /** Todo está completado: el servidor pudo cerrar ya la vuelta. `null` mientras carga el avance. */
  pathCompleted: boolean | null;
  /** El alumno hizo todo lo suyo y sólo faltan notas. */
  onlyAwaitingGrades: boolean;
  /** La felicitación no tapa el resultado del cuestionario que acaba de terminar. */
  quizInProgress: boolean;
}

/** En qué punto está la vuelta del alumno (ver `course-round.ts`) y el certificado que la cerró. */
export function useCourseRound(
  courseGuid: string,
  { completedAt, pathCompleted, onlyAwaitingGrades, quizInProgress }: RoundSignals,
) {
  const [round, dispatch] = useReducer(roundReducer, INITIAL_ROUND);
  const [certificateGuid, setCertificateGuid] = useState<string | null>(null);

  /** @param known Lo que ya se sabe de la vuelta; sin él, se pregunta al servidor. */
  const checkRound = useCallback(
    async (known?: string | null) => {
      const closed = await closedRound(courseGuid, known);
      if (closed?.certificateGuid) setCertificateGuid(closed.certificateGuid);
      dispatch({ type: 'checked', finished: closed !== null });
    },
    [courseGuid],
  );

  // Al abrir el curso vale lo que trae su ficha; después, la vuelta pudo cerrarse y se pregunta.
  const asked = useRef(false);
  useEffect(() => {
    if (pathCompleted === null) return;
    const opening = !asked.current;
    if (shouldAskRound(opening, pathCompleted)) void checkRound(opening ? completedAt : undefined);
    asked.current = true;
  }, [pathCompleted, completedAt, checkRound]);

  useRealtimeEvent('certificate:new', (data) => {
    const certificate = data as { guid?: string; courseGuid?: string };
    if (certificate.courseGuid !== courseGuid) return;
    if (certificate.guid) setCertificateGuid(certificate.guid);
    dispatch({ type: 'certificate-issued' });
  });
  // El certificado pudo llegar mientras el tiempo real estaba cortado.
  useRealtimeReconnect(() => void checkRound());

  useEffect(() => {
    if (round.stage !== 'celebration-pending' || quizInProgress) return;
    const timer = setTimeout(() => dispatch({ type: 'celebrate' }), CELEBRATION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [round.stage, quizInProgress]);

  useEffect(() => {
    dispatch({ type: onlyAwaitingGrades ? 'awaiting-grades' : 'grade-arrived' });
  }, [onlyAwaitingGrades, round.stage]);

  return {
    stage: round.stage,
    ungradedNoticeOpen: round.ungradedNotice === 'open',
    /** Lleva a la ficha del certificado de este curso en cuanto se conoce. */
    certificatesUrl: `/dashboard/student/certificates${certificateGuid ? `?open=${certificateGuid}` : ''}`,
    review: () => dispatch({ type: 'review' }),
    acknowledgeUngraded: () => dispatch({ type: 'acknowledge-ungraded' }),
  };
}
