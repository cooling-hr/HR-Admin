// أبعاد الشعبة وفلاترها وأعدادها بلا React: تقرؤها الرئيسية والبحث (المواصفة §6 و§14).
import { calculateYearsOfService } from '../core/dates.js';
import { normalizeArabic } from '../core/arabic.js';
import { getMissingFields, isContractEmployee } from './employees.js';
import type { Org } from './org.js';
import type { Employee } from './types.js';

export type Dim = 'title' | 'unit' | 'site' | 'work' | 'edu' | 'gender' | 'service';
export type Facet = Dim | 'missing';            // missing: حقل ناقص بعينه، أو ANY_MISSING
export const DIMS: Dim[] = ['title', 'unit', 'site', 'work', 'edu', 'gender', 'service'];
export const UNSET = 'غير محدد', NO_UNIT = 'بلا وحدة', ANY_MISSING = '*';

export interface StatFilters extends Record<Dim, string[]> { titleText: string; gradYear: string; hireYear: string }
export const EMPTY_FILTERS: StatFilters = { title: [], unit: [], site: [], work: [], edu: [], gender: [], service: [], titleText: '', gradYear: '', hireYear: '' };
export const hasFilters = (f: StatFilters): boolean => DIMS.some(d => f[d].length > 0) || !!(f.titleText.trim() || f.gradYear || f.hireYear);

export type Cond = [Facet, string];
export interface StaffStats {
  all: Employee[];
  valueOf(dim: Dim, e: Employee): string;
  options(dim: Dim): string[];                  // كل قيم الشعبة لهذا البعد، مرتبة
  filter(f: StatFilters, except?: Dim): Employee[];
  within(list: Employee[], at: Cond[]): Employee[];
  count(list: Employee[], dim: Facet): [string, number][];   // القيم الموجودة في list مرتبة، مع أعدادها
}

const SERVICE = ['أقل من 5', '5 إلى 10', '11 إلى 15', 'أكثر من 15'];
const EDUCATION = ['بكالوريوس', 'ماجستير', 'دكتوراه', 'معهد نفط', 'معهد فني', 'إعدادية', 'متوسطة', 'ابتدائية'];
// ترتيب ثابت للأبعاد المعروفة، وما ليس له ترتيب يُرتَّب بالعدد
const FIXED: Partial<Record<Facet, string[]>> = { work: ['صباحي', 'مناوب', 'عقود'], gender: ['ذكور', 'إناث'], service: SERVICE };
const LABELS: Record<Dim, string> = { title: 'العنوان الوظيفي', unit: 'الوحدة', site: 'الموقع', work: 'طبيعة العمل', edu: 'التحصيل', gender: 'الجنس', service: 'سنوات الخدمة' };

// قيم البعد التي تظهر كلها ولو كانت صفراً (جداول التكبير)
export const fixedValues = (facet: Facet, org: Org): string[] | undefined =>
  facet === 'unit' ? org.units.map(u => u.name) : FIXED[facet];

const text = (v: unknown): string => String(v || '').trim();

// السجلات القديمة قد تحمل أرقاماً، ودوال employees تفترض نصوصاً
const asText = (e: Employee): Employee =>
  Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' && v ? String(v) : v])) as Employee;

// الكتابات المختلفة للنص الحر خيار واحد، يظهر بأكثرها وروداً (أو باسمه المعتمد في org)
const speller = (raws: string[], official: string[] = []) => {
  const seen = new Map<string, Map<string, number>>();
  for (const raw of raws) {
    const key = normalizeArabic(raw);
    const forms = seen.get(key) || new Map<string, number>();
    seen.set(key, forms.set(raw, (forms.get(raw) || 0) + 1));
  }
  const label = new Map<string, string>();
  seen.forEach((forms, key) => label.set(key, [...forms].sort((a, b) => b[1] - a[1])[0][0]));
  official.forEach(name => label.set(normalizeArabic(name), name));
  label.set('', UNSET).set(normalizeArabic(UNSET), UNSET);
  return (raw: string): string => label.get(normalizeArabic(raw)) || raw || UNSET;
};

export const createStaffStats = (staff: Employee[], org: Org): StaffStats => {
  const units = new Map(org.units.map(u => [normalizeArabic(u.name), u.name]));
  const eduOf = (raw: string) => EDUCATION.find(v => normalizeArabic(raw).includes(normalizeArabic(v)));
  const titleName = speller(staff.map(e => text(e.jobTitle)));
  const siteName = speller(staff.map(e => text(e.location)), org.locations.map(l => l.name));
  const eduName = speller(staff.map(e => text(e.education)).filter(v => !eduOf(v)));

  const read = (e: Employee) => {
    const safe = asText(e);
    const work = normalizeArabic(e.workType), gender = text(e.gender), years = calculateYearsOfService(e.hireDate);
    const value: Record<Dim, string> = {
      title: titleName(text(e.jobTitle)),
      unit: units.get(normalizeArabic(e.unit)) || NO_UNIT,
      site: siteName(text(e.location)),
      work: isContractEmployee(safe) ? 'عقود' : work === normalizeArabic('مناوب') ? 'مناوب' : work === normalizeArabic('صباحي') ? 'صباحي' : UNSET,
      edu: eduOf(text(e.education)) || eduName(text(e.education)),
      gender: gender === 'ذكر' ? 'ذكور' : gender === 'أنثى' ? 'إناث' : UNSET,
      service: years === null ? UNSET : SERVICE[years < 5 ? 0 : years <= 10 ? 1 : years <= 15 ? 2 : 3],
    };
    return { value, missing: getMissingFields(safe), title: normalizeArabic(e.jobTitle) };
  };
  const cache = new Map(staff.map(e => [e, read(e)]));
  const info = (e: Employee) => cache.get(e) || read(e);

  const count = (list: Employee[], dim: Facet): [string, number][] => {
    const totals = new Map<string, number>();
    for (const e of list) {
      for (const v of dim === 'missing' ? info(e).missing : [info(e).value[dim]]) totals.set(v, (totals.get(v) || 0) + 1);
    }
    const order = dim === 'unit' ? [...org.units.map(u => u.name), NO_UNIT] : FIXED[dim];
    return [...totals].sort((a, b) => Number(a[0] === UNSET) - Number(b[0] === UNSET)
      || (order ? order.indexOf(a[0]) - order.indexOf(b[0]) : b[1] - a[1] || a[0].localeCompare(b[0], 'ar')));
  };

  return {
    all: staff,
    valueOf: (dim, e) => info(e).value[dim],
    options: dim => {
      const present = count(staff, dim).map(x => x[0]);
      // كل وحدات الشعبة خيارات وإن خلت
      return dim === 'unit' ? [...org.units.map(u => u.name), ...present.filter(v => v === NO_UNIT)] : present;
    },
    filter: (f, except) => {
      const stem = except === 'title' ? '' : titleStem(f.titleText);
      return staff.filter(e => {
        const x = info(e);
        return DIMS.every(d => d === except || !f[d].length || f[d].includes(x.value[d]))
          && x.title.includes(stem)
          && (!f.gradYear || String(e.graduationYear || '').includes(f.gradYear))
          && (!f.hireYear || String(e.hireDate || '').includes(f.hireYear));
      });
    },
    within: (list, at) => list.filter(e => at.every(([facet, v]) => {
      const x = info(e);
      if (facet !== 'missing') return x.value[facet] === v;
      return v === ANY_MISSING ? x.missing.length > 0 : x.missing.includes(v);
    })),
    count,
  };
};

// المعدود بعد العدد: مفرد ومثنى وجمع (3 إلى 10) ومنصوب (11 إلى 99)
export const peopleWord = (n: number): string => {
  const r = n % 100;
  return n === 1 ? 'منتسب' : n === 2 ? 'منتسبان' : r >= 3 && r <= 10 ? 'منتسبين' : r >= 11 ? 'منتسباً' : 'منتسب';
};

// لا تظهر 0% ولا 100% إلا إذا كانت صادقة (§6.6)
export const percent = (n: number, total: number): string => {
  if (!n || !total) return '0%';
  const r = Math.round(n * 100 / total);
  if (!r) return 'أقل من 1%';
  return (r === 100 && n < total ? 99 : r) + '%';
};
export const percentExact = (n: number, total: number): string => {
  if (!n || !total) return '0%';
  const r = Number((n * 100 / total).toFixed(1));
  if (!r) return 'أقل من 0.1%';
  return (r === 100 && n < total ? 99.9 : r) + '%';
};

// مقرَّبة إلى الأسفل، فلا تظهر 100% وفي السجلات نقص
export const completeness = (list: Employee[]): { missing: number; percent: number } => {
  const missing = list.filter(e => getMissingFields(asText(e)).length > 0).length;
  return { missing, percent: list.length ? Math.floor((list.length - missing) * 100 / list.length) : 0 };
};

export const wordFor = (facet: Facet, value: string, org: Org): string => {
  if (facet === 'missing') return value === ANY_MISSING ? 'سجلاتهم ناقصة' : `ينقصهم ${value}`;
  if (value === UNSET) return `${LABELS[facet]}: ${UNSET}`;
  if (facet === 'unit') {
    const u = org.units.find(x => x.name === value);
    return !u ? value : u.isHeadquarters ? u.shortName : `وحدة ${u.shortName}`;
  }
  if (facet === 'site') return `موقع ${value}`;
  if (facet === 'service') return `خدمة ${value}${value === SERVICE[1] || value === SERVICE[2] ? ' سنة' : ''}`;
  return value;
};

export const describeFilters = (f: StatFilters, org: Org): string => [
  ...DIMS.flatMap(d => [
    f[d].map(v => wordFor(d, v, org)).join(' أو '),
    // الكلمة تُعرض بهمزاتها كما كُتبت، لا بصورتها الموحَّدة للمقارنة
    d === 'title' && f.titleText.trim() ? `العنوان فيه «${cutAffixes(f.titleText.trim())}»` : '',
  ]),
  f.gradYear && `تخرج ${f.gradYear}`,
  f.hireYear && `تعيين ${f.hireYear}`,
].filter(Boolean).join('، ');

// «ال» وعلامة الجمع تُقصّ إن بقيت بعدها ثلاثة أحرف فأكثر، فتبقى «فني» كما هي. و«معاون» ليست جمعاً
const cutAffixes = (word: string): string => word.replace(/^ال(?=.{3})/, '').replace(/(?<=.{3})(?<!معا)(ين|ون|ات)$/, '');
export const titleStem = (value: string): string => cutAffixes(normalizeArabic(value));
// الكلمة المكتوبة كما تُعرض على زر الفلتر: بهمزاتها
export const titleWord = (value: string): string => cutAffixes(value.trim());
