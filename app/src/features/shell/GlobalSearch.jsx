import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getTripleName, looseArabic, matchesStaffSearch, normalizeArabicForSearch, normalizeJobNumber } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { matchesOtherFields, matchesRecordText } from '../../domain/staffSearch';
import { useArabicGuess, ArabicGuessHint, useSlashShortcut, isModalOpen, isFinePointer, revealFirstSearchHit } from '../../ui/SearchBox';
import { NAV_SECTIONS, findTab } from './navSections';

const MAX_PEOPLE = 6;
const MAX_OTHER_TABS = 4;
// المواضع التي يُفتح فيها المنتسب، وموضع القسم الحالي أولها
const PLACES = [
    { id: 'file', icon: '🧑‍💼', label: 'ملفه' },
    { id: 'daily', icon: '🕒', label: 'موقفه' },
    { id: 'water', icon: '💧', label: 'الماء' },
    { id: 'safety', icon: '🦺', label: 'السلامة' },
    { id: 'card', icon: '🪪', label: 'بطاقته' }
];
const SECTION_PLACE = { attendance: 'daily', water: 'water', safety: 'safety' };
// النص الدلالي يقول ما يحدث عند اختيار اسم في المكان المفتوح
const SECTION_HINT = {
    people: 'اكتب اسماً لفتح ملفه',
    attendance: 'اكتب اسماً لفتح موقفه',
    water: 'اكتب اسماً لفتح حصته من الماء',
    safety: 'اكتب اسماً لفتح تجهيزاته',
    data: 'اكتب اسم منتسب أو وظيفة'
};
const TABS = NAV_SECTIONS.flatMap(section => section.tabs.map(tab => ({ section, tab })));

const ROW = 'w-full text-right px-3 py-2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--action)]';

// صندوق البحث الواحد في الشريط العلوي: منتسبون ووظائف، وتصفية الجدول المفتوح.
// لا يُحسب شيء من المطابقات إلا والقائمة مفتوحة وفيها نص.
export const GlobalSearch = ({ ctx }) => {
    const { applyTableFilter, clearTableFilter, countInTable, dailyReportDate, getEmployeeDailyStatus, navTab, openEmployeeIn, openRecordSearch, openTab, org, staff, tableFilter } = ctx;
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [revealTick, setRevealTick] = useState(0);
    const [focused, setFocused] = useState(false);
    const [finePointer] = useState(isFinePointer);
    const [listPlace, setListPlace] = useState(null);
    const inputRef = useRef(null);
    const boxRef = useRef(null);
    const changeQuery = (value) => { setQuery(value); setActive(0); setOpen(true); };
    const { guess, apply, handleKey } = useArabicGuess(query, changeQuery, inputRef);
    useSlashShortcut(true);

    const text = query.trim();
    // من حرفين، أو رقم واحد
    const enough = (text.length >= 2 || /^\d$/.test(normalizeJobNumber(text))) && !!normalizeArabicForSearch(text);
    const listOpen = open && enough && !guess;
    const sectionId = findTab(navTab)?.section.id;
    const place = SECTION_PLACE[sectionId] || 'file';
    const sampleUnit = (org.units[3] || org.units[org.units.length - 1])?.shortName;
    const hint = SECTION_HINT[sectionId] || `اسم، أو ما تريد عدده: ${['مهندس', 'إناث', sampleUnit].filter(Boolean).join('، ')}`;
    // في الموقف اليومي يُعرض موقف اليوم المفتوح، وهو اليوم الذي يفتحه الاختيار
    const today = localDateStr();
    const day = navTab === 'daily' ? dailyReportDate : today;
    const dayLabel = day === today ? 'اليوم' : day;

    const items = [];
    let morePeople = 0;
    if (listOpen) {
        const people = staff.filter(s => matchesStaffSearch(s, text));
        morePeople = Math.max(0, people.length - MAX_PEOPLE);
        people.slice(0, MAX_PEOPLE).forEach(emp => items.push({ type: 'person', key: 'p' + emp.id, emp, name: getTripleName(emp.name) }));
        const loose = looseArabic(text);
        const tabItem = ({ section, tab }) => ({ type: 'tab', key: 't' + tab.id, section, tab, name: tab.label });
        const starting = loose ? TABS.filter(({ tab }) => looseArabic(tab.label).startsWith(loose)) : [];
        items.push(...starting.map(tabItem));
        if (staff.some(s => matchesOtherFields(s, text))) {
            const count = staff.filter(s => matchesRecordText(s, text)).length;
            items.push({ type: 'records', key: 'records', name: `${count} في سجلهم «${text}»، افتح الاستعلام والإحصاءات` });
        }
        if (loose) {
            items.push(...TABS.filter(t => !starting.includes(t) && (looseArabic(t.tab.label).includes(loose) || looseArabic(t.tab.keys).includes(loose)))
                .slice(0, MAX_OTHER_TABS).map(tabItem));
        }
        if (findTab(navTab)?.tab.search) {
            const count = countInTable(text);
            if (count > 0) items.push({ type: 'all', key: 'all', name: `اعرض كل المطابقين في الجدول (${count})` });
        }
    }
    const chosen = Math.min(active, items.length - 1);

    // بعد أي اختيار يفرغ الصندوق وتُطوى القائمة
    const done = () => { setQuery(''); setOpen(false); setActive(0); setRevealTick(t => t + 1); };
    const openPerson = (where, emp) => {
        // الملف والبطاقة نافذتان: المؤشر لا يبقى في صندوق تحتهما
        if (where === 'file' || where === 'card') inputRef.current?.blur();
        done();
        openEmployeeIn(where, emp);
    };
    const choose = (item) => {
        if (item.type === 'person') { openPerson(place, item.emp); return; }
        done();
        if (item.type === 'tab') openTab(item.tab.id);
        else if (item.type === 'records') openRecordSearch(text);
        else applyTableFilter(text);
    };
    const clear = () => {
        setQuery(''); setOpen(false); setActive(0);
        clearTableFilter();
        // على اللمس لا تُفتح لوحة المفاتيح من تلقاء نفسها
        if (isFinePointer()) inputRef.current?.focus();
    };

    // الانتقال إلى تبويب آخر يطوي القائمة ويبقي النص
    useEffect(() => { setOpen(false); }, [navTab]);
    // بعد تصفية الجدول يُمرَّر إلى أول نتيجة إن لم تكن ظاهرة
    useEffect(() => {
        if (!tableFilter) return undefined;
        const timer = setTimeout(revealFirstSearchHit, 350);
        return () => clearTimeout(timer);
    }, [tableFilter?.text, navTab, revealTick]);
    // النقر خارج الصندوق يطوي القائمة ويبقى النص
    useEffect(() => {
        if (!listOpen) return undefined;
        const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [listOpen]);
    // Esc ينهي البحث والتصفية معاً. مستمع واحد يُسجَّل مرة فيسبق مستمعي القوائم المفتوحة بعده، والحالة من مرجع
    const escapeRef = useRef(null);
    escapeRef.current = { busy: !!query || !!tableFilter, clear };
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
            if (isModalOpen()) return; // النافذة أولاً، خطوة في كل ضغطة
            const el = document.activeElement;
            if (el && el !== inputRef.current && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
            if (!escapeRef.current.busy) return;
            e.preventDefault();
            escapeRef.current.clear();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);
    // القائمة 560px من طرف الصندوق، ولا تخرج عن الشريط العلوي (على الهاتف عرض الشاشة ناقص 24px)
    useLayoutEffect(() => {
        if (!listOpen) return undefined;
        const put = () => {
            const box = boxRef.current, bar = box?.closest('header');
            if (!bar) return;
            const b = box.getBoundingClientRect(), h = bar.getBoundingClientRect();
            const width = Math.min(560, h.width - 24);
            const left = Math.max(h.left + 12, Math.min(b.left, h.right - 12 - width));
            setListPlace({ left: left - b.left, width });
        };
        put();
        window.addEventListener('resize', put);
        return () => window.removeEventListener('resize', put);
    }, [listOpen]);
    // المختارة بالأسهم تبقى ظاهرة داخل القائمة
    useEffect(() => {
        if (listOpen) boxRef.current?.querySelector('[data-chosen]')?.scrollIntoView({ block: 'nearest' });
    }, [chosen, listOpen]);

    const onKeyDown = (e) => {
        if (handleKey(e) || e.nativeEvent.isComposing) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!text) return;
            e.preventDefault();
            if (!open) { setOpen(true); return; }
            if (items.length) setActive((chosen + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (listOpen && items[chosen]) choose(items[chosen]);
            else setOpen(true);
        }
    };
    // الفأرة تغيّر المختارة إن تحركت فعلاً، لا حين تنزلق القائمة تحت مؤشر ساكن
    const pointerProps = (i) => ({
        onPointerMove: (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && i !== chosen) setActive(i); },
        // بلوحة المفاتيح وحدها: تغيير المختارة عند ضغطة الفأرة يزيح الصف من تحتها فتضيع النقرة
        onFocus: (e) => { if (e.target.matches(':focus-visible')) setActive(i); }
    });

    const renderItem = (item, i) => {
        const on = i === chosen;
        return (
            <li key={item.key} data-chosen={on ? '' : undefined} {...pointerProps(i)} className={`border-b border-[color:var(--border)] last:border-b-0 ${on ? 'bg-[var(--action-tint)]' : ''}`}>
                <div className={item.type === 'person' ? 'md:flex md:items-center' : ''}>
                    <button type="button" onClick={() => choose(item)} className={`${ROW} text-[color:var(--ink)] ${item.type === 'person' ? 'md:flex-1 md:min-w-0' : ''}`}>
                        {item.type === 'person' && (
                            <>
                                <span className="block text-sm font-black md:truncate">{item.name}</span>
                                <span className="block text-xs text-[color:var(--ink-2)] md:truncate"><span className="font-mono">{item.emp.jobNumber}</span> · {item.emp.unit || 'بلا وحدة'} · {dayLabel}: {getEmployeeDailyStatus(item.emp, day)}</span>
                            </>
                        )}
                        {item.type === 'tab' && (
                            <span className="flex items-center gap-2 text-sm font-bold">
                                <span aria-hidden="true">{item.tab.icon}</span>
                                <span>{item.tab.label}</span>
                                <span className="ms-auto text-xs text-[color:var(--ink-2)]">{item.section.label}</span>
                            </span>
                        )}
                        {item.type === 'records' && <span className="block text-sm font-bold"><span aria-hidden="true">📋 </span>{item.name}</span>}
                        {item.type === 'all' && <span className="block text-sm font-black text-[color:var(--action-ink)]">{item.name}</span>}
                    </button>
                    {/* على الحاسبة بجانب الاسم بلا أيقونات، فلا يتغير ارتفاع الصف ولا تقفز الصفوف من تحت المؤشر؛ وعلى الهاتف تحته */}
                    {item.type === 'person' && on && (
                        <div className="flex flex-wrap md:flex-nowrap md:flex-shrink-0 gap-1 px-3 pb-2 md:ps-0 md:pb-0">
                            {[...PLACES].sort((a, b) => (b.id === place) - (a.id === place)).map(p => (
                                <button key={p.id} type="button" onClick={() => openPerson(p.id, item.emp)} aria-label={`${p.label}: ${item.name}`}
                                    className={`press rounded-lg px-2.5 md:px-2 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer border ${p.id === place
                                        ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)] hover:bg-[var(--action-hover)]'
                                        : 'bg-[var(--surface)] text-[color:var(--ink)] border-[color:var(--border-strong)] hover:bg-[var(--surface-muted)]'}`}>
                                    <span aria-hidden="true" className="md:hidden">{p.icon} </span>{p.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </li>
        );
    };

    const empty = !query && !tableFilter;
    const people = items.filter(item => item.type === 'person').length;
    // ما يُعلن هو المطابق من المنتسبين والوظائف، لا سطرا «في سجلهم» و«اعرض كل المطابقين»
    const found = people + morePeople + items.filter(item => item.type === 'tab').length;
    return (
        <div ref={boxRef} className="relative w-full min-w-0"
            onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
            <div className={`flex items-center gap-2 h-[38px] rounded-[10px] px-3 bg-[var(--surface)] border ${tableFilter ? 'border-[color:var(--warn)]' : 'border-[color:var(--border-strong)]'} focus-within:border-[color:var(--action)] focus-within:shadow-[0_0_0_2px_var(--action-tint)]`}>
                <span aria-hidden="true" onMouseDown={(e) => { e.preventDefault(); inputRef.current?.focus(); }}>🔍</span>
                <input
                    ref={inputRef}
                    data-main-search=""
                    // في «الاستعلام والإحصاءات» صندوق الشاشة يبقى صاحب المؤشر
                    data-sticky-search={navTab === 'query' ? undefined : ''}
                    aria-keyshortcuts="/"
                    type="text"
                    value={query}
                    onChange={(e) => changeQuery(e.target.value)}
                    onClick={() => { if (text) setOpen(true); }}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onKeyDown={onKeyDown}
                    placeholder={hint}
                    aria-label="ابحث عن منتسب أو وظيفة"
                    className="w-full min-w-0 outline-none font-normal placeholder:font-normal text-xs md:text-[13.5px] bg-transparent text-[color:var(--ink)]"
                />
                {empty && !focused && finePointer && (
                    <kbd title="اضغط / للبحث" aria-hidden="true" onMouseDown={(e) => { e.preventDefault(); inputRef.current?.focus(); }}
                        className="hidden sm:inline-block flex-shrink-0 w-[21px] text-center rounded-[5px] border border-[color:var(--border-strong)] text-[color:var(--ink-2)] text-xs font-medium leading-[19px]">/</kbd>
                )}
                {!empty && (
                    <button type="button" onClick={clear} title="مسح البحث" aria-label="مسح البحث"
                        className="p-2.5 -m-2.5 leading-none text-[color:var(--ink-2)] hover:text-[color:var(--ink)] font-black text-sm cursor-pointer">✕</button>
                )}
            </div>
            <ArabicGuessHint guess={guess} onApply={apply} />
            <span className="sr-only" role="status">{!listOpen ? '' : items.length === 0 ? 'لا منتسب ولا وظيفة بهذا النص' : `${found} نتيجة، المختارة: ${items[chosen].name}`}</span>
            {listOpen && (
                <div style={listPlace || undefined} className="absolute top-full mt-1 z-50 max-h-[min(430px,62vh)] overflow-y-auto rounded-xl shadow-xl bg-[var(--surface)] border border-[color:var(--border-strong)] text-right">
                    {items.length === 0 ? (
                        <div className="p-4 flex flex-col items-center gap-3 text-center">
                            <p className="text-sm font-black text-[color:var(--ink)]">لا منتسب ولا وظيفة بهذا النص</p>
                            <button type="button" onClick={clear}
                                className="press rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] hover:bg-[var(--surface-muted)]">مسح</button>
                        </div>
                    ) : (
                        <ul>
                            {items.slice(0, people).map(renderItem)}
                            {morePeople > 0 && (
                                <li className="px-3 py-2 text-xs font-bold text-[color:var(--ink-2)] bg-[var(--surface-muted)] border-b border-[color:var(--border)]">و {morePeople} غيرهم، أكمل الاسم أو الرقم</li>
                            )}
                            {items.slice(people).map((item, i) => renderItem(item, people + i))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};
