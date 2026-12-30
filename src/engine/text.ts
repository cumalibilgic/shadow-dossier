import type { Lang, Scenario, SettingValue, Text } from './types';

export const pick = (text: Text, lang: Lang): string => (typeof text === 'string' ? text : text[lang]);

export function valueLabel(scenario: Scenario, settingId: string, value: SettingValue, lang: Lang): string {
  if (typeof value === 'boolean') return lang === 'tr' ? (value ? 'açık' : 'kapalı') : value ? 'on' : 'off';
  const option = scenario.settings.find((s) => s.id === settingId)?.options?.find((o) => o.value === value);
  return option ? pick(option.label, lang) : value;
}

export function settingLabel(scenario: Scenario, id: string, lang: Lang): string {
  const setting = scenario.settings.find((s) => s.id === id);
  return setting ? pick(setting.label, lang) : id;
}
