'use client';

import { useCallback, useMemo } from 'react';
import api from '@/lib/api';
import { useLoaded } from '@/hooks/useLoaded';

interface SignatureSettings {
  /** URL firmada, porque la carpeta de firmas es reservada; al guardar se envía la clave. */
  signatureUrl: string | null;
  signatureName: string | null;
  signatureTitle: string | null;
  firstName: string;
  lastName: string;
}

export interface SignatureDraft {
  signatureName: string;
  signatureTitle: string;
  signatureUrl: string | null;
}

/** Un campo vacío quita el valor: la API lo guarda como `null`. */
function toRequest(changes: Partial<SignatureDraft>) {
  return Object.fromEntries(Object.entries(changes).map(([field, value]) => [field, value || null]));
}

async function fetchSignature(): Promise<SignatureSettings> {
  const { data } = await api.get<SignatureSettings>('/settings/signature');
  return data;
}

/** Firma del examinador en sesión: la guardada y cómo guardar sus cambios. */
export function useSignatureSettings() {
  const {
    data: settings,
    error,
    retry,
    update,
  } = useLoaded(fetchSignature, 'No se pudieron cargar los datos de firma.');

  const persist = useCallback(
    async (changes: Partial<SignatureDraft>) => {
      const { data } = await api.post<SignatureSettings>('/settings/signature', toRequest(changes));
      update(() => data);
    },
    [update],
  );

  const saved = useMemo<SignatureDraft | null>(
    () =>
      settings && {
        signatureName: settings.signatureName ?? '',
        signatureTitle: settings.signatureTitle ?? '',
        signatureUrl: settings.signatureUrl,
      },
    [settings],
  );

  return {
    saved,
    fullName: settings ? `${settings.firstName} ${settings.lastName}` : '',
    error,
    retry,
    persist,
  };
}
