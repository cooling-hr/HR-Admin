import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createStaffStats, EMPTY_FILTERS } from '../../domain/staffStats';
import { tabFromHash } from '../shell/navSections';

// هوية العنصر المكبَّر: يُعلَّم بها ما يفتحه، فيعود التركيز إليه عند الإغلاق
export const zoomKey = (zoom) => JSON.stringify([zoom.at, zoom.dim || '']);

const BOX = '.hm-uc, .hm-sx, .hm-rn, .hm-card, tr'; // ما يكبر من مكانه
const card = () => document.querySelector('[data-zoom-card]');

// الحركة اختيارية. الاسم يوضع قبلها ويُنزع بعدها لأنه ينشئ سياق تراص
const morph = (source, update, target) => {
    if (!document.startViewTransition || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return; }
    const named = [];
    const name = (el) => { if (el) { el.style.viewTransitionName = 'hm-zoom'; named.push(el); } };
    const strip = () => named.forEach(el => { el.style.viewTransitionName = ''; });
    name(source);
    const transition = document.startViewTransition(() => {
        strip();
        flushSync(update);
        name(target?.());
    });
    // نقرة ثانية بسرعة تقطع الحركة فيُرفض وعدها
    const quiet = () => {};
    transition.ready.catch(quiet);
    transition.updateCallbackDone.catch(quiet);
    transition.finished.then(strip, strip);
};

// حالة الرئيسية: الأعداد والفلاتر ومسار التكبير. تُستدعى في StaffSystem فتبقى بعد الخروج من الرئيسية والعودة.
// staff هنا نسخة «اليوم» لا السجل الخام. closeOverlay تغلق ما فوق المكبَّر وتقول هل أغلقت شيئاً.
export const useHomeStats = ({ staff, org, navTab, closeOverlay }) => {
    const stats = useMemo(() => createStaffStats(staff, org), [staff, org]);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const clearFilters = () => setFilters(EMPTY_FILTERS);

    // trail: ما كُبِّر بالترتيب، كل عنصر { at, dim? }. المسار كله في حالة سجل المتصفح، وبلا أسماء منتسبين
    const [trail, setTrail] = useState([]);
    const trailRef = useRef(trail);
    const openersRef = useRef([]); // لكل عمق: ما نُقر وموضع التمرير
    const live = useRef(null);
    live.current = { navTab, closeOverlay };

    const apply = (next, { source, target, still } = {}) => {
        trailRef.current = next;
        if (still) setTrail(next);
        else morph(source, () => setTrail(next), target);
    };
    const openerOf = (depth) => openersRef.current[depth];
    const inHistory = () => window.history.state?.homeTrail?.length === trailRef.current.length;

    const openZoom = (zoom, sourceEl) => {
        const next = [...trailRef.current, zoom];
        const filter = sourceEl?.dataset.filter;
        openersRef.current[next.length - 1] = {
            selector: filter ? `[data-filter="${filter}"]` : `[data-zoom-from="${CSS.escape(zoomKey(zoom))}"]`,
            scroll: window.scrollY
        };
        // المتصفح قد يرفض (كثرة الاستدعاء أو file://)، فيبقى المسار في الحالة وحدها
        try { window.history.pushState({ homeTrail: next }, ''); } catch (e) { /* يعمل الإغلاق بدونه */ }
        apply(next, { source: sourceEl?.closest(BOX), target: card });
    };

    // الرجوع إلى عمق: عبر السجل إن كان يعرفه (والباقي في popstate)، وإلا بقصّ المسار
    const goZoom = (depth) => {
        const now = trailRef.current;
        if (depth >= now.length) return false;
        if (inHistory()) window.history.go(depth - now.length);
        else apply(now.slice(0, depth), { source: card(), target: () => document.querySelector(openerOf(depth)?.selector)?.closest(BOX) });
        return true;
    };
    const closeZoom = () => goZoom(trailRef.current.length - 1);
    const closeAll = () => goZoom(0);
    // عند الدخول: الحالة وحدها بلا رجوع في السجل
    const resetZoom = () => { openersRef.current = []; apply([], { still: true }); };

    // العنصر المجاور ليس خطوة رجوع
    const sideZoom = (zoom) => {
        const next = [...trailRef.current.slice(0, -1), zoom];
        try { if (inHistory()) window.history.replaceState({ homeTrail: next }, ''); } catch (e) { /* تبقى الخطوة القديمة */ }
        apply(next, { still: true });
    };

    useEffect(() => {
        const onPop = (event) => {
            const next = Array.isArray(event.state?.homeTrail) ? event.state.homeTrail : [];
            const now = trailRef.current;
            const atHome = live.current.navTab === 'home' && tabFromHash(window.location.hash) === 'home';
            // زر الرجوع ونافذة الأسماء فوق المكبَّر: تُغلق وحدها ويُعاد ما سُحب من السجل
            if (atHome && now.length && live.current.closeOverlay()) {
                try { window.history.pushState({ homeTrail: now }, ''); } catch (e) { /* يبقى المكبَّر في الحالة */ }
                return;
            }
            if (JSON.stringify(next) === JSON.stringify(now)) return;
            const closing = next.length < now.length;
            apply(next, {
                still: !atHome || event.hasUAVisualTransition,
                source: closing ? card() : null,
                target: closing ? () => document.querySelector(openerOf(next.length)?.selector)?.closest(BOX) : card
            });
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    return { stats, filters, setFilters, clearFilters, trail, openZoom, closeZoom, closeAll, goZoom, sideZoom, resetZoom, openerOf };
};
