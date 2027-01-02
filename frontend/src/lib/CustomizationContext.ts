import { createContext, useContext } from 'react';
import { copyDefaults, voiceDefaults, type CopyField, type Customization } from './customization';

export const CustomizationContext = createContext<Customization>({});

export function useCustomization() {
  const settings = useContext(CustomizationContext);
  const copy = (key: CopyField) => settings.copy?.[key] ?? copyDefaults[key];
  return { settings, copy, voice: { ...voiceDefaults, ...settings.voice } };
}
