import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { weekdayName, addDays } from '../../domain/holidays';

// تاريخ رقمي معزول الاتجاه داخل نص عربي (Antigravity 2026-12-16)
const D = ({ d }) => <span dir="ltr" className="inline-block">{d}</span>;

// «من .. إلى ..» أو يوم واحد، مع اسم اليوم
const SpanText = ({ start, end }) => (
    start === end
        ? <>يوم {weekdayName(start)} <D d={start} /></>
        : <>من {weekdayName(start)} <D d={start} /> إلى {weekdayName(end)} <D d={end} /></>
);

const daysWord = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومان' : `${n} أيام`);

// بطاقة عطلة هجرية واحدة: حالة التاريخ المحلية هنا، وتثبيت البداية يمرّ إلى StaffSystem عبر confirmHijriHolidayStart.
const HijriCard = ({ item, confirmHijriHolidayStart }) => {
    const [start, setStart] = useState(item.estimate);
    const titleId = `hijri-${item.key}-${item.estimate}`;
    return (
        <div role="region" aria-labelledby={titleId} className="bg-[var(--warn-tint)] p-4 rounded-xl border border-[color:var(--border)] border-r-4 border-r-[color:var(--warn)] space-y-2">
            <div className="flex items-center gap-3">
                <span className="text-3xl" aria-hidden="true">🌙</span>
                <div className="text-right">
                    <div id={titleId} className="text-[color:var(--warn)] font-bold text-base">{item.name} ({daysWord(item.days)})</div>
                    <div className="text-xs text-[color:var(--ink)] mt-0.5 font-semibold">موعده المتوقع فلكياً (تقويم أم القرى): {weekdayName(item.estimate)} <D d={item.estimate} />. متى أعلنت الأمانة العامة لمجلس الوزراء بدايته؟ الحقل يبدأ بالتقدير، فعدّله إن اختلف الإعلان.</div>
                </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
                <DateField
                    value={start}
                    onChange={setStart}
                    aria-label={`تاريخ بداية ${item.name}`}
                    className="px-3 py-1.5 border-2 border-[color:var(--border-strong)] bg-[var(--surface)] rounded-xl font-bold text-sm text-[color:var(--ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--action)]"
                />
                <Button variant="primary" size="sm" disabled={!start} onClick={() => confirmHijriHolidayStart(start, item.days)}>
                    <span aria-hidden="true">✓</span>
                    <span>تثبيت البداية ({daysWord(item.days)})</span>
                </Button>
            </div>
            {start && (
                <div className="text-xs text-[color:var(--ink)] font-bold">ستُسجَّل عطلة <SpanText start={start} end={addDays(start, item.days - 1)} /></div>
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
    const whenText = (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : `بعد ${n} أيام`);
    return (
        <>
            {upcoming.map(r => (
                <div key={r.start} role="status" className="bg-[var(--action-tint)] p-4 rounded-xl flex items-center gap-3 border border-[color:var(--border)] border-r-4 border-r-[color:var(--action)]">
                    <span className="text-3xl" aria-hidden="true">🎉</span>
                    <div className="text-right">
                        <div className="text-[color:var(--action-ink)] font-bold text-base">
                            {r.inDays === 0 ? 'اليوم عطلة رسمية' : 'عطلة رسمية قادمة'}{r.name ? `: ${r.name}` : ''}
                        </div>
                        <div className="text-xs text-[color:var(--ink)] mt-0.5 font-semibold"><SpanText start={r.start} end={r.end} /> — {whenText(r.inDays)}. تُحتسب تلقائياً في أيام الدوام وموافقات الماء، وتُدار من «إدارة العطل» في الموقف اليومي.</div>
                    </div>
                </div>
            ))}
            {pending.map(item => (
                <HijriCard key={item.key + item.estimate} item={item} confirmHijriHolidayStart={confirmHijriHolidayStart} />
            ))}
        </>
    );
};
