import type { Appearance, AppearancePatch } from '../shared/contracts/appearance';
import type { AiPreference } from '../shared/contracts/ai';
import { resolveDefaultLanguage, type LanguageId } from '../shared/contracts/language';
import type { SaveResult, SettingsPaths, SupportSettings } from '../shared/contracts/settings';

import type { SettingsStore } from './settings-store';

/** Pastas do app (canais `settings:*`). Providers têm serviços próprios. */
export class SettingsService {
  constructor(private readonly store: SettingsStore) {}

  getPaths(): SettingsPaths {
    return this.store.get().paths;
  }

  updatePaths(patch: Partial<SettingsPaths>): SaveResult<SettingsPaths> {
    const { settings, changed } = this.store.update({ paths: patch });

    return { value: settings.paths, restartRequired: changed };
  }

  getAppearance(): Appearance {
    return this.store.get().appearance;
  }

  /** Tema, cor e leitura valem na hora, sem reiniciar. */
  updateAppearance(patch: AppearancePatch): Appearance {
    return this.store.update({ appearance: patch }).settings.appearance;
  }

  /**
   * Primeiro uso: se o idioma ainda não foi escolhido, grava o padrão a partir das localidades dadas
   * (a do perfil da conta, quando houver, vem antes da do sistema). Quem já escolheu não muda.
   */
  ensureLanguage(locales: readonly (string | null | undefined)[]): LanguageId {
    const current = this.store.get().appearance.language;

    if (current) {
      return current;
    }

    const language = resolveDefaultLanguage(locales);

    this.store.update({ appearance: { language } });

    return language;
  }

  /** Guarda a IA padrão (`null` volta ao automático); vale na hora, sem reiniciar. */
  updateAiDefault(preference: AiPreference | null): AiPreference | null {
    return this.store.update({ ai: { default: preference } }).settings.ai.default;
  }

  getSupport(): SupportSettings {
    return this.store.get().support;
  }

  updateSupport(patch: Partial<SupportSettings>): SupportSettings {
    return this.store.update({ support: patch }).settings.support;
  }
}
