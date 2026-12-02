'use client';

import { useState } from 'react';
import api, { errorMessage } from '@/lib/api';
import { useAlerts } from '@/contexts/AlertContext';
import { useInFlight } from '@/hooks/useInFlight';
import { useLoaded } from '@/hooks/useLoaded';
import type { EmailEvent, EmailTemplate } from '@/types/models';
import type { TemplateContent } from './components/useTemplateEditor';

function withTemplate(events: EmailEvent[], updated: EmailTemplate): EmailEvent[] {
  return events.map((event) => ({
    ...event,
    templates: event.templates.map((template) => (template.id === updated.id ? { ...template, ...updated } : template)),
  }));
}

async function fetchEvents(): Promise<EmailEvent[]> {
  const { data } = await api.get<EmailEvent[]>('/email-templates/events');
  return Array.isArray(data) ? data : [];
}

export function useEmailTemplates() {
  const { showAlert, notify } = useAlerts();
  const {
    data: events,
    error,
    retry,
    update: updateEvents,
  } = useLoaded(fetchEvents, 'No se pudieron cargar los eventos de correo.');
  const [saving, setSaving] = useState(false);
  const toggling = useInFlight<number>();

  const update = async (id: number, changes: Partial<EmailTemplate>) => {
    const { data } = await api.put<EmailTemplate>(`/email-templates/${id}`, changes);
    updateEvents((current) => withTemplate(current, data));
  };

  const toggleActive = (template: EmailTemplate) =>
    toggling.run(template.id, async () => {
      try {
        await update(template.id, { active: !template.active });
        notify.success(template.active ? 'Plantilla desactivada.' : 'Plantilla activada.');
      } catch (failure) {
        showAlert.error('No se pudo cambiar el estado de la plantilla', errorMessage(failure));
      }
    });

  /** Devuelve si se guardó, para cerrar el editor sólo entonces. */
  const saveTemplate = async (id: number, content: TemplateContent): Promise<boolean> => {
    setSaving(true);
    try {
      await update(id, content);
      notify.success('Plantilla guardada correctamente.');
      return true;
    } catch (failure) {
      showAlert.error('No se pudo guardar la plantilla', errorMessage(failure));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { events, error, retry, saving, isToggling: toggling.has, toggleActive, saveTemplate };
}
