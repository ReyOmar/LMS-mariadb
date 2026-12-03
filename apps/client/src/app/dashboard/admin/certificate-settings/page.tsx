'use client';

import { useConfig } from '@/contexts/ConfigContext';
import { AREA, PageHeading } from '@/components/ui/PageHeading';
import { PageLoader } from '@/components/ui/PageLoader';
import { LoadFailed } from '@/components/ui/LoadFailed';
import { UnsavedChangesBar } from '@/components/ui/UnsavedChangesBar';
import { useCertificateSettings } from './useCertificateSettings';
import { LegalTextSettings, TitleSettings } from './components/TextSettings';
import { ValiditySettings } from './components/ValiditySettings';
import { VisibleElements } from './components/VisibleElements';
import { PreviewSettings } from './components/PreviewSettings';

export default function CertificateSettingsPage() {
  const { config } = useConfig();
  const { draft, edit, save, hasChanges, saving, loadError, retry } = useCertificateSettings();

  if (loadError) return <LoadFailed message={loadError} onRetry={() => void retry()} />;
  if (!draft || !config) return <PageLoader message="Cargando configuración de certificados…" />;

  return (
    <div className="max-w-4xl xl:max-w-none mx-auto pb-28 animate-in fade-in duration-300">
      <PageHeading
        eyebrow={AREA.siteSettings}
        title="Certificados"
        lead="Personaliza el diseño y el contenido de los certificados en PDF de la sede."
        className="mb-8"
      />

      <div className="xl:grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start xl:gap-8">
        <div className="space-y-8">
          <TitleSettings settings={draft} onChange={edit} />
          <ValiditySettings
            months={draft.certValidityMonths}
            onChange={(months) => edit({ certValidityMonths: months })}
          />
          <LegalTextSettings settings={draft} onChange={edit} />
          <VisibleElements settings={draft} onChange={edit} />
        </div>
        {/* En el ordenador, al lado y fija al bajar: cada cambio se ve en el acto. En el teléfono, al final. */}
        <div className="mt-8 xl:mt-0 xl:sticky xl:top-[calc(var(--shell-header)+1.5rem)]">
          <PreviewSettings settings={draft} brand={config} />
        </div>
      </div>

      {hasChanges && <UnsavedChangesBar saving={saving} onSave={() => void save()} />}
    </div>
  );
}
