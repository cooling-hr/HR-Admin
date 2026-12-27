// حفظ قسم الدورات على الجهاز، بعقد السحابية نفسه (rev وconflict)
import { sanitizeCoursesData } from '../../domain/courses';
import { safeStorage } from '../../core/safeStorage';

const KEY = 'coursesData';

// ملف تالف يرمي خطأً ولا يُقرأ فارغاً، وإلا كُتب الفارغ فوقه
const read = () => {
    const raw = safeStorage.getItem(KEY);
    return sanitizeCoursesData(raw ? JSON.parse(raw) : null);
};

// كائن ثابت: الخطّاف يعيد التحميل كلما تغيّر مرجعه
export const coursesIO = {
    async load() {
        try {
            return { ok: true, data: read() };
        } catch (e) {
            return { ok: false, reason: 'network' };
        }
    },
    async save(data, base) {
        try {
            if (read().rev !== base) return { ok: false, reason: 'conflict' };
            const next = { ...data, rev: base + 1 };
            safeStorage.setItem(KEY, JSON.stringify(next));
            return { ok: true, data: next };
        } catch (e) {
            return { ok: false, reason: 'network' };
        }
    }
};
