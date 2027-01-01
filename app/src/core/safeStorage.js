// آمن لبيئة أندرويد و content:// URI لمنع الشاشة البيضاء عند حظر localStorage
const memoryStorage = {};
const hasMemory = (key) => Object.prototype.hasOwnProperty.call(memoryStorage, key);

// ما بقي في الذاكرة لم يُكتب على الجهاز ويضيع بإغلاق الصفحة، فيُبلَّغ من يعرضه عند تغيّر الحال فقط
const listeners = new Set();
let reported = false;
// تعديل لم يُكتب ثم غيّر تبويب آخر مفتاحه: هو على الشاشة وليس على الجهاز، حتى يكتب هذا التبويب المفتاح من جديد
const overtaken = new Set();
const SESSION_KEYS = ['currentUserName', 'devicePinLocks']; // دخول وخروج، لا تعديل يضيع
export const hasUnsaved = () => Object.keys(memoryStorage).length > 0 || overtaken.size > 0;
export const onUnsavedChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const report = () => {
    if (hasUnsaved() === reported) return;
    reported = !reported;
    listeners.forEach(fn => fn());
};

// تبويب آخر غيّر المفتاح أو حذفه (خروج، إلغاء رمز): قيمته أحدث من نسخة الذاكرة هنا
if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', (e) => {
        for (const key of e.key === null ? Object.keys(memoryStorage) : [e.key]) {
            if (!hasMemory(key)) continue;
            if (memoryStorage[key] !== e.newValue && !SESSION_KEYS.includes(key)) overtaken.add(key);
            delete memoryStorage[key];
        }
        report();
    });
}

// النسخ اليومية المحلية قابلة للاستغناء: كل نسخة تحمل الملاك كاملاً (نحو 300 ألف حرف)، وعشرون منها
// ملأت حد المتصفح (نحو 5 ملايين حرف) على حواسيب المنظمين، فلم تُحفظ جلسة الدخول وفشل كل دخول (2026-12-27)
const SNAPSHOTS_KEY = 'localDailySnapshots';
const SNAPSHOTS_MAX_CHARS = 1500000;

const readSnapshots = () => {
    try {
        const parsed = JSON.parse(window.localStorage.getItem(SNAPSHOTS_KEY) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) { return {}; }
};

// أحدث النسخ التي يسعها الحد، والأحدث تبقى ولو تجاوزته وحدها
const newestWithin = (snapshots, maxChars) => {
    const kept = {};
    let total = 0;
    for (const day of Object.keys(snapshots).sort().reverse()) {
        total += JSON.stringify(snapshots[day]).length;
        if (total > maxChars && Object.keys(kept).length > 0) break;
        kept[day] = snapshots[day];
    }
    return kept;
};

// يحذف أقدم النسخ اليومية لتتسع الكتابة: إلى الحد أولاً، ثم إلى الأحدث وحدها
const writeAfterFreeing = (key, val) => {
    for (const maxChars of [SNAPSHOTS_MAX_CHARS, 0]) {
        try {
            const before = window.localStorage.getItem(SNAPSHOTS_KEY);
            if (!before) return false;
            const after = JSON.stringify(newestWithin(readSnapshots(), maxChars));
            if (after.length < before.length) window.localStorage.setItem(SNAPSHOTS_KEY, after);
            window.localStorage.setItem(key, val);
            return true;
        } catch (e) { /* لم تتسع بعد: المرحلة التالية */ }
    }
    return false;
};

// نجحت كتابة بعد تعذّر: ربما اتسع المكان لما بقي في الذاكرة، فلا ينتظر تعديلاً جديداً عليه
const flushMemory = () => {
    for (const key of Object.keys(memoryStorage)) {
        try {
            window.localStorage.setItem(key, memoryStorage[key]);
            delete memoryStorage[key];
        } catch (e) { /* لم يتسع له بعد */ }
    }
    report();
};

export const safeStorage = {
    getItem: (key) => {
        // ما تعذّرت كتابته أحدث مما في المتصفح، فيُقرأ هو ما دامت الصفحة مفتوحة
        if (hasMemory(key)) return memoryStorage[key];
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage.getItem(key);
            }
        } catch (e) {
            console.warn('localStorage getItem fallback:', e);
        }
        return null;
    },
    setItem: (key, val) => {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem(key, val);
                delete memoryStorage[key];
                overtaken.delete(key);
                flushMemory();
                return;
            }
        } catch (e) {
            if (key !== SNAPSHOTS_KEY && writeAfterFreeing(key, val)) {
                delete memoryStorage[key];
                overtaken.delete(key);
                flushMemory();
                return;
            }
            console.warn('localStorage setItem fallback:', e);
        }
        memoryStorage[key] = String(val);
        report();
    },
    removeItem: (key) => {
        delete memoryStorage[key];
        overtaken.delete(key);
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.removeItem(key);
            }
        } catch (e) {
            console.warn('localStorage removeItem fallback:', e);
        }
        flushMemory();
    },
    clear: () => {
        for (const k in memoryStorage) delete memoryStorage[k];
        overtaken.clear();
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.clear();
            }
        } catch (e) {
            console.warn('localStorage clear fallback:', e);
        }
        report();
    }
};

// نسخة اليوم المحلية ضمن الحد. إن لم تتسع تُترك النسخ السابقة كما هي: لا تستحق مكان البيانات والجلسة
export const saveDailySnapshot = (day, snapshot) => {
    try {
        const kept = newestWithin({ ...readSnapshots(), [day]: snapshot }, SNAPSHOTS_MAX_CHARS);
        window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(kept));
    } catch (e) {
        console.warn('daily snapshot skipped:', e);
    }
};
