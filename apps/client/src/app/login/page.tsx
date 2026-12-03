'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { isLogoutReason, loginUrl, safeNextPath } from '@/lib/api';
import { isCountry } from '@/lib/country';
import { useCountry } from '@/contexts/CountryContext';
import { AuthFrame } from '@/components/layout/AuthCard';
import { AccessPanel } from '@/components/access/AccessPanel';
import LoginLoading from './loading';

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginLoading />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const params = useSearchParams();
  const { ready: countryReady, selectCountry } = useCountry();

  /** Página a la que volver tras entrar, como la de un enlace de correo abierto sin sesión. */
  const [next] = useState(() => safeNextPath(params?.get('next')));
  /** Por qué se llegó aquí al cerrarse la sesión: se explica antes de volver a pedir las credenciales. */
  const [logoutReason] = useState(() => {
    const reason = params?.get('reason');
    return isLogoutReason(reason) ? reason : null;
  });

  // La sede del enlace de bienvenida se aplica, y ella y el motivo de la salida se quitan de la
  // URL para que al recargar no vuelva a salir el mismo aviso.
  useEffect(() => {
    if (!countryReady) return;
    const site = params?.get('sede');
    if (!isLogoutReason(params?.get('reason')) && !isCountry(site)) return;

    if (isCountry(site)) selectCountry(site);
    window.history.replaceState({}, '', loginUrl(undefined, next));
  }, [params, countryReady, selectCountry, next]);

  if (!countryReady) return <LoginLoading />;

  return (
    <AuthFrame>
      <AccessPanel destination={next ?? '/dashboard'} logoutReason={logoutReason} />
    </AuthFrame>
  );
}
