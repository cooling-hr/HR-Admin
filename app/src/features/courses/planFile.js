// قراءة ملف الخطة السنوية (Excel): في كل ورقة صف رؤوس بأسماء أعمدة اللصق، وكل سطر بعده دورة.
// الأعمدة تُعرف برؤوسها لا بترتيبها، والسطر يُفحص بقارئ اللصق نفسه
import { ensureLibs } from '../../core/lazyLibs';
import { parsePastedCourses } from './pasteCourses';

// بترتيب أعمدة اللصق
const HEADERS = ['اسم الدورة', 'من', 'إلى', 'المكان', 'المقاعد', 'الدرجات المستهدفة', 'تخصص الدورة'];

const plain = (v) => String(v ?? '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();

const cellText = (v) => {
    if (v instanceof Date) {
        // خلية تاريخ: نصف يوم زيادة لأن المكتبة قد تعيد ما قبل منتصف الليل بثوانٍ
        const d = new Date(v.getTime() + 12 * 3600 * 1000);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    return String(v ?? '').replace(/\s+/g, ' ').trim();
};

// sheets: [{ name, rows }] بصفوف مصفوفات. معزولة عن المكتبة كي تُفحص وحدها
export const planFromSheets = (sheets) => {
    const rows = [];
    const errors = [];
    let found = false;
    const skipped = [];
    for (const sheet of sheets) {
        const head = sheet.rows.findIndex(r => (r || []).some(c => plain(c) === plain(HEADERS[0])));
        const titles = head < 0 ? [] : [...sheet.rows[head]].map(plain);
        const at = HEADERS.map(h => titles.indexOf(plain(h)));
        // الاسم و«من» و«إلى» لازمة. والورقة التي فيها شيء ولا تُقرأ تُذكر، وإلا استُبدلت الخطة بناقصة دون علم
        if (at.slice(0, 3).some(i => i < 0)) {
            if (sheet.rows.some(r => (r || []).some(c => cellText(c)))) skipped.push(sheet.name);
            continue;
        }
        found = true;
        sheet.rows.slice(head + 1).forEach((row, i) => {
            const cells = at.map(col => col < 0 ? '' : cellText((row || [])[col]));
            if (!cells.some(Boolean)) return;
            // بلا شهر معروض: رقم اليوم وحده ليس تاريخاً هنا
            const result = parsePastedCourses(cells.join('\t'), '');
            rows.push(...result.rows);
            errors.push(...result.errors.map(x => ({ key: `${sheet.name}:${head + i + 2}`, text: `ورقة «${sheet.name}»، الصف ${head + i + 2}: ${x.text}` })));
        });
    }
    if (!found) errors.push({ key: 'head', text: 'لا ورقة فيها الرؤوس «اسم الدورة» و«من» و«إلى».' });
    else errors.unshift(...skipped.map(name => ({ key: `skip:${name}`, text: `ورقة «${name}» لم تُقرأ: ليس فيها الرؤوس «اسم الدورة» و«من» و«إلى».` })));
    return { rows, errors };
};

// يرجع null إن تعذّر تحميل المكتبة (ensureLibs تبلّغ)، ويرمي لملف لا يُقرأ
export const readPlanFile = async (file) => {
    if (!(await ensureLibs('xlsx'))) return null;
    const book = window.XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
    return planFromSheets(book.SheetNames.map(name => ({ name, rows: window.XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, raw: true }) })));
};
