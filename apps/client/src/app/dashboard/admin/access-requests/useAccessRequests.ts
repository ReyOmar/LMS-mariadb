'use client';

import api, { errorMessage } from '@/lib/api';
import { useAlerts } from '@/contexts/AlertContext';
import { useRealtime } from '@/contexts/RealtimeContext';
import { useInFlight } from '@/hooks/useInFlight';
import { useLiveData } from '@/hooks/useLiveData';
import { USER_ROLE_LABEL } from '@/lib/labels';
import type { RealtimeEvent } from '@/lib/realtime/events';
import type { AccessRequest } from '@/types/models';

type Decision = 'approve' | 'reject';

const DECISION_NOTICE: Record<Decision, [title: string, message: string]> = {
  approve: ['Solicitud aprobada', 'La cuenta se creó y la persona recibirá un correo con su contraseña temporal.'],
  reject: ['Solicitud rechazada', 'La persona recibirá un correo con la decisión.'],
};

const EVENTS: readonly RealtimeEvent[] = ['request:new', 'request:resolved'];

async function fetchRequests(): Promise<AccessRequest[]> {
  const { data } = await api.get<AccessRequest[]>('/auth/access-requests');
  return Array.isArray(data) ? data : [];
}

export function useAccessRequests() {
  const { showAlert, showConfirmation } = useAlerts();
  const { publish } = useRealtime();
  const pending = useLiveData(fetchRequests, 'No se pudieron cargar las solicitudes.', EVENTS);
  const processing = useInFlight<number>();

  const resolve = (request: AccessRequest, decision: Decision, reason?: string) =>
    processing.run(request.id, async () => {
      try {
        await api.post(`/auth/access-requests/${request.id}/${decision}`, reason ? { reason } : {});
        pending.update((requests) => requests.filter((item) => item.id !== request.id));
        // El contador de la barra se pone al día ya, sin esperar al aviso del servidor.
        publish('request:resolved', { id: request.id });
        showAlert.success(...DECISION_NOTICE[decision]);
      } catch (failure) {
        showAlert.error('No se pudo procesar', errorMessage(failure));
      }
    });

  /** Aprobar crea la cuenta y envía la contraseña: no se deshace, así que se confirma. */
  const approve = async (request: AccessRequest) => {
    const confirmed = await showConfirmation(
      `¿Aprobar la solicitud de ${request.firstName} ${request.lastName}?`,
      `Se creará su cuenta de ${USER_ROLE_LABEL[request.requestedRole].toLowerCase()} y recibirá por correo una contraseña temporal.`,
      'Aprobar',
      'info',
    );
    if (confirmed) await resolve(request, 'approve');
  };

  return {
    requests: pending.data ?? [],
    loading: pending.loading,
    error: pending.error,
    retry: pending.retry,
    isProcessing: processing.has,
    approve,
    reject: (request: AccessRequest, reason: string) => resolve(request, 'reject', reason),
  };
}
