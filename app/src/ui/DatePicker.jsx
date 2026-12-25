import React, { useEffect, useId, useRef, useState } from 'react';
import { ARABIC_MONTH_NAMES as MONTHS, localDateStr } from '../core/dates';
import { PickerFooter, PickerPopover, arrowCls, cellFocusCls, cellStateCls, usePickerShell } from './pickerShell';

// منتقي التاريخ الموحد (يحل محل حقل التاريخ الأصلي والمنتقي القديم بـ DOM خالص): حقل نصي بصيغة
// YYYY-MM-DD يقبل الكتابة، ونافذة بشكل منتقي الشهر MonthPicker نفسه (الغلاف pickerShell المشترك):
// الشهر والسنة في الرأس، وأسماء الأيام من السبت إلى الجمعة، وشبكة الأيام. القيمة والناتج YYYY-MM-DD أو ''.
const POP_W = 300;
const WEEKDAYS = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
const YEARS_PER_PAGE = 12;

const pad = (n) => String(n).padStart(2, '0');
const fmt = (y, mo, d) => `${y}-${pad(mo + 1)}-${pad(d)}`;
const parseDay = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return null;
    const y = +m[1], mo = +m[2] - 1, d = +m[3];
    const dt = new Date(y, mo, d);
    // رفض التواريخ غير الموجودة (30 شباط) التي يصحّحها Date بصمت
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return { y, mo, d };
};
const addDaysStr = (v, n) => {
    const p = parseDay(v);
    const dt = new Date(p.y, p.mo, p.d + n);
    return fmt(dt.getFullYear(), dt.getMonth(), dt.getDate());
};
const daysIn = (y, mo) => new Date(y, mo + 1, 0).getDate();

export const DateField = ({ value, onChange, min, max, id, ariaLabel, title, className = '', clearable = false, clearLabel, disabled = false, required = false, placeholder = 'YYYY-MM-DD', trigger = null }) => {
    const sel = parseDay(value);
    const todayStr = localDateStr();
    const today = parseDay(todayStr);
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState('days');           // days | months | years
    const [view, setView] = useState({ y: (sel || today).y, mo: (sel || today).mo });
    const [text, setText] = useState(null);           // ما يكتبه المستخدم قبل اكتمال التاريخ؛ null = يُعرض value
    const popId = useId();
    const anchorRef = useRef(null);
    const inputRef = useRef(null);
    const focusGridRef = useRef(true);

    const inRange = (s) => (!min || s >= min) && (!max || s <= max);
    const monthInRange = (y, mo) => (!min || fmt(y, mo, daysIn(y, mo)) >= min) && (!max || fmt(y, mo, 1) <= max);
    const yearInRange = (y) => (!min || `${y}-12-31` >= min) && (!max || `${y}-01-01` <= max);

    const openPop = (focusGrid) => {
        focusGridRef.current = focusGrid;
        const s = parseDay(value) || today;
        setView({ y: s.y, mo: s.mo });
        setMode('days');
        setOpen(true);
    };
    const close = (refocus) => {
        setOpen(false);
        if (refocus) inputRef.current?.focus();
    };

    const { popRef, pos } = usePickerShell({
        open,
        anchorRef,
        onClose: close,
        width: POP_W,
        relayoutKey: `${mode}-${view.y}-${view.mo}`,
        initialFocus: (pop) => (focusGridRef.current
            ? (pop?.querySelector('[data-selected="1"]:not([disabled])') || pop?.querySelector('[data-day]:not([disabled]), [data-month]:not([disabled]), [data-year]:not([disabled])'))
            : null),
    });

    // تبديل الشبكة (أيام/أشهر/سنوات) يزيل الزر المركَّز، فينقل التركيز إلى الشبكة الجديدة وإلا ذهب إلى body
    // فتعطّل Escape وTab (Codex على b87ddbd). لا يعمل عند الفتح نفسه: هناك التركيز الأولي للغلاف (ويبقى في الحقل عند النقر عليه).
    const shownModeRef = useRef(null);
    useEffect(() => {
        if (!open) { shownModeRef.current = null; return; }
        const prev = shownModeRef.current;
        shownModeRef.current = mode;
        if (prev === null || prev === mode) return;
        // كتابة تاريخ صحيح تعيد الشبكة إلى الأيام: التركيز يبقى في حقل الكتابة
        if (document.activeElement?.matches?.('[data-picker-input]')) return;
        setTimeout(() => {
            const pop = popRef.current;
            (pop?.querySelector('[data-selected="1"]:not([disabled])') || pop?.querySelector('[data-day]:not([disabled]), [data-month]:not([disabled]), [data-year]:not([disabled])'))?.focus();
        }, 0);
    }, [open, mode]);

    const pickDay = (s) => {
        setText(null);
        onChange(s);
        close(true);
    };

    const onInputChange = (e) => {
        const v = e.target.value;
        setText(v);
        if (v === '') { if (clearable) onChange(''); return; }
        if (parseDay(v) && inRange(v)) {
            onChange(v);
            if (open) { const p = parseDay(v); setView({ y: p.y, mo: p.mo }); setMode('days'); }
        }
    };
    const onInputKey = (e) => {
        if (disabled) return;
        if (e.key === 'Enter' && !open) { e.preventDefault(); openPop(true); }
        else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); openPop(true); }
        else if (e.key === 'ArrowDown' && open) { e.preventDefault(); { const pop = popRef.current; (pop?.querySelector('[data-selected="1"]:not([disabled])') || pop?.querySelector('[data-day]:not([disabled]), [data-month]:not([disabled]), [data-year]:not([disabled])'))?.focus(); } }
    };

    const stepMonth = (n) => setView(v => {
        const abs = v.y * 12 + v.mo + n;
        const y = Math.floor(abs / 12);
        return { y, mo: abs - y * 12 };
    });
    const pageStart = Math.floor(view.y / YEARS_PER_PAGE) * YEARS_PER_PAGE;

    const onPrev = () => (mode === 'days' ? stepMonth(-1) : mode === 'months' ? setView(v => ({ ...v, y: v.y - 1 })) : setView(v => ({ ...v, y: v.y - YEARS_PER_PAGE })));
    const onNext = () => (mode === 'days' ? stepMonth(1) : mode === 'months' ? setView(v => ({ ...v, y: v.y + 1 })) : setView(v => ({ ...v, y: v.y + YEARS_PER_PAGE })));
    const prevLabel = mode === 'days' ? 'الشهر السابق' : mode === 'months' ? 'السنة السابقة' : 'السنوات السابقة';
    const nextLabel = mode === 'days' ? 'الشهر التالي' : mode === 'months' ? 'السنة التالية' : 'السنوات التالية';

    // الأسهم في شبكة الأيام باتجاه RTL: اليسار اليوم التالي، والأسفل بعد 7 أيام؛ الخروج من الشهر ينقل العرض
    const onDayKey = (e) => {
        const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
        const cur = e.target?.dataset?.day;
        if (!step || !cur) return;
        e.preventDefault();
        const next = addDaysStr(cur, step);
        if (!inRange(next)) return;
        const p = parseDay(next);
        setView({ y: p.y, mo: p.mo });
        setTimeout(() => popRef.current?.querySelector(`[data-day="${next}"]`)?.focus(), 0);
    };

    const cellCls = (isSel, isNow, extra = '') => `rounded-lg text-xs font-bold leading-tight cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${cellFocusCls} ${cellStateCls(isSel, isNow)} ${extra}`;
    const headBtnCls = 'h-9 px-2 rounded-lg text-base font-black text-[color:var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]';

    const renderDays = () => {
        const lead = (new Date(view.y, view.mo, 1).getDay() + 1) % 7;   // بداية الأسبوع السبت
        const n = daysIn(view.y, view.mo);
        const cells = [];
        for (let i = 0; i < lead; i++) cells.push(<span key={`e${i}`} />);
        for (let d = 1; d <= n; d++) {
            const s = fmt(view.y, view.mo, d);
            const isSel = s === value;
            const isNow = s === todayStr;
            cells.push(
                <button
                    key={s}
                    type="button"
                    data-day={s}
                    data-selected={isSel ? '1' : undefined}
                    disabled={!inRange(s)}
                    aria-pressed={isSel ? 'true' : 'false'}
                    aria-label={`${d} ${MONTHS[view.mo]} ${view.y}${isNow ? ' (اليوم)' : ''}`}
                    aria-current={isNow ? 'date' : undefined}
                    onClick={() => pickDay(s)}
                    className={cellCls(isSel, isNow, 'min-h-[38px] font-mono')}
                >
                    {d}
                </button>
            );
        }
        return (
            <>
                <div className="grid grid-cols-7 gap-1 mb-1">
                    {WEEKDAYS.map((w, i) => (
                        <span key={w} className={`text-center text-[10px] font-bold ${i === 0 || i === 6 ? 'text-[color:var(--ink-2)] opacity-60' : 'text-[color:var(--ink-2)]'}`}>{w}</span>
                    ))}
                </div>
                <div className="grid grid-cols-7 gap-1" onKeyDown={onDayKey}>{cells}</div>
            </>
        );
    };

    const renderMonths = () => (
        <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((name, mo) => {
                const isSel = !!sel && sel.y === view.y && sel.mo === mo;
                const isNow = today.y === view.y && today.mo === mo;
                return (
                    <button
                        key={mo}
                        type="button"
                        data-month={mo}
                        data-selected={isSel ? '1' : undefined}
                        disabled={!monthInRange(view.y, mo)}
                        aria-pressed={isSel ? 'true' : 'false'}
                        aria-current={isNow ? 'date' : undefined}
                        aria-label={`${name} ${view.y}`}
                        onClick={() => { setView(v => ({ ...v, mo })); setMode('days'); }}
                        className={cellCls(isSel, isNow, 'min-h-[40px] py-2 px-1 whitespace-nowrap')}
                    >
                        {name}
                    </button>
                );
            })}
        </div>
    );

    const renderYears = () => (
        <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: YEARS_PER_PAGE }, (_, i) => pageStart + i).map((y) => {
                const isSel = !!sel && sel.y === y;
                const isNow = today.y === y;
                return (
                    <button
                        key={y}
                        type="button"
                        data-year={y}
                        data-selected={isSel ? '1' : undefined}
                        disabled={!yearInRange(y)}
                        aria-pressed={isSel ? 'true' : 'false'}
                        aria-current={isNow ? 'date' : undefined}
                        aria-label={String(y)}
                        onClick={() => { setView(v => ({ ...v, y })); setMode('months'); }}
                        className={cellCls(isSel, isNow, 'min-h-[40px] py-2 px-1 font-mono')}
                    >
                        {y}
                    </button>
                );
            })}
        </div>
    );

    // نص يُكتب ولم يصر تاريخاً مقبولاً: حدّ أحمر وaria-invalid وسبب، فلا يمرّ الرجوع إلى القيمة السابقة عند blur بصمت (Codex)
    const invalid = text !== null && text !== '' && !(parseDay(text) && inRange(text));
    const invalidTitle = 'تاريخ غير صالح بصيغة السنة-الشهر-اليوم، أو خارج المدى المسموح؛ يعود إلى القيمة السابقة عند الخروج';

    const popover = open && (
        <PickerPopover popRef={popRef} id={popId} pos={pos} label={ariaLabel ? `${ariaLabel}: اختيار التاريخ` : 'اختيار التاريخ'}>
            <div className="flex items-center justify-between mb-2">
                <button type="button" className={arrowCls} onClick={onPrev} aria-label={prevLabel} title={prevLabel}><span aria-hidden="true">›</span></button>
                <span className="flex items-center gap-1" aria-live="polite">
                    {mode === 'years' ? (
                        <span className="text-base font-black font-mono">{pageStart} - {pageStart + YEARS_PER_PAGE - 1}</span>
                    ) : (
                        <>
                            {mode === 'days'
                                ? <button type="button" className={headBtnCls} onClick={() => setMode('months')} aria-label="اختيار الشهر">{MONTHS[view.mo]}</button>
                                : null}
                            <button type="button" className={`${headBtnCls} font-mono`} onClick={() => setMode('years')} aria-label="اختيار السنة">{view.y}</button>
                        </>
                    )}
                </span>
                <button type="button" className={arrowCls} onClick={onNext} aria-label={nextLabel} title={nextLabel}><span aria-hidden="true">‹</span></button>
            </div>
            {mode === 'days' ? renderDays() : mode === 'months' ? renderMonths() : renderYears()}
            {trigger && (
                <label className="flex items-center justify-between gap-2 mt-2 text-xs font-bold text-[color:var(--ink-2)]">
                    أو اكتب التاريخ
                    <input type="text" dir="ltr" autoComplete="off" data-picker-input="" value={text ?? (value || '')} placeholder={placeholder}
                        onBlur={() => setText(null)} onChange={onInputChange}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (parseDay(e.target.value) && inRange(e.target.value)) close(true); } }}
                        title={invalid ? invalidTitle : undefined}
                        aria-invalid={invalid ? 'true' : undefined}
                        style={invalid ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 1px var(--danger)' } : undefined}
                        className="w-[9rem] h-9 rounded-lg border border-[color:var(--border-strong)] bg-[var(--ground)] text-[color:var(--ink)] text-center text-sm font-mono outline-none focus:border-[color:var(--action)]" />
                </label>
            )}
            <PickerFooter
                nowLabel="اليوم"
                nowDisabled={!inRange(todayStr)}
                onNow={() => pickDay(todayStr)}
                showClear={clearable && !!value}
                clearLabel={clearLabel}
                onClear={() => { setText(null); onChange(''); close(true); }}
                onClose={() => close(true)}
            />
        </PickerPopover>
    );

    // زر يسمّي اليوم بدل حقل الكتابة (DateStepper): حقل الكتابة حينئذ داخل النافذة
    if (trigger) {
        return (
            <>
                <button type="button" ref={(el) => { anchorRef.current = el; inputRef.current = el; }} disabled={disabled}
                    onClick={() => (open ? close(true) : openPop(true))} title={title} className={className}
                    aria-haspopup="dialog" aria-controls={open ? popId : undefined} aria-expanded={open ? 'true' : 'false'}>
                    {trigger}
                </button>
                {popover}
            </>
        );
    }

    const full = /\bw-full\b/.test(className);
    return (
        <>
            <span ref={anchorRef} className={`relative ${full ? 'block w-full' : 'inline-block'}`}>
                <input
                    ref={inputRef}
                    id={id}
                    data-picker-input=""
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    value={text ?? (value || '')}
                    placeholder={placeholder}
                    disabled={disabled}
                    required={required}
                    onBlur={() => setText(null)}
                    onClick={() => { if (!disabled && !open) openPop(false); }}
                    onChange={onInputChange}
                    onKeyDown={onInputKey}
                    aria-label={ariaLabel}
                    aria-haspopup="dialog"
                    aria-controls={open ? popId : undefined}
                    aria-expanded={open ? 'true' : 'false'}
                    title={invalid ? invalidTitle : title}
                    aria-invalid={invalid ? 'true' : undefined}
                    style={invalid ? { paddingLeft: '2rem', borderColor: 'var(--danger)', boxShadow: '0 0 0 1px var(--danger)' } : { paddingLeft: '2rem' }}
                    className={className}
                />
                <button
                    type="button"
                    tabIndex={-1}
                    disabled={disabled}
                    onClick={() => (open ? close(true) : openPop(true))}
                    aria-label={ariaLabel ? `${ariaLabel}: فتح التقويم` : 'فتح التقويم'}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 text-base leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <span aria-hidden="true">📅</span>
                </button>
            </span>
            {popover}
        </>
    );
};
