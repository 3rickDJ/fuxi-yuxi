import type { HelpLanguage } from './help-settings.ts';

export interface BrowseVocabItem {
  id: string;
  hanzi: string;
  pinyin?: string;
  pos?: string;
  english?: string;
  spanish?: string;
  audioRef?: string | null;
}

export interface BrowseExample {
  hanzi: string;
  pinyin?: string;
  spanish?: string;
}

export interface BrowseLanguagePoint {
  id: string;
  kind?: string;
  title: string;
  explanation?: string;
  examples?: BrowseExample[];
}

export interface BrowseLesson {
  id: string;
  number?: number;
  title: string;
  vocab: BrowseVocabItem[];
  languagePoints: BrowseLanguagePoint[];
}

export interface BrowseHelpLine {
  label: string;
  value: string;
}

export function lessonPath(lessonId: string): string {
  return `/lessons/${encodeURIComponent(lessonId)}/`;
}

export function buildVocabHelp(
  item: BrowseVocabItem,
  language: HelpLanguage,
): BrowseHelpLine[] {
  const lines: BrowseHelpLine[] = [];
  if (item.pinyin) lines.push({ label: '拼音', value: item.pinyin });
  if (item.pos) lines.push({ label: '词性', value: item.pos });

  const translation =
    language === 'es' ? (item.spanish ?? item.english) : item.english;
  if (translation) {
    lines.push({
      label: language === 'es' ? '西语' : '英语',
      value: translation,
    });
  }

  return lines.filter((line) => line.value.length > 0);
}

export function buildLanguagePointHelp(
  point: BrowseLanguagePoint,
): BrowseHelpLine[] {
  if (point.explanation) {
    return [{ label: '说明', value: point.explanation }];
  }
  return [];
}
