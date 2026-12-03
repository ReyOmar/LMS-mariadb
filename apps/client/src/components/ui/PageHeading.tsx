import type { ReactNode } from 'react';

/** La línea de contexto de cada pantalla: el área del campus a la que pertenece. */
export const AREA = {
  learning: 'Área de aprendizaje',
  evaluation: 'Área de evaluación',
  siteAdmin: 'Administración de la sede',
  siteSettings: 'Configuración de la sede',
  communication: 'Comunicación',
} as const;

/**
 * Encabezado grande de cada pantalla: una línea de contexto (el área: aprendizaje, evaluación,
 * administración…), el título y una frase que explica la pantalla. Los tableros «Hoy» llevan el
 * suyo, con el saludo. Si la pantalla tiene una acción principal, va a la derecha; en el teléfono,
 * debajo.
 */
export function PageHeading({
  eyebrow,
  title,
  lead,
  action,
  className = '',
}: {
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  /** El espacio hasta lo siguiente, cuando lo pone el encabezado y no el bloque de debajo. */
  className?: string;
}) {
  return (
    <header
      className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-slide-in ${className}`}
    >
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">{eyebrow}</p>
        <h1 className="mt-2 text-[2rem] font-extrabold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-[2.75rem]">
          {title}
        </h1>
        {lead && (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg [&_b]:font-semibold [&_b]:text-foreground">
            {lead}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
