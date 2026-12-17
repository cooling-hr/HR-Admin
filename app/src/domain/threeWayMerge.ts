// دمج ثلاثي (base / local / server) لحزمة السحابة: بدل رفض الحفظ حين يسبقه زميل،
// تُدمج التعديلات التي لم يلمسها الطرفان معاً ويفوز هذا الجهاز عند تعارض حقيقي على القيمة نفسها.
// بلا React ولا اعتماد على أي طبقة بيانات.

type Json = any;

const isPlainObject = (v: Json): boolean =>
    v !== null && typeof v === 'object' && !Array.isArray(v);

// «الفارغ» قيمة واحدة غائبة: Firebase يحذف المصفوفات والكائنات الفارغة فيعود الحقل غائباً
const isEmpty = (v: Json): boolean => {
    if (v === undefined || v === null) return true;
    if (Array.isArray(v)) return v.length === 0;
    if (isPlainObject(v)) return Object.keys(v).every(k => isEmpty(v[k]));
    return false;
};

// مساواة عميقة لا تعتمد ترتيب مفاتيح الكائنات، وتعامل الفارغ كغائب (مفتاح فارغ = مفتاح غائب)
export const deepEqual = (a: Json, b: Json): boolean => {
    const ea = isEmpty(a);
    const eb = isEmpty(b);
    if (ea || eb) return ea && eb;
    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
        return true;
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const k of keys) if (!deepEqual(a[k], b[k])) return false;
        return true;
    }
    return a === b;
};

const hasId = (x: Json): boolean =>
    isPlainObject(x) && (typeof x.id === 'string' || typeof x.id === 'number');
const isPrimitiveItem = (x: Json): boolean => typeof x === 'string' || typeof x === 'number';

const toIdMap = (arr: Json): Map<string, Json> => {
    const m = new Map<string, Json>();
    if (Array.isArray(arr)) for (const x of arr) if (hasId(x)) m.set(String(x.id), x);
    return m;
};

export const merge3 = (base: Json, local: Json, server: Json): Json => {
    // 1. هذا الجهاز لم يغيّر شيئاً: ما على الخادم هو الحاضر
    if (deepEqual(local, base)) return server;
    // 2. الخادم لم يتغيّر: تعديل هذا الجهاز وحده
    if (deepEqual(server, base)) return local;
    // 3. الطرفان وصلا إلى النتيجة نفسها
    if (deepEqual(local, server)) return local;

    // 4. كائنان: يُدمج كل مفتاح على حدة، والمفتاح الفارغ الناتج يُحذف
    if (isPlainObject(local) && isPlainObject(server) && (isPlainObject(base) || isEmpty(base))) {
        const keys = new Set([...Object.keys(local), ...Object.keys(server), ...(isPlainObject(base) ? Object.keys(base) : [])]);
        const out: Record<string, Json> = {};
        for (const k of keys) {
            const r = merge3(base?.[k], local[k], server[k]);
            if (!isEmpty(r)) out[k] = r;
        }
        return out;
    }

    if (Array.isArray(local) && Array.isArray(server)) {
        const baseArr: Json[] = Array.isArray(base) ? base : [];
        // 5. مصفوفة عناصر لكل منها id: دمج بالمعرّف (الموظفون، فترات الحالة...)
        if (local.every(hasId) && server.every(hasId) && baseArr.every(hasId)) {
            const bm = toIdMap(baseArr), lm = toIdMap(local), sm = toIdMap(server);
            const order: string[] = [];
            const seen = new Set<string>();
            for (const x of local) { const id = String(x.id); if (!seen.has(id)) { seen.add(id); order.push(id); } }
            // ما أضافه الزميل (ليس في local) يلحق بترتيب الخادم
            for (const x of server) { const id = String(x.id); if (!seen.has(id)) { seen.add(id); order.push(id); } }
            const out: Json[] = [];
            for (const id of order) {
                const r = merge3(bm.get(id), lm.get(id), sm.get(id));
                if (!isEmpty(r)) out.push(r);
            }
            return out;
        }
        // 6. مصفوفة قيم بدائية: دمج كمجموعة (العطل الرسمية، المعرّفات المحددة...)
        if (local.every(isPrimitiveItem) && server.every(isPrimitiveItem) && baseArr.every(isPrimitiveItem)) {
            const inBase = new Set(baseArr);
            const inLocal = new Set(local);
            const out: Json[] = server.filter(x => !(inBase.has(x) && !inLocal.has(x)));
            const have = new Set(out);
            for (const x of local) if (!inBase.has(x) && !have.has(x)) { out.push(x); have.add(x); }
            return out;
        }
    }

    // 7. تعارض حقيقي (قيمة بدائية أو بنية مختلفة): تعديل هذا الجهاز يفوز
    return local;
};

// المفاتيح التي تُدمج من الحزمة؛ ما عداها (dataEntryOperator وlastCloudUpdate وwriteClaim) يبقى من هذا الجهاز
export const CLOUD_MERGE_KEYS = ['staffData', 'systemUsersList', 'officialHolidaysList', 'hourlyLeaveRecords', 'hourlyLeaveTimings', 'timeFormCodeEdits', 'mealAuthorizations', 'overtimeHoursRecords', 'dailyStatusOverrides', 'shiftAnchorDate', 'threeShiftAnchorSquad', 'twoShiftAnchorSquad', 'overtimeSelectedIds', 'overtimeByMonth', 'pendingDeletionRequest'];

export const mergeBundles = (base: Json, local: Json, server: Json): Json => {
    const out: Record<string, Json> = { ...local };
    for (const k of CLOUD_MERGE_KEYS) {
        const r = merge3(base?.[k], local?.[k], server?.[k]);
        if (isEmpty(r)) delete out[k]; else out[k] = r;
    }
    // قائمة الملاك لا تُترك غائبة أبداً (احتياط): الغياب يعني حذفاً للجميع
    if (out.staffData === undefined) out.staffData = local?.staffData;
    return out;
};
