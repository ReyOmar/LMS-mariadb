'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, type LucideIcon } from 'lucide-react';
import { useConfig } from '@/contexts/ConfigContext';
import { fileUrlFor } from '@/lib/api';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

/**
 * Marco de las pantallas de acceso (entrar, recuperar y crear la contraseña): el fondo de la sede,
 * o los degradados de serie, y la tarjeta centrada. Es uno para las tres: el trámite se ve igual de
 * principio a fin.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  const { config } = useConfig();
  const backgroundUrl = fileUrlFor(config?.loginBackgroundUrl);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4 relative overflow-hidden">
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      {backgroundUrl ? (
        <img src={backgroundUrl} alt="" className="absolute inset-0 w-full h-full object-cover z-0" />
      ) : (
        <>
          <div className="absolute top-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-primary/20 blur-[100px] z-0" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-secondary/30 blur-[100px] z-0" />
        </>
      )}
      <div className="w-full max-w-md bg-card border border-border/50 rounded-3xl shadow-xl p-6 sm:p-8 relative z-10 backdrop-blur-sm">
        {children}
      </div>
    </div>
  );
}

/** Encabezado de la tarjeta de acceso: el logotipo de la sede o un icono, el título y una frase. */
export function AuthHeading({
  icon: Icon,
  logoUrl = null,
  title,
  description,
  titleId,
  titleAs: Title = 'h1',
}: {
  icon?: LucideIcon;
  /** En lugar del icono, cuando la sede tiene el suyo. */
  logoUrl?: string | null;
  title: string;
  description: string;
  titleId?: string;
  /** Dentro de una ventana el título es `h2`: la página ya tiene el suyo. */
  titleAs?: 'h1' | 'h2';
}) {
  return (
    <div className="flex flex-col items-center text-center gap-4 mb-7">
      {logoUrl ? (
        <img src={logoUrl} alt="" className="max-h-20 max-w-[200px] object-contain" />
      ) : (
        Icon && (
          <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
            <Icon className="h-7 w-7 text-primary" />
          </div>
        )
      )}
      <div>
        <Title id={titleId} className="text-2xl font-bold tracking-tight">
          {title}
        </Title>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

/** Tarjeta de las pantallas de recuperación y creación de contraseña: la misma que la de entrar. */
export function AuthCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <AuthFrame>
      <AuthHeading icon={icon} title={title} description={subtitle} />
      {children}
    </AuthFrame>
  );
}

/** Lo que se ve cuando la petición salió bien, con su forma de continuar. */
export function AuthDone({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="text-center animate-in fade-in duration-300">
      <div className="w-16 h-16 bg-emerald-500/10 rounded-full mx-auto flex items-center justify-center mb-4">
        <CheckCircle className="h-8 w-8 text-emerald-500" />
      </div>
      <h2 className="text-lg font-bold mb-2">{title}</h2>
      {children}
    </div>
  );
}

const BACK_TO_SIGN_IN =
  'inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground';

/** Vuelve al acceso: a su página o, con `onClick`, a su vista dentro del mismo panel. */
export function BackToSignIn({ onClick }: { onClick?: () => void }) {
  const content = (
    <>
      <ArrowLeft className="h-3.5 w-3.5" /> Volver al inicio de sesión
    </>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className={BACK_TO_SIGN_IN}>
      {content}
    </button>
  ) : (
    <Link href="/login" className={BACK_TO_SIGN_IN}>
      {content}
    </Link>
  );
}
