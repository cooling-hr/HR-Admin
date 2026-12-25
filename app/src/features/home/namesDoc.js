import { getThreeName } from '../../core/arabic';
import { ANY_MISSING, DIMS, describeFilters, wordFor } from '../../domain/staffStats';
import { getJobRank } from '../../domain/sorting';

// ورقة «نتائج البحث والاستعلام»: تقرؤها الرئيسية والبحث، فالورقة وملف Excel واحد
export const resSorted = (res) => [...res].sort((a, b) => {
    const ap = a.globalPriorityRank, bp = b.globalPriorityRank;
    if (ap != null && bp != null) {
        if (ap !== bp) return ap - bp;
        return (parseInt(String(a.jobNumber || '').replace(/\D/g, '')) || 999999) - (parseInt(String(b.jobNumber || '').replace(/\D/g, '')) || 999999);
    }
    if (ap != null) return -1;
    if (bp != null) return 1;
    return getJobRank(b.jobTitle) - getJobRank(a.jobTitle);
});

export const exportRows = (sorted) => sorted.map((s, i) => ({
    type: 'data',
    'ت': i + 1,
    'الاسم الكامل': getThreeName(s.name),
    'الرقم الوظيفي': s.jobNumber || '',
    'العنوان الوظيفي': s.jobTitle || '',
    'القسم': s.department || '',
    'الشعبة': s.section || '',
    'الموقع': s.location || '',
    'الوحدة': s.unit || '',
    'طبيعة العمل': s.workType || '',
    'الوجبة': s.squad || '',
    'هاتف العمل': s.workPhone || '',
    'التولد': s.birthDate || '',
    'رقم العمل': s.workNumber || '',
    'تاريخ التعيين': s.hireDate || '',
    'التحصيل الدراسي': s.education || '',
    'سنة التخرج': s.graduationYear || '',
    'الاختصاص': s.specialization || '',
    'الجنس': s.gender || '',
    'التوطين': s.bank || '',
    'النقال': s.mobile || '',
    'الحالة': s.status || '',
    'أيام الإجازة': s.vacationDays || '',
    'قياس البدلة': s.uniformSize || '',
    'قياس حذاء السلامة': s.shoeSafetySize || '',
    'تاريخ آخر تجهيز': s.lastSafetyDelivery || '',
    'البريد الإلكتروني': s.email || '',
    'هاتف احد ذوي الموظف': s.relativePhone || '',
    'عنوان السكن': s.address || ''
}));

// ما تسأل عنه النافذة: وصفه، وأعمدته التي تُضاف تلقائياً ولا تُحفظ في اختيار المستخدم.
// filters فلاتر الرئيسية، وat وdim شروط العنصر المكبَّر وبُعده، وlabel وصف لا يُعرف منها (مجموعة بحث أو صف فرعي)
export const namesQuestion = (stats, org, list, { filters, at = [], dim, label } = {}) => {
    const facets = new Set([...(filters ? DIMS.filter(d => filters[d].length) : []), ...at.map(a => a[0]), dim]);
    const lacks = at.filter(a => a[0] === 'missing').map(a => a[1]);
    const named = lacks.filter(v => v !== ANY_MISSING);
    return {
        total: stats.all.length,
        asked: [filters && describeFilters(filters, org), ...at.map(a => wordFor(a[0], a[1], org)), label].filter(Boolean).join('، '),
        auto: [
            ...(facets.has('edu') || filters?.gradYear ? ['سنة التخرج', 'الاختصاص'] : []),
            ...(facets.has('service') || filters?.hireYear ? ['تاريخ التعيين'] : []),
            // «أي حقل ناقص»: أكثر أربعة حقول نقصاً في القائمة
            ...(named.length ? named : lacks.length || dim === 'missing' ? stats.count(list, 'missing').slice(0, 4).map(x => x[0]) : [])
        ]
    };
};

// ids موازية للصفوف لا مفتاحاً فيها: مفاتيح الصف تصير أعمدة في الورقة وExcel وواتساب
export const buildNamesDoc = (list, question) => {
    const sorted = resSorted(list);
    return { rows: exportRows(sorted), title: '', names: { ...question, ids: sorted.map(s => s.id) } };
};

// بعد حفظ منتسب من فوق النافذة: يتجدد صفه وأصله، وتبقى الخلايا المعدَّلة يدوياً، والترتيب لا يتغير
export const refreshRows = (rows, sheet, staff) => {
    const byId = new Map(staff.map(s => [s.id, s]));
    const orig = [];
    const next = rows.map((row, i) => {
        const before = sheet.orig[i], emp = byId.get(sheet.ids[i]);
        if (!emp) { orig.push(before); return row; }
        const fresh = { ...exportRows([emp])[0], 'ت': before['ت'] };
        orig.push(fresh);
        const merged = { ...fresh };
        Object.keys(row).forEach(k => { if (String(row[k]) !== String(before[k])) merged[k] = row[k]; });
        return merged;
    });
    return { rows: next, orig };
};
