import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { Customization } from '../lib/customization';

export function usePublishedCustomization() {
  const [settings, setSettings] = useState<Customization>({});
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<Customization>('/api/v1/settings/customization', { signal: controller.signal })
      .then(setSettings)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return settings;
}
