import React, { useRef, useState } from 'react';
import { getTripleName, matchesStaffSearch } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { Button } from '../../ui/Button';
import { EmptySearch } from '../../ui/EmptySearch';
import { useArabicGuess, ArabicGuessHint, useSlashShortcut } from '../../ui/SearchBox';

const MAX_RESULTS = 6;

// صندوق الوصول إلى منتسب من الرئيسية. لا يُرسم من بيانات المنتسبين شيء قبل كتابة حرفين،
// والنتائج تطفو فوق الأقسام فلا تزيحها. المؤشر لا يوضع فيه تلقائياً، واختصار «/» يصل إليه.
export const EmployeeFinder = ({ ctx }) => {
    const { staff, getEmployeeDailyStatus, openDailyFor, openEditModal, setSelectedEmployeeCard } = ctx;
    const [query, setQuery] = useState('');
    const inputRef = useRef(null);
    const { guess, apply, handleKey } = useArabicGuess(query, setQuery, inputRef);
    useSlashShortcut(true);
    const active = query.trim().length >= 2;
    const matches = active ? staff.filter(s => matchesStaffSearch(s, query)) : [];
    const today = localDateStr();
    const clear = () => { setQuery(''); inputRef.current?.focus(); };

    return (
        // z-30: بطاقات الأقسام المتحركة تصنع طبقات خاصة بها فلا تغطي القائمة
        <div className="relative z-30 max-w-3xl mx-auto no-print"
            onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && query) { e.preventDefault(); clear(); } }}>
            <div className="relative flex items-center gap-2 rounded-xl px-3 py-2.5 shadow-sm bg-[var(--surface)] border-2 border-[color:var(--border-strong)] focus-within:border-[color:var(--action)]">
                <span aria-hidden="true">🔍</span>
                <input ref={inputRef} data-main-search="" aria-keyshortcuts="/" type="text" value={query}
                    onChange={(e) => setQuery(e.target.value)} onKeyDown={handleKey}
                    placeholder="ابحث عن منتسب بالاسم أو الرقم الوظيفي" aria-label="ابحث عن منتسب بالاسم أو الرقم الوظيفي"
                    className="w-full min-w-0 outline-none font-bold text-sm bg-transparent text-[color:var(--ink)]" />
                {query && (
                    <button type="button" onClick={clear} title="مسح البحث" aria-label="مسح البحث"
                        className="text-[color:var(--ink-2)] hover:text-[color:var(--ink)] font-black text-sm cursor-pointer">✕</button>
                )}
                <ArabicGuessHint guess={guess} onApply={apply} />
            </div>
            {active && !guess && (
                <div className="absolute top-full inset-x-0 mt-1 max-h-[65vh] overflow-y-auto rounded-xl shadow-xl bg-[var(--surface)] border border-[color:var(--border-strong)]">
                    {matches.length === 0 ? (
                        <EmptySearch query={query} screen="الملاك" onClear={clear} />
                    ) : (
                        <ul>
                            {matches.slice(0, MAX_RESULTS).map(emp => (
                                <li key={emp.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 border-b border-[color:var(--border)] last:border-b-0">
                                    <div className="min-w-0 flex-1 basis-48">
                                        <div className="text-sm font-black text-[color:var(--ink)]">{getTripleName(emp.name)}</div>
                                        <div className="text-xs text-[color:var(--ink-2)]">
                                            <span className="font-mono">{emp.jobNumber}</span> · {emp.unit || 'بلا وحدة'} · اليوم: {getEmployeeDailyStatus(emp, today)}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                        <Button variant="secondary" size="sm" onClick={() => openDailyFor(today, emp)}>📋 موقفه اليوم</Button>
                                        <Button variant="secondary" size="sm" onClick={() => openEditModal(emp)}>✏️ بياناته</Button>
                                        <Button variant="secondary" size="sm" onClick={() => setSelectedEmployeeCard(emp)}>🪪 بطاقته</Button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                    {matches.length > MAX_RESULTS && (
                        <div className="px-3 py-2 text-xs font-bold text-[color:var(--ink-2)] bg-[var(--surface-muted)]">و{matches.length - MAX_RESULTS} غيرهم — أكمل الاسم أو الرقم</div>
                    )}
                </div>
            )}
        </div>
    );
};
