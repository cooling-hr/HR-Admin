// حالة قسم الدورات وحفظه. مستقل عن حزمة الملاك: يقرأ staff ولا يكتب عليه
import React from 'react';
import { EMPTY_COURSES, relinkPeople, sanitizeCoursesData } from '../../domain/courses';
import { safeStorage } from '../../core/safeStorage';

const PENDING_KEY = 'coursesPending';
const SAVE_DELAY = 800;
// المفتاح مشترك بين تبويبات المتصفح: كل نسخة تحمل معرّف كاتبها، فلا يمسّ حفظ تبويب نسخة غيره
const WRITER = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
// stalled: محاولة حفظ فشلت. pending وحدها تعني أن الحفظ لم يحن بعد
const IDLE = { data: EMPTY_COURSES, status: 'off', saveState: 'saved', savedAt: null, stalled: false };

// ما لم يصل بعد: نسخة على الجهاز ومعها rev الذي بُنيت عليه، تبقى بعد تحديث الصفحة والخروج
const readPending = () => {
    try {
        const p = JSON.parse(safeStorage.getItem(PENDING_KEY));
        return p && p.data ? { data: sanitizeCoursesData(p.data), base: Number(p.base) || 0, by: p.by } : null;
    } catch (e) { return null; }
};
const writePending = (data, base) => safeStorage.setItem(PENDING_KEY, JSON.stringify({ data, base, by: WRITER }));
const clearPending = () => safeStorage.removeItem(PENDING_KEY);

// المقارنة تتجاهل rev وترتيب المفاتيح والفارغ: السحابة ترتّب المفاتيح وتحذف الكائنات والمصفوفات الفارغة
const contentOf = (v) => {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'object') return JSON.stringify(v);
    const parts = Object.keys(v).sort().map(k => [k, contentOf(v[k])]).filter(p => p[1] !== '');
    return parts.length ? `{${parts.map(([k, s]) => JSON.stringify(k) + ':' + s).join()}}` : '';
};
const sameContent = (a, b) => contentOf({ ...a, rev: null }) === contentOf({ ...b, rev: null });

export function useCourses({ coursesIO, enabled, staff }) {
    const [view, setView] = React.useState(IDLE);
    const enabledRef = React.useRef(enabled);
    enabledRef.current = enabled;
    const staffRef = React.useRef(staff);
    staffRef.current = staff;
    // session يتغير بالخروج وseq بكل تحميل: نتيجة طلب بدأ قبلهما تُهمَل
    const ref = React.useRef({ session: 0, seq: 0, data: EMPTY_COURSES, base: 0, version: 0, saved: 0, loaded: false, conflict: false, timer: null, inflight: null });
    const s = ref.current;
    const publish = (patch) => setView(prev => ({ ...prev, ...patch }));
    const stopTimer = () => { clearTimeout(s.timer); s.timer = null; };
    const stamp = () => { const session = s.session, seq = s.seq; return () => session === s.session && seq === s.seq; };
    const fetchLatest = async () => {
        try { return await coursesIO.load(); } catch (e) { return { ok: false, reason: 'network' }; }
    };

    // الإرسال وما يتبعه على الجهاز: يكتمل ولو خرج المدير أثناءه
    const send = async (sent, base) => {
        let res;
        try { res = await coursesIO.save(sent, base); } catch (e) { res = { ok: false, reason: 'network' }; }
        if (!res.ok && res.reason === 'conflict') {
            // حفظ وصل وضاع رده يبدو تعارضاً: إن كان ما في المخزن هو ما أرسلناه فقد نجح
            const latest = await fetchLatest();
            if (latest.ok && sameContent(latest.data, sent)) res = { ok: true, data: latest.data };
        }
        if (res.ok) {
            // لا تُمسح النسخة إن تغيّرت بعد الإرسال: يُنقل أساسها وحده إلى rev الجديد
            const pending = readPending();
            if (pending && pending.by === WRITER && pending.base === base) {
                if (sameContent(pending.data, sent)) clearPending();
                else writePending({ ...pending.data, rev: res.data.rev }, res.data.rev);
            }
        }
        return res;
    };

    // طابور واحد: لا حفظان معاً
    const flush = async () => {
        stopTimer();
        if (!s.loaded || s.conflict || s.inflight || s.version === s.saved) return;
        const current = stamp();
        const { version, data: sent, base } = s;
        writePending(sent, base);
        publish({ saveState: 'saving', stalled: false });
        s.inflight = send(sent, base);
        const res = await s.inflight;
        s.inflight = null;
        if (!current()) return;
        if (res.ok) {
            s.base = res.data.rev;
            s.data = { ...s.data, rev: s.base };
            s.saved = version;
            const more = s.version !== version;
            publish({ data: s.data, saveState: more ? 'pending' : 'saved', savedAt: Date.now() });
            // تعديل جرى أثناء الإرسال وانتهت مهلته: يُرسل الآن
            if (more && !s.timer) flush();
        } else {
            s.conflict = res.reason === 'conflict';
            publish({ saveState: s.conflict ? 'conflict' : 'pending', stalled: !s.conflict });
        }
    };

    const load = async () => {
        stopTimer();
        s.seq += 1;
        s.loaded = false;
        const current = stamp();
        publish({ status: 'loading' });
        if (s.inflight) await s.inflight;
        const res = await fetchLatest();
        if (!current()) return;
        const pending = readPending();
        if (!res.ok) {
            publish({ status: res.reason === 'denied' ? 'denied' : 'error', saveState: pending ? 'pending' : 'saved' });
            return;
        }
        Object.assign(s, { loaded: true, conflict: false, version: 0, saved: 0, data: res.data, base: res.data.rev });
        if (pending && sameContent(pending.data, res.data)) clearPending();
        else if (pending) Object.assign(s, { data: pending.data, base: pending.base, version: 1, conflict: pending.base !== res.data.rev });
        publish({ data: s.data, status: 'ready', saveState: s.conflict ? 'conflict' : s.version ? 'pending' : 'saved' });
        flush();
    };

    // «أعد المحاولة» بعد حفظ فشل: إرسال المعلّق وحده، فلا تختفي القائمة إن بقيت الشبكة مقطوعة
    const retry = () => { if (s.loaded) flush(); else load(); };

    // لا يُعدَّل شيء قبل نجاح التحميل: كتابة بيانات فارغة فوق المخزن أسوأ عطل هنا
    const update = (fn) => {
        if (!enabledRef.current || !s.loaded) return false;
        // نسخة مستقلة يعمل عليها fn، فلا يُعدَّل المعروض في مكانه
        const next = fn(JSON.parse(JSON.stringify(relinkPeople(s.data, staffRef.current))));
        if (!next) return false;
        s.data = { ...next, rev: s.base };
        s.version += 1;
        writePending(s.data, s.base);
        publish({ data: s.data, saveState: s.conflict ? 'conflict' : s.inflight ? 'saving' : 'pending' });
        stopTimer();
        s.timer = setTimeout(() => { s.timer = null; flush(); }, SAVE_DELAY);
        return true;
    };

    const replaceAll = (data) => update(() => sanitizeCoursesData(data));

    // «اعرض الأحدث»: تُترك نسختي بعد وصول الأحدث فعلاً لا قبله
    const acceptLatest = async () => {
        if (!s.loaded || !s.conflict) return false;
        const current = stamp();
        const res = await fetchLatest();
        if (!current() || !res.ok) return false;
        stopTimer();
        Object.assign(s, { conflict: false, version: 0, saved: 0, data: res.data, base: res.data.rev });
        clearPending();
        publish({ data: s.data, saveState: 'saved' });
        return true;
    };

    // «احتفظ بنسختي»: تُحفظ فوق الأحدث (التأكيد على الشاشة قبل الاستدعاء)
    const keepMine = async () => {
        if (!s.loaded || !s.conflict) return false;
        const current = stamp();
        const res = await fetchLatest();
        if (!current() || !res.ok) return false;
        s.base = res.data.rev;
        s.data = { ...s.data, rev: s.base };
        s.conflict = false;
        s.version += 1;
        writePending(s.data, s.base);
        publish({ data: s.data, saveState: 'pending' });
        await flush();
        return true;
    };

    React.useEffect(() => {
        if (!enabled) return undefined;
        load();
        const onOnline = retry;
        window.addEventListener('online', onOnline);
        // الخروج يمحو الحالة من الذاكرة؛ ما لم يُحفظ يبقى في coursesPending وحده
        return () => {
            window.removeEventListener('online', onOnline);
            stopTimer();
            Object.assign(s, { session: s.session + 1, data: EMPTY_COURSES, base: 0, version: 0, saved: 0, loaded: false, conflict: false });
            setView(IDLE);
        };
    }, [enabled, coursesIO]);

    const shown = enabled ? view : IDLE;
    const data = React.useMemo(() => relinkPeople(shown.data, staff), [shown.data, staff]);

    return { ...shown, data, update, replaceAll, reload: load, retry, acceptLatest, keepMine };
}
