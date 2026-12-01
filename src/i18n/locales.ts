import reviewStatus from './review-status.json';
import audioManifest from './audio-manifest.json';

export type LocaleCode =
  | 'en'
  | 'dag'
  | 'maw'
  | 'gjn'
  | 'wlx'
  | 'dga'
  | 'gur'
  | 'kus'
  | 'sld';

export type LocaleStatus = 'reviewed' | 'draft';

const reviewStatuses = reviewStatus as Record<LocaleCode, LocaleStatus>;
const audioEntries = audioManifest.entries as Partial<
  Record<LocaleCode, Record<string, unknown>>
>;

export interface LocaleDefinition {
  code: LocaleCode;
  englishName: string;
  nativeName: string;
  regions: string[];
  status: LocaleStatus;
  hasAudio: boolean;
  enabledInUI: boolean;
}

const draftLanguages: Array<
  Omit<LocaleDefinition, 'status' | 'hasAudio' | 'enabledInUI'>
> = [
  // TODO: Native names are placeholders; confirm spelling with native-speaker reviewers.
  { code: 'dag', englishName: 'Dagbani', nativeName: 'Dagbani', regions: ['Northern'] },
  { code: 'maw', englishName: 'Mampruli', nativeName: 'Mampruli', regions: ['Northern'] },
  { code: 'gjn', englishName: 'Gonja', nativeName: 'Gonja', regions: ['Savannah', 'Northern'] },
  { code: 'wlx', englishName: 'Waali', nativeName: 'Waali', regions: ['Upper West'] },
  { code: 'dga', englishName: 'Dagaare', nativeName: 'Dagaare', regions: ['Upper West'] },
  { code: 'gur', englishName: 'Gurene (Frafra)', nativeName: 'Gurene (Frafra)', regions: ['Upper East'] },
  { code: 'kus', englishName: 'Kusaal', nativeName: 'Kusaal', regions: ['Upper East'] },
  { code: 'sld', englishName: 'Sisaali', nativeName: 'Sisaali', regions: ['Upper West'] },
];

const showDraftLanguages =
  import.meta.env.VITE_SHOW_DRAFT_LANGUAGES === 'true';

export const localeRegistry: LocaleDefinition[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    regions: [],
    status: 'reviewed',
    hasAudio: Object.keys(audioEntries.en ?? {}).length > 0,
    enabledInUI: true,
  },
  ...draftLanguages.map((language) => ({
    ...language,
    status: reviewStatuses[language.code],
    hasAudio:
      Object.keys(audioEntries[language.code] ?? {}).length > 0,
    enabledInUI:
      reviewStatuses[language.code] === 'reviewed' || showDraftLanguages,
  })),
];

export const localeNamespaces = [
  'common',
  'setup',
  'wizard',
  'batch',
  'errors',
  'sms',
] as const;

export type LocaleNamespace = (typeof localeNamespaces)[number];

export function getVisibleLocales(): LocaleDefinition[] {
  return localeRegistry.filter((language) => language.enabledInUI);
}

export function isLocaleCode(value: string): value is LocaleCode {
  return localeRegistry.some((language) => language.code === value);
}
