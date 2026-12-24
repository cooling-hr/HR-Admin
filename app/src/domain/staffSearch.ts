// المطابقة في حقول السجل كلها، بلا React: تقرؤها شاشة «الاستعلام والإحصاءات» وسطر «في سجلهم» في صندوق
// البحث، فلا يختلف العددان.
import { expandAbbrev, matchesStaffSearch, normalizeArabicForSearch, normalizeJobNumber } from '../core/arabic';

type SearchableRecord = {
    name?: unknown; jobNumber?: unknown; jobTitle?: unknown; unit?: unknown; location?: unknown; education?: unknown;
    address?: unknown; relativePhone?: unknown; specialization?: unknown; email?: unknown;
};

// ما سوى الاسم والرقم الوظيفي
export const matchesOtherFields = (s: SearchableRecord, text?: unknown): boolean => {
    const rawQ = String(text || '').trim();
    const q = normalizeArabicForSearch(rawQ); // الهمزات والتاء المربوطة بلا فرق، وبلا مسافات للأسماء المركبة
    if (!q) return false;
    const qExpanded = normalizeArabicForSearch(expandAbbrev(rawQ)); // ما بعد الاختصار بتوحيد البحث نفسه (عائشة بعد «ر.»)
    const qDigits = normalizeJobNumber(rawQ).replace(/\s+/g, ''); // الأرقام الهندية كالعربية
    return normalizeArabicForSearch(s.jobTitle).includes(q) ||
        normalizeArabicForSearch(s.jobTitle).includes(qExpanded) ||
        normalizeArabicForSearch(s.unit).includes(q) ||
        normalizeArabicForSearch(s.location).includes(q) ||
        normalizeArabicForSearch(s.education).includes(q) ||
        normalizeArabicForSearch(s.address).includes(q) ||
        (!!qDigits && normalizeJobNumber(s.relativePhone).replace(/\s+/g, '').includes(qDigits)) ||
        normalizeArabicForSearch(s.specialization).includes(q) ||
        normalizeArabicForSearch(s.email).includes(q);
};

// نص فارغ يطابق الجميع
export const matchesRecordText = (emp: SearchableRecord, text: string): boolean =>
    matchesStaffSearch(emp, String(text || '').trim()) || matchesOtherFields(emp, text);
