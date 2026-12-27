import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DIMS, hasFilters, titleWord, wordFor } from '../../domain/staffStats';

const FILTERS = [
    ['title', '🎖️', 'العنوان الوظيفي'], ['unit', '🏢', 'الوحدة'], ['site', '📍', 'الموقع'], ['work', '⏰', 'طبيعة العمل'],
    ['edu', '🎓', 'التحصيل'], ['gender', '👫', 'الجنس'], ['service', '📅', 'سنوات الخدمة'], ['years', '🏫', 'التخرج والتعيين']
];

// ما يُكتب على زر الفلتر المختار؛ والفارغ يعني أنه غير مختار
const chosenLabel = (key, name, filters, org) => {
    if (key === 'years') return [filters.gradYear && `تخرج ${filters.gradYear}`, filters.hireYear && `تعيين ${filters.hireYear}`].filter(Boolean).join('، ');
    if (key === 'title' && filters.titleText.trim()) return `كل «${titleWord(filters.titleText)}»`;
    const values = filters[key];
    if (values.length === 1) return wordFor(key, values[0], org);
    return values.length ? `${name}: ${values.length}` : '';
};

// صف الفلاتر وقوائمه. onClear يمسح الكل ويعيد المؤشر إلى البحث
export const FilterBar = ({ ctx }) => {
    const { filters, onClear, openZoom, org, setFilters, stats } = ctx;
    const [open, setOpen] = useState(null);
    const barRef = useRef(null);
    const popRef = useRef(null);
    const keyRef = useRef(null);
    const active = hasFilters(filters);

    const opener = (key) => barRef.current?.querySelector(`[data-filter="${key}"]`);
    const shut = () => { opener(open)?.focus({ preventScroll: true }); setOpen(null); };

    useEffect(() => {
        if (!open) return undefined;
        popRef.current?.querySelector('input, button')?.focus({ preventScroll: true });
        const onDown = (e) => { if (!e.target.closest('.hm-pkw')) setOpen(null); };
        const onKey = (e) => {
            // النافذة أولاً ثم القائمة
            if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || document.querySelector('.fixed.inset-0, .preview-overlay')) return;
            e.preventDefault();
            opener(open)?.focus({ preventScroll: true });
            setOpen(null);
        };
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    // القائمة لا تخرج عن المحتوى، وتلميح Esc يختفي إذا ضاق السطر
    useLayoutEffect(() => {
        const bar = barRef.current;
        const fit = () => {
            const pop = popRef.current;
            if (pop) {
                pop.style.translate = '';
                const r = pop.getBoundingClientRect();
                const max = document.documentElement.clientWidth - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--rail-w')) || 0) - 8;
                if (r.left < 8) pop.style.translate = `${8 - r.left}px 0`;
                else if (r.right > max) pop.style.translate = `${max - r.right}px 0`;
            }
            const kbd = keyRef.current;
            if (kbd) {
                kbd.hidden = false;
                kbd.hidden = [...bar.querySelectorAll('.hm-on')].some(x => x.scrollWidth > x.clientWidth + 1) || bar.scrollWidth > bar.clientWidth;
            }
            bar.parentElement.style.setProperty('--hm-fb', `${bar.offsetHeight}px`);
        };
        fit();
        document.fonts?.ready.then(() => { if (bar.isConnected) fit(); });
        window.addEventListener('resize', fit);
        return () => window.removeEventListener('resize', fit);
    });

    const clearOne = (key) => {
        setFilters(f => key === 'years' ? { ...f, gradYear: '', hireYear: '' } : key === 'title' ? { ...f, title: [], titleText: '' } : { ...f, [key]: [] });
    };
    // اختيار عنوان بعينه يلغي الكلمة المكتوبة، والكتابة تلغي المختار
    const toggle = (key, value) => setFilters(f => ({
        ...f,
        [key]: f[key].includes(value) ? f[key].filter(v => v !== value) : [...f[key], value],
        ...(key === 'title' ? { titleText: '' } : {})
    }));

    const yearField = (field, label, sample) => (
        <label className="hm-ty">{label}
            <input value={filters[field]} placeholder={sample} inputMode="numeric" maxLength={4} autoComplete="off"
                onChange={e => { const value = e.target.value; setFilters(f => ({ ...f, [field]: value })); }} />
        </label>
    );

    const options = (key) => {
        const counts = new Map(stats.count(stats.filter(filters, key), key));
        return (
            <ul>
                {stats.options(key).map(value => (
                    <li key={value}>
                        <button type="button" aria-pressed={filters[key].includes(value)} onClick={() => toggle(key, value)}>
                            <i className="hm-cb" />
                            <span>{(key === 'unit' && org.units.find(u => u.name === value)?.shortName) || value}</span>
                            <b>{counts.get(value) || 0}</b>
                        </button>
                    </li>
                ))}
            </ul>
        );
    };

    return (
        <div ref={barRef} className="hm-fb" role="group" aria-label="فلاتر الإحصاء">
            {FILTERS.map(([key, icon, name]) => {
                const label = chosenLabel(key, name, filters, org);
                return (
                    <div key={key} className="hm-pkw">
                        <button type="button" data-filter={key} className={label ? 'hm-fl hm-on' : 'hm-fl'} title={label || undefined}
                            aria-haspopup="dialog" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
                            <span aria-hidden="true">{icon}</span> <span className="hm-fn">{label || name}</span> <i aria-hidden="true">▾</i>
                        </button>
                        {open === key && (
                            <div ref={popRef} className="hm-pop" role="dialog" aria-label={name}>
                                {key === 'years' ? (
                                    <>{yearField('gradYear', 'سنة التخرج', '2005')}{yearField('hireYear', 'سنة التعيين', '2010')}</>
                                ) : (
                                    <>
                                        {key === 'title' && (
                                            <input className="hm-word" value={filters.titleText} placeholder="كلمة في العنوان: مهندس، فني" aria-label="كلمة في العنوان" autoComplete="off"
                                                onChange={e => { const titleText = e.target.value; setFilters(f => ({ ...f, title: [], titleText })); }} />
                                        )}
                                        {options(key)}
                                    </>
                                )}
                                {DIMS.includes(key) && (
                                    <button type="button" className="hm-lk" onClick={() => { setOpen(null); openZoom({ at: [], dim: key }, opener(key)); }}>
                                        <span aria-hidden="true">📊</span> {key === 'unit' ? 'تفاصيل الوحدات' : 'العدد في كل وحدة'}
                                    </button>
                                )}
                                <div className="hm-pf">
                                    <button type="button" disabled={!label} onClick={() => { clearOne(key); shut(); }}>إلغاء هذا الفلتر</button>
                                    <button type="button" onClick={shut}>إغلاق</button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })}
            {active && (
                <button type="button" className="hm-fl hm-clr" onClick={onClear} aria-label="مسح الفلاتر" title="مسح الفلاتر (Esc)">
                    <span aria-hidden="true">✕</span> مسح<span className="hm-wide"> الفلاتر</span><kbd ref={keyRef} aria-hidden="true">Esc</kbd>
                </button>
            )}
        </div>
    );
};
