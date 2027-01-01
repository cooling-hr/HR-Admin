// حالة قسم الدورات وحفظه. مستقل عن حزمة الملاك: يقرأ staff ولا يكتب عليه
import React from 'react';
import { EMPTY_COURSES, relinkPeople, sanitizeCoursesData } from '../../domain/courses';
import { safeStorage } from '../../core/safeStorage';
import { useCourseTurn } from './useCourseTurn';

const PENDING_KEY = 'coursesPending';
const SAVE_DELAY = 800;
// المفتاح مشترك بين تبويبات المتصفح: كل نسخة تحمل معرّف كاتبها، فلا يمسّ حفظ تبويب نسخة غيره
const WRITER = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
// stalled: محاولة حفظ فشلت. pending وحدها تعني أن الحفظ لم يحن بعد
const IDLE = { data: EMPTY_COURSES, status: 'off', saveState: 'saved', savedAt: null, stalled: false, stale: 0 };

// ما لم يصل بعد: نسخة على الجهاز ومعها rev الذي بُنيت عليه، تبقى بعد تحديث الصفحة والخروج
const readPending = (key) => {
    try {
        const p = JSON.parse(safeStorage.getItem(key));
        return p && p.data ? { data: sanitizeCoursesData(p.data), base: Number(p.base) || 0, by: p.by } : null;
    } catch (e) { return null; }
};
const writePending = (key, data, base) => safeStorage.setItem(key, JSON.stringify({ data, base, by: WRITER }));
const clearPending = (key) => safeStorage.removeItem(key);
// لكل حساب معلّقه، فلا يرسل حسابٌ على الجهاز تعديل غيره. الأوفلاين بلا معرّف
const pendingKey = (uid) => uid ? `${PENDING_KEY}_${uid}` : PENDING_KEY;

// المقارنة تتجاهل rev وترتيب المفاتيح والفارغ: السحابة ترتّب المفاتيح وتحذف الكائنات والمصفوفات الفارغة
const contentOf = (v) => {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'object') return JSON.stringify(v);
    const parts = Object.keys(v).sort().map(k => [k, contentOf(v[k])]).filter(p => p[1] !== '');
    return parts.length ? `{${parts.map(([k, s]) => JSON.stringify(k) + ':' + s).join()}}` : '';
};
const sameContent = (a, b) => contentOf({ ...a, rev: null }) === contentOf({ ...b, rev: null });

export function useCourses({ coursesIO, enabled, viewing, staff, userName, isAdmin }) {
    const [view, setView] = React.useState(IDLE);
    const enabledRef = React.useRef(enabled);
    enabledRef.current = enabled;
    const staffRef = React.useRef(staff);
    staffRef.current = staff;
    // session يتغير بالخروج وseq بكل تحميل: نتيجة طلب بدأ قبلهما تُهمَل
    // serverRev آخر rev قُرئ من المخزن، وheldRev ما كان عليه حين فُقد الدور
    const ref = React.useRef({ session: 0, seq: 0, data: EMPTY_COURSES, base: 0, version: 0, saved: 0, sent: 0, loaded: false, conflict: false, timer: null, inflight: null, uid: '', serverRev: 0, heldRev: null });
    const s = ref.current;
    const who = React.useRef(null);
    who.current = { get uid() { return s.uid; }, name: userName || 'مستخدم', isAdmin };
    const work = React.useRef(null);
    const turn = useCourseTurn({ coursesIO, viewing: enabled && viewing, who, work });
    const key = () => pendingKey(s.uid);
    const publish = (patch) => setView(prev => ({ ...prev, ...patch }));
    const stopTimer = () => { clearTimeout(s.timer); s.timer = null; };
    const stamp = () => { const session = s.session, seq = s.seq; return () => session === s.session && seq === s.seq; };
    const fetchLatest = async () => {
        try { return await coursesIO.load(); } catch (e) { return { ok: false, reason: 'network' }; }
    };

    // الإرسال وما يتبعه على الجهاز: يكتمل ولو خرج صاحبه أثناءه
    const send = async (io, sent, base, owner) => {
        let res;
        try { res = await io.save(sent, base, owner); } catch (e) { res = { ok: false, reason: 'network' }; }
        if (!res.ok && res.reason === 'conflict') {
            // حفظ وصل وضاع رده يبدو تعارضاً: إن كان ما في المخزن هو ما أرسلناه فقد نجح
            let latest;
            try { latest = await io.load(); } catch (e) { latest = { ok: false }; }
            if (latest.ok && sameContent(latest.data, sent)) res = { ok: true, data: latest.data };
        }
        if (res.ok) {
            // لا تُمسح النسخة إن تغيّرت بعد الإرسال: يُنقل أساسها وحده إلى rev الجديد
            const slot = pendingKey(owner.uid);
            const pending = readPending(slot);
            if (pending && pending.by === WRITER && pending.base === base) {
                if (sameContent(pending.data, sent)) clearPending(slot);
                else writePending(slot, { ...pending.data, rev: res.data.rev }, res.data.rev);
            }
        }
        return res;
    };

    // طابور واحد: لا حفظان معاً. ولا إرسال بلا دور
    const flush = async () => {
        stopTimer();
        if (!s.loaded || s.conflict || s.inflight || s.version === s.saved || !turn.holds()) return;
        const current = stamp();
        const { version, data: sent, base } = s;
        writePending(key(), sent, base);
        publish({ saveState: 'saving', stalled: false });
        const job = send(coursesIO, sent, base, { uid: s.uid, tab: turn.tab, admin: isAdmin });
        s.inflight = job;
        s.sent = version;
        const res = await job;
        if (s.inflight === job) s.inflight = null;
        if (!current()) return;
        if (res.ok) {
            s.base = res.data.rev;
            s.serverRev = s.base;
            s.data = { ...s.data, rev: s.base };
            s.saved = version;
            const more = s.version !== version;
            publish({ data: s.data, saveState: more ? 'pending' : 'saved', savedAt: Date.now() });
            // تعديل جرى أثناء الإرسال وانتهت مهلته: يُرسل الآن
            if (more && !s.timer) flush();
        } else {
            s.conflict = res.reason === 'conflict';
            publish({ saveState: s.conflict ? 'conflict' : 'pending', stalled: !s.conflict });
            if (res.reason !== 'network') turn.verify(res.reason === 'denied');
        }
    };

    // true حين يصل كل ما عُدّل إلى المخزن
    const saveNow = async () => {
        for (;;) {
            if (!s.loaded || s.conflict) return false;
            if (s.inflight) { await s.inflight; continue; }
            if (s.version === s.saved) return true;
            const before = s.saved;
            await flush();
            if (s.saved === before && !s.inflight) return false;
        }
    };

    // quiet: تحميل بلا إخفاء الشاشة، وفشله لا يغيّر شيئاً
    const load = async (quiet = false) => {
        s.seq += 1;
        const current = stamp();
        if (!quiet) {
            stopTimer();
            s.loaded = false;
            publish({ status: 'loading' });
        }
        if (s.inflight) await s.inflight;
        const res = await fetchLatest();
        if (!current()) return 'network';
        // المفتاح القديم بلا حساب: كان للمدير وحده، فينقله هو مرة
        if (isAdmin && s.uid && !safeStorage.getItem(key())) {
            const old = safeStorage.getItem(PENDING_KEY);
            if (old) { safeStorage.setItem(key(), old); safeStorage.removeItem(PENDING_KEY); }
        }
        const pending = readPending(key());
        if (!res.ok) {
            if (!quiet) publish({ status: res.reason === 'denied' ? 'denied' : 'error', saveState: pending ? 'pending' : 'saved' });
            return res.reason === 'denied' ? 'denied' : 'network';
        }
        stopTimer();
        Object.assign(s, { loaded: true, conflict: false, version: 0, saved: 0, data: res.data, base: res.data.rev, serverRev: res.data.rev });
        if (pending && sameContent(pending.data, res.data)) clearPending(key());
        else if (pending) Object.assign(s, { data: pending.data, base: pending.base, version: 1, conflict: pending.base !== res.data.rev });
        publish({ data: s.data, status: 'ready', saveState: s.conflict ? 'conflict' : s.version ? 'pending' : 'saved', stalled: false });
        flush();
        return 'ok';
    };

    // «أعد المحاولة» بعد حفظ فشل: إرسال المعلّق وحده، فلا تختفي القائمة إن بقيت الشبكة مقطوعة
    const retry = () => { if (!s.loaded) { load(); return; } turn.retry(); flush(); };

    // لا يُعدَّل شيء قبل نجاح التحميل: كتابة بيانات فارغة فوق المخزن أسوأ عطل هنا
    const apply = (next) => {
        s.data = { ...next, rev: s.base };
        s.version += 1;
        writePending(key(), s.data, s.base);
        publish({ data: s.data, saveState: s.conflict ? 'conflict' : s.inflight ? 'saving' : 'pending' });
    };
    const update = (fn) => {
        if (!enabledRef.current || !s.loaded || !turn.holds()) return false;
        // نسخة مستقلة يعمل عليها fn، فلا يُعدَّل المعروض في مكانه
        const next = fn(JSON.parse(JSON.stringify(relinkPeople(s.data, staffRef.current))));
        if (!next) return false;
        apply(next);
        stopTimer();
        s.timer = setTimeout(() => { s.timer = null; flush(); }, SAVE_DELAY);
        return true;
    };

    // الاستبدال من نسخة احتياطية: يؤخذ الدور، ويُكتب فوق الأحدث، ثم يُترك
    const replaceAll = async (data) => {
        if (!coursesIO.turn) return update(() => sanitizeCoursesData(data));
        if (!enabledRef.current || !s.loaded) return false;
        return turn.borrow(
            name => confirm(`تعمل الآن «${name}». تأخذ التعديل منه وتستبدل بيانات الدورات؟`),
            async () => {
                const current = stamp();
                if (s.inflight) await s.inflight;
                const res = await fetchLatest();
                // خرج أثناء الطلب: لا يُكتب الملف في معلّق من دخل بعده
                if (!current() || !res.ok || !s.loaded) return false;
                stopTimer();
                Object.assign(s, { base: res.data.rev, serverRev: res.data.rev, conflict: false });
                apply(sanitizeCoursesData(data));
                return saveNow();
            });
    };

    // «اعرض الأحدث»: تُترك نسختي بعد وصول الأحدث فعلاً لا قبله
    const acceptLatest = async () => {
        if (!s.loaded || !s.conflict) return false;
        const current = stamp();
        const res = await fetchLatest();
        if (!current() || !res.ok) return false;
        stopTimer();
        Object.assign(s, { conflict: false, version: 0, saved: 0, data: res.data, base: res.data.rev, serverRev: res.data.rev });
        clearPending(key());
        publish({ data: s.data, saveState: 'saved' });
        return true;
    };

    // «احتفظ بنسختي»: تُحفظ فوق الأحدث (التأكيد على الشاشة قبل الاستدعاء)
    const keepMine = async () => {
        if (!s.loaded || !s.conflict || !turn.holds()) return false;
        const current = stamp();
        const res = await fetchLatest();
        if (!current() || !res.ok) return false;
        s.base = res.data.rev;
        s.serverRev = s.base;
        s.conflict = false;
        apply(s.data);
        await flush();
        return true;
    };

    work.current = {
        acquire: async () => {
            const held = s.heldRev;
            const result = await load(s.loaded);
            if (result === 'ok') {
                s.heldRev = null;
                // من استعاد دوره وقد تغيّرت البيانات: تُغلق نماذجه المفتوحة
                if (held !== null && held !== s.serverRev) setView(prev => ({ ...prev, stale: prev.stale + 1 }));
            }
            return result;
        },
        observe: async () => {
            if (!s.loaded) return;
            const res = await coursesIO.turn.rev();
            if (res.ok && res.rev !== s.serverRev) await load(true);
        },
        send: flush,
        saveNow,
        lost: () => { if (s.loaded && s.heldRev === null) s.heldRev = s.base; },
    };

    // الخروج: يُلتقط ما لم يصل قبل محو الحالة، ويُرسل بالجلسة الملتقطة قبل ترك الدور
    if (coursesIO.turn) coursesIO.leaving = (io) => {
        const { data, base, version, saved, sent, conflict, inflight, loaded, uid } = s;
        turn.leave(io, async (bound) => {
            if (!loaded || conflict) return;
            let from = base, done = saved;
            if (inflight) {
                const res = await inflight;
                if (res.ok) { from = res.data.rev; done = sent; }
                else if (res.reason !== 'network') return;
            }
            if (version !== done) await send(bound, { ...data, rev: from }, from, { uid, tab: turn.tab, admin: isAdmin });
        });
    };

    React.useEffect(() => {
        if (!enabled) return undefined;
        s.uid = (coursesIO.uid && coursesIO.uid()) || '';
        load();
        const onOnline = retry;
        window.addEventListener('online', onOnline);
        // الخروج يمحو الحالة من الذاكرة؛ ما لم يُحفظ يبقى في coursesPending وحده
        return () => {
            window.removeEventListener('online', onOnline);
            stopTimer();
            Object.assign(s, { session: s.session + 1, data: EMPTY_COURSES, base: 0, version: 0, saved: 0, loaded: false, conflict: false, serverRev: 0, heldRev: null });
            setView(IDLE);
        };
    }, [enabled, coursesIO]);

    const shown = enabled ? view : IDLE;
    const data = React.useMemo(() => relinkPeople(shown.data, staff), [shown.data, staff]);

    return {
        ...shown, data, update, replaceAll, reload: async () => { await load(); turn.retry(); }, retry, acceptLatest, keepMine, saveNow,
        turn: turn.turn, holds: turn.holds, whyNot: turn.whyNot, take: turn.take, uid: s.uid, isAdmin,
    };
}
