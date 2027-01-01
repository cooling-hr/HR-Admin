// لصق عدة دورات من Excel: كل سطر «الاسم ⇥ من ⇥ إلى ⇥ المكان ⇥ المقاعد ⇥ الدرجات ⇥ التخصص»، وما بعد «إلى» اختياري.
// فحص الصيغة والتقويم هنا لا بـparseExcelDate: تلك تقرأ «10» عام 2001 وتقبل 31/2
import { ARABIC_INDIC_DIGITS, EXTENDED_ARABIC_INDIC_DIGITS } from '../../core/arabic';
import { categoryFromSpec, gradeRange } from '../../domain/courses';

// أرقام عربية وفارسية، وعلامات الاتجاه التي ترافق النسخ من جدول عربي
const clean = (s) => String(s || '')
    .replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[\u0660-\u0669]/g, d => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[\u06F0-\u06F9]/g, d => String(EXTENDED_ARABIC_INDIC_DIGITS.indexOf(d)))
    .trim();

const isOnline = (place) => /عن\s*بعد|online|[اأ]ونلاين/i.test(place);
// «حضورية، البصرة»، ولا تتكرر «عن بعد» حين تكون هي المكان المكتوب
export const placeLabel = ({ online, place }) => [online ? 'عن بعد' : 'حضورية', online && /^(عن\s*بعد|online|[اأ]ونلاين)$/i.test(place) ? '' : place].filter(Boolean).join('، ');

// المعرّف مفتاح في قاعدة لا تقبل النقطة ولا «/» ولا «#» ولا «$» ولا الأقواس، ولا يكون رقماً وحده
let seq = 0;
export const newCourseId = () => `c_${Date.now().toString(36)}_${(seq++).toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

// year/month/day أو day/month/year أو رقم يوم من الشهر المعروض. null لما ليس تاريخاً في التقويم
const readDate = (text, month) => {
    let y, m, d, hit;
    if ((hit = text.match(/^(\d{4})([/-])(\d{1,2})\2(\d{1,2})$/))) [y, m, d] = [hit[1], hit[3], hit[4]].map(Number);
    else if ((hit = text.match(/^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/))) [d, m, y] = [hit[1], hit[3], hit[4]].map(Number);
    else if (/^\d{1,2}$/.test(text)) { [y, m] = month.split('-').map(Number); d = Number(text); }
    else return null;
    const date = new Date(y, m - 1, d);
    if (y < 1900 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const isHeader = (cells) => !/\d/.test(cells.join('')) && /^(من|تاريخ|البد)/.test(cells[1] || '') && /(إلى|الى|النها|الانتها)/.test(cells[2] || '');

export const parsePastedCourses = (text, month) => {
    const rows = [];
    const errors = [];
    String(text || '').split(/\r\n|\r|\n/).forEach((raw, i) => {
        const cells = raw.split('\t').map(clean);
        if (!cells.some(Boolean) || isHeader(cells)) return;
        const line = i + 1;
        const fail = (why) => errors.push({ line, text: why });
        const [name = '', fromText = '', toText = '', place = '', seatsText = '', gradesText = '', spec = ''] = cells;
        if (cells.length < 3) return fail('الأعمدة ناقصة: الاسم ثم «من» ثم «إلى»، يفصلها Tab كما تُنسخ من Excel');
        if (!name) return fail('بلا اسم دورة');
        if (!fromText || !toText) return fail(`«${name}»: التاريخان مطلوبان`);
        const from = readDate(fromText, month);
        const to = readDate(toText, month);
        if (!from || !to) return fail(`«${name}»: تاريخ غير صحيح «${from ? toText : fromText}»`);
        if (to < from) return fail(`«${name}»: النهاية تسبق البداية`);
        const seats = seatsText ? Number(seatsText) : 1;
        if (!Number.isInteger(seats) || seats < 1) return fail(`«${name}»: المقاعد «${seatsText}» ليست عدداً صحيحاً من 1`);
        // Excel يقلب «5-8» المكتوبة في خلية عامة تاريخاً، فيُرفض السطر ولا يُخمَّن
        const grades = gradeRange(gradesText);
        if (gradesText && !grades) return fail(`«${name}»: الدرجات «${gradesText}» تُكتب مثل 5-8`);
        rows.push({ id: newCourseId(), name, cat: categoryFromSpec(spec, name), from, to, place, online: isOnline(place), seats, grades });
    });
    return { rows, errors };
};
