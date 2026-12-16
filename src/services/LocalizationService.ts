import { IEventBus } from '../core/interfaces/IEventBus';
import { ILocalizationService } from '../core/interfaces/IServices';
import { LocaleCode } from '../core/types/GameEnums';

export type TranslationDictionary = Record<string, string>;
const LOCALE_STORAGE_KEY = 'tiny_chef_locale_v1';

export class LocalizationService implements ILocalizationService {
  private locale: LocaleCode;
  private readonly dictionaries: Record<LocaleCode, TranslationDictionary>;
  private readonly eventBus: IEventBus;

  constructor(
    dictionaries: Record<LocaleCode, TranslationDictionary>,
    eventBus: IEventBus,
    initialLocale: LocaleCode = 'en',
  ) {
    this.dictionaries = dictionaries;
    this.eventBus = eventBus;
    this.locale = initialLocale;
  }

  public static readSavedLocale(fallback: LocaleCode = 'en'): LocaleCode {
    try {
      const saved = window?.localStorage?.getItem?.(LOCALE_STORAGE_KEY);
      return saved === 'tr' || saved === 'en' ? saved : fallback;
    } catch {
      return fallback;
    }
  }

  public getLocale(): LocaleCode {
    return this.locale;
  }

  public setLocale(locale: LocaleCode): void {
    if (this.locale === locale) return;
    this.locale = locale;
    try {
      window?.localStorage?.setItem?.(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage failures in restricted headless environments
    }
    this.eventBus.emit('locale:changed', { locale });
  }

  public t(key: string, params?: Record<string, string | number>): string {
    const template = this.dictionaries[this.locale]?.[key] ?? this.dictionaries.en?.[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, token: string) =>
      params[token] !== undefined ? String(params[token]) : `{${token}}`,
    );
  }
}
