'use client';

import { useCallback } from 'react';
import api from '@/lib/api';
import { useDraft } from '@/hooks/useDraft';
import { useLoaded } from '@/hooks/useLoaded';
import { certificatePayload, type CertificateSettings } from './certificate';

async function fetchSettings(): Promise<CertificateSettings> {
  const { data } = await api.get<CertificateSettings>('/settings/certificates');
  return data;
}

export function useCertificateSettings() {
  const settings = useLoaded(fetchSettings, 'Inténtalo de nuevo más tarde.');
  const { update } = settings;

  const persist = useCallback(
    async (changes: Partial<CertificateSettings>) => {
      const { data } = await api.post<CertificateSettings>('/settings/certificates', certificatePayload(changes));
      update(() => data);
    },
    [update],
  );

  const draft = useDraft(settings.data, { persist, successMessage: 'Configuración de certificados actualizada.' });
  return { ...draft, loadError: settings.error, retry: settings.retry };
}
