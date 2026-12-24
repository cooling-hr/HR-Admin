import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FilterBar } from './FilterBar';
import { OrgTree } from './OrgTree';
import { buildNamesDoc } from './namesDoc';
import { describeFilters, hasFilters, UNSET } from '../../domain/staffStats';
import { tabHref } from '../shell/navSections';
import { focusMainSearch, isFinePointer, isModalOpen } from '../../ui/SearchBox';

const CHARTS = [['title', '🎖️', 'العناوين الوظيفية'], ['edu', '🎓', 'التحصيل الدراسي'], ['service', '📅', 'سنوات الخدمة'], ['site', '📍', 'المواقع']];

// الرسوم الأربعة: جواب عن سؤال فتظهر مع الفلتر وحده. الطول الباهت كل أصحاب القيمة، والملوّن المطابق منهم
const Charts = ({ ctx }) => {
    const { list, openZoom, stats } = ctx;
    const boxRef = useRef(null);
    const [size, setSize] = useState(0); // يتغير مع مقاس الشاشة والخط
    const signature = `${size}|${stats.all.length}|${list.length}`;
    const [fitted, setFitted] = useState({ signature: '', rows: Infinity });
    const max = fitted.signature === signature ? fitted.rows : Infinity;

    useEffect(() => {
        const again = () => setSize(s => s + 1);
        const observer = new ResizeObserver(again);
        const header = document.querySelector('header');
        if (header) observer.observe(header);
        window.addEventListener('resize', again);
        document.fonts?.addEventListener('loadingdone', again);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', again);
            document.fonts?.removeEventListener('loadingdone', again);
        };
    }, []);

    // على الشاشة العريضة تملأ الصفوف ما بقي من الارتفاع، وإن ضاق ظهر الأكبر ثم «و… غيرها»
    useLayoutEffect(() => {
        if (fitted.signature === signature) return;
        const box = boxRef.current;
        box.style.removeProperty('--rh');
        let rows = Infinity;
        const cards = [...box.children].map(card => [...card.querySelectorAll('.hm-bl')]);
        const most = Math.max(...cards.map(c => c.length));
        const foot = document.querySelector('.hm-foot');
        if (foot && most && window.innerWidth > 1180) {
            const spare = window.innerHeight - (foot.getBoundingClientRect().bottom + window.scrollY);
            const height = cards.find(c => c.length)[0].getBoundingClientRect().height;
            if (spare >= 0) box.style.setProperty('--rh', `${Math.min(42, height + Math.floor(spare / most))}px`);
            else rows = Math.max(4, most + Math.floor(spare / height));
        }
        setFitted({ signature, rows });
    });

    // عمود الأسماء بعرض أطولها
    useLayoutEffect(() => {
        [...boxRef.current.children].forEach(card => {
            card.style.setProperty('--lw', '0px');
            const widths = [...card.querySelectorAll('.hm-bl > span:first-child')].map(s => s.scrollWidth);
            card.style.setProperty('--lw', `${Math.max(0, ...widths) + 2}px`);
        });
    });

    return (
        <div ref={boxRef} className="hm-bls">
            {CHARTS.map(([dim, icon, label]) => {
                const now = new Map(stats.count(list, dim));
                const all = stats.count(stats.all, dim);
                const top = Math.max(1, ...all.map(x => x[1]));
                const shown = all.length > max ? all.slice(0, max - 1) : all;
                const rest = all.length - shown.length;
                return (
                    <section key={dim} className="hm-card">
                        <h2><button type="button" className="hm-ob" onClick={() => openZoom({ at: [], dim })}>{icon} {label}</button></h2>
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
    const { clearFilters, closeZoom, filters, openReport, openZoom, org, setFilters, stats, trail } = ctx;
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
    const openNames = (people) => openReport(() => buildNamesDoc(people, { edu: filters.edu.length > 0 || !!filters.gradYear }), '❌ خطأ في تحضير المعاينة: ');

    return (
        <div className={on ? 'hm hm-flt' : 'hm'}>
            <FilterBar ctx={{ filters, onClear: clear, openZoom, org, setFilters, stats }} />
            <section className="hm-org" aria-label={`هيكل ${org.terms.the} وأرقامها`}>
                <OrgTree ctx={{ asked: describeFilters(filters, org), list, on, openNames, openZoom, org, stats }} />
                {on && <Charts ctx={{ list, openZoom, stats }} />}
            </section>
        </div>
    );
};
