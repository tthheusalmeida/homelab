import * as path from 'node:path';

import { IpcError, IpcErrorCode } from '../shared/errors';
import { AI_PROVIDER_IDS } from '../shared/contracts/ai';
import { ACCENT_IDS, THEME_MODES } from '../shared/contracts/appearance';
import { isLanguageId } from '../shared/contracts/language';
import {
  isReadingFontSize,
  isReadingShade,
  isReadingZoom,
  READING_COLOR_IDS,
  READING_FONT_IDS,
} from '../shared/contracts/reading';
import type { SettingsData } from '../shared/contracts/settings';

export const SettingsMessages = {
  pathRequired: (label: string) => `Informe ${label}.`,
  pathNotAbsolute: (label: string) => `${label} deve ser um caminho completo (absoluto).`,
  urlInvalid: 'A URL do Ollama deve ser um endereço http ou https válido.',
  themeInvalid: 'Escolha um tema válido: sistema, claro ou escuro.',
  accentInvalid: 'Escolha uma das cores de destaque disponíveis.',
  languageInvalid: 'Escolha um dos idiomas disponíveis.',
  readingFontInvalid: 'Escolha uma das fontes de leitura disponíveis.',
  readingFontSizeInvalid: 'O tamanho da letra deve ser de 8 a 32, de 2 em 2.',
  readingZoomInvalid: 'O zoom deve ser de 70% a 200%, de 10 em 10.',
  readingColorInvalid: 'Escolha uma das cores de leitura disponíveis.',
  readingPinInvalid: 'A opção do painel lateral deve ser ligada ou desligada.',
  readingSwapInvalid: 'A opção de inverter os lados deve ser ligada ou desligada.',
  transcriptOptionInvalid: 'As opções da transcrição devem ser ligadas ou desligadas.',
  readingShadeInvalid: 'Escolha uma das intensidades de cor disponíveis.',
  aiDefaultInvalid:
    'A IA padrão deve ter um serviço conhecido e, se houver modelo, um nome não vazio.',
  supportStarPromptInvalid: 'O convite para apoiar o projeto deve estar marcado como visto ou não.',
  updatesAutoCheckInvalid: 'A verificação automática de atualizações deve ser ligada ou desligada.',
} as const;

const LIBRARY_LABEL = 'a pasta da biblioteca';

function fail(message: string): never {
  throw new IpcError(IpcErrorCode.VALIDATION, message);
}

function requireAbsolutePath(value: string, label: string): void {
  if (!value.trim()) {
    fail(SettingsMessages.pathRequired(label));
  }

  if (!path.isAbsolute(value)) {
    fail(SettingsMessages.pathNotAbsolute(capitalize(label)));
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Valida as configurações completas. Lança `IpcError(VALIDATION)` com mensagem em português. */
export function validateSettings(settings: SettingsData): void {
  requireAbsolutePath(settings.paths.libraryDir, LIBRARY_LABEL);

  if (!THEME_MODES.includes(settings.appearance.theme)) {
    fail(SettingsMessages.themeInvalid);
  }

  if (!ACCENT_IDS.includes(settings.appearance.accent)) {
    fail(SettingsMessages.accentInvalid);
  }

  if (settings.appearance.language !== null && !isLanguageId(settings.appearance.language)) {
    fail(SettingsMessages.languageInvalid);
  }

  if (typeof settings.updates.autoCheck !== 'boolean') {
    fail(SettingsMessages.updatesAutoCheckInvalid);
  }

  const aiDefault = settings.ai.default;

  if (
    aiDefault &&
    (!AI_PROVIDER_IDS.includes(aiDefault.providerId) ||
      (aiDefault.modelId !== null &&
        (typeof aiDefault.modelId !== 'string' || !aiDefault.modelId.trim())))
  ) {
    fail(SettingsMessages.aiDefaultInvalid);
  }

  if (typeof settings.support.starPromptHidden !== 'boolean') {
    fail(SettingsMessages.supportStarPromptInvalid);
  }

  const { reading } = settings.appearance;

  if (!READING_FONT_IDS.includes(reading.font)) {
    fail(SettingsMessages.readingFontInvalid);
  }

  if (!isReadingFontSize(reading.fontSize)) {
    fail(SettingsMessages.readingFontSizeInvalid);
  }

  if (!isReadingZoom(reading.zoom)) {
    fail(SettingsMessages.readingZoomInvalid);
  }

  if (
    !READING_COLOR_IDS.includes(reading.background) ||
    !READING_COLOR_IDS.includes(reading.text) ||
    !READING_COLOR_IDS.includes(reading.separator)
  ) {
    fail(SettingsMessages.readingColorInvalid);
  }

  if (
    !isReadingShade(reading.backgroundShade) ||
    !isReadingShade(reading.textShade) ||
    !isReadingShade(reading.separatorShade)
  ) {
    fail(SettingsMessages.readingShadeInvalid);
  }

  if (typeof reading.pinSidebar !== 'boolean') {
    fail(SettingsMessages.readingPinInvalid);
  }

  if (typeof reading.swapSides !== 'boolean') {
    fail(SettingsMessages.readingSwapInvalid);
  }

  const { transcript } = settings.appearance;

  if (typeof transcript?.preview !== 'boolean' || typeof transcript.progress !== 'boolean') {
    fail(SettingsMessages.transcriptOptionInvalid);
  }

  const { ollama } = settings.local;

  try {
    const url = new URL(ollama.url);

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      fail(SettingsMessages.urlInvalid);
    }
  } catch (error) {
    if (error instanceof IpcError) {
      throw error;
    }

    fail(SettingsMessages.urlInvalid);
  }
}
