// مجموعات «العدد من الشعبة» في صندوق البحث (المواصفة §5.3)، بلا React.
import { normalizeArabic, normalizeJobNumber } from '../core/arabic.js';
import { DIMS, EMPTY_FILTERS, UNSET, titleStem, titleWord, wordFor, type StaffStats, type StatFilters } from './staffStats.js';
import type { Org } from './org.js';

export interface StaffGroup { key: string; name: string; filters: StatFilters; count: number }

const MAX = 7;
const ALIASES = new Map([['نساء', 'إناث'], ['بنات', 'إناث'], ['موظفات', 'إناث'], ['رجال', 'ذكور'], ['عقد', 'عقود']]
  .map(([from, to]) => [normalizeArabic(from), normalizeArabic(to)]));

export const searchGroups = (stats: StaffStats, org: Org, text: string): StaffGroup[] => {
  const stem = titleStem(text);
  // الأرقام المجردة رقم وظيفي لا مجموعة
  if (stem.length < 2 || /^[\d\s]+$/.test(normalizeJobNumber(text))) return [];
  const wanted = ALIASES.get(normalizeArabic(text).replace(/^ال/, '')) || stem;
  const groups: StaffGroup[] = [];
  const titles = stats.options('title').filter(v => v !== UNSET && normalizeArabic(v).includes(stem));
  if (titles.length > 1) {
    const filters = { ...EMPTY_FILTERS, titleText: text.trim() };
    groups.push({ key: 'x', name: `كل من في عنوانه «${titleWord(text)}»`, filters, count: stats.filter(filters).length });
  }
  for (const dim of DIMS) {
    for (const [value, count] of stats.count(stats.all, dim)) {
      if (value === UNSET || !normalizeArabic(value).includes(wanted)) continue;
      groups.push({ key: dim + value, name: dim === 'edu' ? `التحصيل: ${value}` : wordFor(dim, value, org), filters: { ...EMPTY_FILTERS, [dim]: [value] }, count });
    }
  }
  return groups.slice(0, MAX);
};
