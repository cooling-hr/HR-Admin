import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FilterBar } from './FilterBar';
import { OrgTree } from './OrgTree';
import { ZoomPanel } from './ZoomPanel';
import { zoomKey } from './useHomeStats';
import { useFitBars } from './useFitBars';
import { buildNamesDoc, namesQuestion } from './namesDoc';
import { describeFilters, hasFilters, UNSET } from '../../domain/staffStats';
import { HOME_ELEMENTS, tabFromHash, tabHref } from '../shell/navSections';
import { focusMainSearch, isFinePointer, isModalOpen } from '../../ui/SearchBox';

const CHARTS = ['title', 'edu', 'service', 'site'];

// الرسوم الأربعة: جواب عن سؤال فتظهر مع الفلتر وحده. الطول الباهت كل أصحاب القيمة، والملوّن المطابق منهم
const Charts = ({ ctx }) => {
    const { list, openZoom, stats, still } = ctx;
    // بعد إغلاق المكبَّر تعود الرسوم في مكانها بلا صعود
    const [calm] = useState(still);
    const boxRef = useRef(null);
    const max = useFitBars(boxRef, `${stats.all.length}|${list.length}`);

    return (
        <div ref={boxRef} className={calm ? 'hm-bls hm-calm' : 'hm-bls'}>
            {CHARTS.map(dim => {
                const [icon, label] = HOME_ELEMENTS[dim];
                const now = new Map(stats.count(list, dim));
                const all = stats.count(stats.all, dim);
                const top = Math.max(1, ...all.map(x => x[1]));
                const shown = all.length > max ? all.slice(0, max - 1) : all;
                const rest = all.length - shown.length;
                return (
                    <section key={dim} className="hm-card">
                        <h2><button type="button" className="hm-ob" data-zoom-from={zoomKey({ at: [], dim })}
                            onClick={e => openZoom({ at: [], dim }, e.currentTarget)}><span aria-hidden="true">{icon}</span> {label}</button></h2>
                        {shown.map(([value, n]) => {
                            const m = now.get(value) || 0;
                            return (
                                <div key={value} className={`hm-bl${value === UNSET ? ' hm-na' : ''}${m ? '' : ' hm-z'}`}>
                                    <span title={value}>{value}</span>
                                    <span className="hm-b"><i style={{ '--w': n / top, '--m': `${m / n * 100}%` }} /><b>{m}</b><em>من {n}</em></span>
                                </div>
                            );
                        })}
                        {rest > 0 && <div className="hm-bl hm-mo">و{rest === 2 ? 'اثنان' : rest} غيرها</div>}
                    </section>
                );
            })}
        </div>
    );
};

// الرئيسية إحصاءات فقط: صف الفلاتر، ثم الشعبة ووحداتها، ومع الفلتر الرسوم الأربعة
export const HomeScreen = ({ ctx }) => {
    const { clearFilters, closeZoom, filters, goZoom, openerOf, openReport, openZoom, org, setFilters, sideZoom, stats, trail } = ctx;
    const on = hasFilters(filters);

    const clear = () => {
        clearFilters();
        // على اللمس لا تُفتح لوحة المفاتيح، فيبقى التركيز في صف الفلاتر
        if (isFinePointer()) focusMainSearch();
        else document.querySelector('[data-filter]')?.focus({ preventScroll: true });
    };

    // Esc خطوة في كل ضغطة: النافذة وقائمة الفلتر ونص البحث أولاً (مستمعوها أسبق أو يُعرفون من الصفحة)، ثم التكبير، ثم الفلاتر
    const escapeRef = useRef(null);
    escapeRef.current = { clear, closeZoom, zoomed: trail.length > 0, on };
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isModalOpen()) return;
            const el = document.activeElement;
            if (el && !el.hasAttribute('data-main-search') && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
            const now = escapeRef.current;
            if (!now.zoomed && !now.on) return;
            e.preventDefault();
            if (now.zoomed) now.closeZoom(); else now.clear();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    // الفتح: إلى أعلى وعلى العنوان. الإغلاق: موضع التمرير والتركيز إلى ما نُقر
    const depthRef = useRef(trail.length);
    const zoomedRef = useRef(trail.length > 0);
    if (trail.length) zoomedRef.current = true;
    else if (!on) zoomedRef.current = false;
    useLayoutEffect(() => {
        const before = depthRef.current;
        depthRef.current = trail.length;
        // عند الذهاب إلى تبويب آخر يُغلق المكبَّر، والتمرير والتركيز هناك لغيرنا
        if (before === trail.length || tabFromHash(window.location.hash) !== 'home') return;
        const opened = trail.length > before;
        const back = opened ? null : openerOf(trail.length);
        window.scrollTo({ top: back?.scroll || 0, behavior: 'auto' });
        if (document.activeElement?.hasAttribute('data-main-search')) return; // من يكتب لا يُنزع منه المؤشر
        const target = (back && document.querySelector(back.selector)) || document.querySelector('main [data-home-title]');
        target?.focus({ preventScroll: true });
    }, [trail.length]);

    if (!stats.all.length) {
        return (
            <div className="hm">
                <p className="hm-empty">
                    <span data-home-title="" tabIndex={-1}>لا بيانات منتسبين بعد.</span> ابدأ من <a href={tabHref('files')}>«استيراد وتصدير»</a>
                </p>
            </div>
        );
    }

    const list = stats.filter(filters);
    const openNames = (people, question) => openReport(() => buildNamesDoc(people, namesQuestion(stats, org, people, { filters, ...question })), '❌ خطأ في تحضير المعاينة: ');

    if (trail.length) {
        return (
            <div className="hm hm-stg">
                <ZoomPanel ctx={{ filters, goZoom, openNames, openZoom, org, sideZoom, stats, trail }} />
            </div>
        );
    }

    return (
        <div className={on ? 'hm hm-flt' : 'hm'}>
            <FilterBar ctx={{ filters, onClear: clear, openZoom, org, setFilters, stats }} />
            <section className="hm-org" aria-label={`هيكل ${org.terms.the} وأرقامها`}>
                <OrgTree ctx={{ asked: describeFilters(filters, org), list, on, openNames, openZoom, org, stats }} />
                {on && <Charts ctx={{ list, openZoom, stats, still: zoomedRef.current }} />}
            </section>
        </div>
    );
};
