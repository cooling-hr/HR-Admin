// دور التعديل في قسم الدورات (courses_data/editor): واحد يعدّل في كل مرة. الحكم في انتهاء الدور للخادم:
// الجهاز يحاول الكتابة ويقبل الرفض، ولا يقارن بساعته
import React from 'react';

const TURN_MS = { tick: 60000, idle: 5 * 60000 };
const TAB_KEY = 'coursesTab';
// معرّف النافذة يبقى بعد تحديث الصفحة، فلا يُطلب من صاحب الدور نقله إلى نافذته نفسها.
// يُحفظ عند المغادرة ويُمحى عند القراءة: نسخ النافذة ينسخ sessionStorage، فلا تحمل نافذتان معرّفاً واحداً
const TAB = (() => {
    let id = '';
    try {
        id = sessionStorage.getItem(TAB_KEY) || '';
        sessionStorage.removeItem(TAB_KEY);
    } catch (e) { /* التخزين ممنوع: معرّف جديد */ }
    return id || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
})();
window.addEventListener('pagehide', () => { try { sessionStorage.setItem(TAB_KEY, TAB); } catch (e) { /* معرّف جديد بعد التحديث */ } });
window.addEventListener('pageshow', () => { try { sessionStorage.removeItem(TAB_KEY); } catch (e) { /* لا شيء محفوظ */ } });
const ACTIVITY = ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'];
const NO_TURN = { phase: 'none', name: '', moved: false };
// phase: none، checking، mine، other، vacant، paused، otherTab، revoked، unknown
const WATCHING = ['other', 'vacant', 'otherTab', 'paused'];

// who: صاحب الجلسة {uid,name,isAdmin}. work: ما يفعله useCourses عند أخذ الدور وتركه
export function useCourseTurn({ coursesIO, viewing, who, work }) {
    const [turn, setTurn] = React.useState(NO_TURN);
    const ref = React.useRef({ ...NO_TURN, gen: 0, synced: false, touched: 0, queue: Promise.resolve() });
    const t = ref.current;
    const viewingRef = React.useRef(viewing);
    viewingRef.current = viewing;

    const set = (phase, name = '', moved = false) => {
        if (t.phase === 'mine' && phase !== 'mine') { t.synced = false; work.current.lost(); }
        if (t.phase === phase && t.name === name && t.moved === moved) return;
        Object.assign(t, { phase, name, moved });
        setTurn({ phase, name, moved });
    };
    // عمليات الدور واحدة بعد أخرى، وما بدأ قبل الخروج يُهمَل بعده
    const enqueue = (fn) => {
        const gen = t.gen;
        const alive = () => gen === t.gen;
        const job = t.queue.then(() => alive() ? fn(alive) : false);
        t.queue = job.catch(() => {});
        return job;
    };
    const isMe = (h) => h.uid === who.current.uid && h.tab === TAB;
    const me = () => ({ uid: who.current.uid, name: who.current.name, tab: TAB });
    const seen = (h) => set(h.uid === who.current.uid ? 'otherTab' : 'other', h.name, t.phase === 'other' && t.name === h.name && t.moved);
    const failed = (reason) => {
        if (reason === 'denied') set('revoked');
        else if (t.phase === 'none' || t.phase === 'checking') set('unknown');
        return false;
    };

    // قراءة ثم كتابة مشروطة. force: أخذه من غيره (المدير، أو نافذة الحساب الأخرى)
    const claim = async (alive, force = false) => {
        const read = await coursesIO.turn.read();
        if (!alive()) return false;
        if (!read.ok) return failed(read.reason);
        const h = read.holder;
        const mine = !!h && isMe(h);
        // الخادم لا يرفض نافذة الحساب الثانية، فلا تكتب فوق صاحبة الدور من تلقاء نفسها
        if (h && !mine && !force && h.uid === who.current.uid) { seen(h); return false; }
        const res = await coursesIO.turn.write(me(), read.etag, force);
        if (!alive()) return false;
        if (res.ok) {
            if (mine && t.synced && t.phase === 'mine') return true;
            set('checking');
            // الأحدث أولاً ثم يُفتح التعديل
            const loaded = await work.current.acquire();
            if (!alive()) return false;
            if (loaded !== 'ok') { set(loaded === 'denied' ? 'revoked' : 'unknown'); return false; }
            t.synced = true;
            t.touched = Date.now();
            set('mine');
            work.current.send();
            return true;
        }
        if (res.reason === 'network') return failed('network');
        const again = await coursesIO.turn.read();
        if (!alive()) return false;
        if (!again.ok) return failed(again.reason);
        if (again.holder && !isMe(again.holder)) seen(again.holder);
        else set(res.reason === 'denied' ? 'revoked' : 'vacant');
        return false;
    };

    const enter = async (alive) => {
        const got = await claim(alive);
        if (!got && alive() && (t.phase === 'other' || t.phase === 'otherTab')) await work.current.observe();
    };

    // المطّلع: من صاحب الدور، وهل تغيّرت البيانات
    const watch = async (alive) => {
        const read = await coursesIO.turn.read();
        if (!alive()) return;
        if (!read.ok) { failed(read.reason); return; }
        const h = read.holder;
        const free = () => { if (t.phase !== 'paused') set('vacant'); };
        if (!h || isMe(h)) free();
        else if (h.uid !== who.current.uid) {
            // من لم يُجدَّد دوره لا يعرفه إلا الخادم: يُجرَّب أخذه ثم يُترك، ليبدأ المطّلع بيده
            const probe = await coursesIO.turn.write(me(), read.etag);
            if (probe.ok) await coursesIO.turn.remove(me());
            if (!alive()) return;
            if (probe.ok) free(); else seen(h);
        } else seen(h);
        await work.current.observe();
    };

    // يُحفظ المعلّق ثم يُحذف الدور
    const drop = async (next, alive) => {
        if (t.phase === 'none') return;
        const held = t.phase === 'mine' || t.phase === 'checking' || t.phase === 'unknown';
        if (t.phase === 'mine') await work.current.saveNow();
        // خرج أثناء الحفظ: leave تولّى الباقي
        if (!alive()) return;
        set(next);
        if (held) await coursesIO.turn.remove(me());
    };

    const tick = () => enqueue(async (alive) => {
        if (t.phase === 'mine') {
            if (Date.now() - t.touched > TURN_MS.idle) await drop('paused', alive);
            else await claim(alive);
        } else if (t.phase === 'unknown') await enter(alive);
        else if (WATCHING.includes(t.phase)) await watch(alive);
    });

    React.useEffect(() => {
        if (!viewing || !coursesIO.turn) return undefined;
        if (t.phase === 'none') set('checking');
        enqueue(enter);
        const touch = () => { t.touched = Date.now(); };
        ACTIVITY.forEach(e => window.addEventListener(e, touch, true));
        const timer = setInterval(tick, TURN_MS.tick);
        return () => {
            clearInterval(timer);
            ACTIVITY.forEach(e => window.removeEventListener(e, touch, true));
            enqueue(alive => drop('none', alive));
        };
    }, [viewing, coursesIO]);

    // حفظ رُفض أو تعارض: من صاحب الدور الآن؟ عند الرفض يتوقف التعديل فوراً
    const verify = (denied) => {
        if (!coursesIO.turn || t.phase !== 'mine') return;
        if (denied) set('checking');
        enqueue(async (alive) => {
            const read = await coursesIO.turn.read();
            if (!alive() || t.phase !== (denied ? 'checking' : 'mine')) return;
            if (!read.ok) { if (read.reason === 'denied') set('revoked'); else if (denied) set('unknown'); return; }
            const h = read.holder;
            if (h && !isMe(h)) set(h.uid === who.current.uid ? 'otherTab' : 'other', h.name, true);
            else if (denied) set(h ? 'revoked' : 'vacant');
        });
    };

    // الخروج: io مربوط بالجلسة الملتقطة قبل محوها. لا يُنتظر، فلا يعطّل الخروج
    const leave = (io, send) => {
        const had = t.phase !== 'none';
        const mine = t.phase === 'mine';
        const owner = me();
        t.gen += 1;
        t.synced = false;
        Object.assign(t, NO_TURN);
        setTurn(NO_TURN);
        if (!had) return;
        t.queue = t.queue.then(async () => {
            if (mine) await send(io);
            await io.turn.remove(owner);
        }).catch(() => {});
    };

    // أخذ الدور لعملية واحدة من خارج القسم (الاستبدال من نسخة احتياطية) ثم تركه
    const borrow = (ask, fn) => enqueue(async (alive) => {
        let got = await claim(alive);
        if (!got && alive() && (t.phase === 'other' || t.phase === 'otherTab') && ask(t.name)) got = await claim(alive, true);
        const ok = got ? await fn() : false;
        if (!viewingRef.current) await drop('none', alive);
        return ok;
    });

    const take = (force) => enqueue(alive => claim(alive, force));
    const holds = () => !coursesIO.turn || t.phase === 'mine';
    const whyNot = () => {
        if (holds()) return '';
        if (t.phase === 'other') return `لم يُحفظ شيء: ${t.moved ? 'انتقل التعديل إلى' : 'تعمل الآن'} «${t.name}»، والقسم للاطلاع.`;
        if (t.phase === 'vacant') return 'القسم للاطلاع: اضغط «ابدأ التعديل» أولاً.';
        if (t.phase === 'paused') return 'توقف التعديل: اضغط «تابع التعديل» أولاً.';
        if (t.phase === 'otherTab') return 'التعديل في نافذة أخرى لحسابك: اضغط «انقل التعديل إلى هنا».';
        if (t.phase === 'revoked') return 'سُحبت الصلاحية أو انتهت الجلسة: اخرج وادخل.';
        if (t.phase === 'unknown') return 'تعذّر التحقق من دور التعديل. تحقق من الاتصال.';
        return 'جارٍ التحقق من دور التعديل، أعد المحاولة بعد لحظة.';
    };
    const retry = () => { if (viewingRef.current && (t.phase === 'unknown' || t.phase === 'revoked')) enqueue(enter); };

    return { turn, tab: TAB, holds, whyNot, take, retry, verify, leave, borrow };
}
