import { getThreeName } from '../../core/arabic';
import { getJobRank } from '../../domain/sorting';

// ورقة «نتائج البحث والاستعلام»: تقرؤها شاشة الاستعلام و«عرض الأسماء» في الرئيسية، فالورقة وملف Excel واحد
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

// edu: سؤال التحصيل أو سنة التخرج يضيف عموديهما
export const buildNamesDoc = (list, { edu = false } = {}) => ({
    rows: exportRows(resSorted(list)),
    columns: edu
        ? ['الرقم الوظيفي', 'العنوان الوظيفي', 'سنة التخرج', 'الاختصاص']
        : ['الرقم الوظيفي', 'العنوان الوظيفي'],
    title: ''
});
