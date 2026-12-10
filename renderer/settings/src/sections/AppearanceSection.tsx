import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

import { Button } from '#ui/button';
import { HexColorPicker } from '#components/HexColorPicker';
import { SettingsGroup, SettingsPanel, SettingsRow, SettingsStack } from '#components/SettingsGroup';
import { useAppearance } from '#hooks/use-appearance';
import { accentOptions } from '#lib/appearance';
import { useT } from '#hooks/use-language';
import { languageNames } from '#locales/index';
import { ChoiceButtons } from '#components/ChoiceButtons';
import { LANGUAGE_IDS } from '#shared/contracts/language';
import {
  DEFAULT_APPEARANCE,
  THEME_MODES,
  type Appearance,
} from '#shared/contracts/appearance';

import { Strings } from '../strings';
import { ReadingSettings } from './ReadingSettings';
import { TranscriptSettings } from './TranscriptSettings';
import { useErrorAlert } from '#hooks/use-error-alert';

/**
 * Tema e cor de destaque. Diferente das outras seções, vale na hora e não pede reinício:
 * cada escolha já troca o app inteiro (as duas janelas) e é gravada em seguida.
 */
export function AppearanceSection() {
  const { appearance, update } = useAppearance();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  useErrorAlert(error);

  const change = (patch: Partial<Appearance>) => {
    setError(null);
    update(patch).catch((failure: Error) => setError(failure.message));
  };

  const isDefault =
    appearance.theme === DEFAULT_APPEARANCE.theme &&
    appearance.accent === DEFAULT_APPEARANCE.accent;

  return (
    <SettingsStack>
      <SettingsGroup title={t.settings.language.group} hint={t.settings.language.groupHint}>
        <SettingsPanel className="gap-2.5 p-3">
          <SettingsRow label={t.settings.language.label} hint={t.settings.language.hint}>
            <ChoiceButtons
              label={t.settings.language.label}
              choices={LANGUAGE_IDS.map((id) => ({ id, label: languageNames[id] }))}
              value={appearance.language}
              onChange={(language) => change({ language })}
            />
          </SettingsRow>
        </SettingsPanel>
      </SettingsGroup>

      <SettingsGroup title={Strings.appearance.group} hint={Strings.appearance.groupHint}>
        <SettingsPanel className="gap-2.5 p-3">
          <SettingsRow label={Strings.appearance.theme} hint={Strings.appearance.themeHint}>
            <ChoiceButtons
              label={Strings.appearance.theme}
              choices={THEME_MODES.map((id) => ({ id, label: t.settings.theme[id] }))}
              value={appearance.theme}
              onChange={(theme) => change({ theme })}
            />
          </SettingsRow>

          <SettingsRow label={Strings.appearance.accent} hint={Strings.appearance.accentHint}>
            <HexColorPicker
              label={Strings.appearance.accent}
              options={accentOptions}
              value={appearance.accent}
              onChange={(accent) => change({ accent })}
            />
          </SettingsRow>
        </SettingsPanel>
      </SettingsGroup>

      <ReadingSettings />
      <TranscriptSettings />

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDefault}
          onClick={() => {
            setError(null);
            update({ theme: DEFAULT_APPEARANCE.theme, accent: DEFAULT_APPEARANCE.accent }).catch(
              (failure: Error) => setError(failure.message),
            );
          }}
        >
          <RotateCcw /> {Strings.appearance.restore}
        </Button>
      </div>
    </SettingsStack>
  );
}
