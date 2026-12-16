import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { weekdayName, addDays } from '../../domain/holidays';

// بطاقة عطلة هجرية واحدة: حالة التاريخ المحلية هنا، وتثبيت البداية يمرّ إلى StaffSystem عبر confirmHijriHolidayStart.
const HijriCard = ({ item, confirmHijriHolidayStart }) => {
    const [start, setStart] = useState(item.estimate);
    return (
        <div className="bg-[var(--warn-tint)] p-4 rounded-xl border border-[color:var(--border)] border-r-4 border-r-[color:var(--warn)] space-y-2">
            <div className="flex items-center gap-3">
                <span className="text-3xl">🌙</span>
                <div className="text-right">
                    <div className="text-[color:var(--warn)] font-bold text-base">{item.name} ({item.days} {item.days === 1 ? 'يوم' : 'أيام'})</div>
                    <div className="text-xs text-[color:var(--ink)] mt-0.5 font-semibold">موعده المتوقع فلكياً (تقويم أم القرى): {weekdayName(item.estimate)} {item.estimate}. متى أعلنت الأمانة العامة لمجلس الوزراء بدايته؟</div>
                </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
                <input
                    type="date"
                    value={start}
                    onChange={e => setStart(e.target.value)}
                    className="px-3 py-1.5 border-2 border-slate-200 rounded-xl font-bold text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
                />
                <Button variant="primary" size="sm" disabled={!start} onClick={() => confirmHijriHolidayStart(start, item.days)}>
                    <span>✓</span>
                    <span>تثبيت البداية</span>
                </Button>
            </div>
            {start && (
                <div className="text-[11px] text-[color:var(--ink-2)] font-bold">ستُسجَّل من {start} إلى {addDays(start, item.days - 1)}</div>
            )}
        </div>
    );
};

// تنبيهات العطل: القادمة خلال أسبوع (ما لم يكن onlyHijri) والهجرية التي تنتظر تثبيت بدايتها.
export const HolidayAlerts = ({ ctx, onlyHijri = false }) => {
    const { upcomingHolidays, pendingHijri, confirmHijriHolidayStart } = ctx;
    const upcoming = onlyHijri ? [] : (upcomingHolidays || []);
    const pending = pendingHijri || [];
    if (upcoming.length === 0 && pending.length === 0) return null;
    const whenText = (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غداً' : `بعد ${n} أيام`);
    return (
        <>
            {upcoming.map(r => (
                <div key={r.start} className="bg-[var(--action-tint)] p-4 rounded-xl flex items-center gap-3 border border-[color:var(--border)] border-r-4 border-r-[color:var(--action)]">
                    <span className="text-3xl">🎉</span>
                    <div className="text-right">
                        <div className="text-[color:var(--action-ink)] font-bold text-base">عطلة رسمية قادمة: {r.name || 'عطلة رسمية'}</div>
                        <div className="text-xs text-[color:var(--ink)] mt-0.5 font-semibold">{weekdayName(r.start)} {r.start}{r.end !== r.start ? ' إلى ' + r.end : ''} — {whenText(r.inDays)}. تُحتسب تلقائياً في أيام الدوام وموافقات الماء.</div>
                    </div>
                </div>
            ))}
            {pending.map(item => (
                <HijriCard key={item.key + item.estimate} item={item} confirmHijriHolidayStart={confirmHijriHolidayStart} />
            ))}
        </>
    );
};
