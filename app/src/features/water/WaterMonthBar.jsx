import React from 'react';
import { MonthPicker } from '../../ui/MonthPicker';

export const WATER_EXCLUSION_NOTE = 'يُستبعد من كان في دورة أو إيفاد في الشهر السابق مهما قصر، ومن بلغت أيام إجازته أو غيابه نصف أيام العمل الفعلية في الشهر فأكثر، ومن استُثني دائماً.';

// منتقي شهر الماء، مشترك بين تبويبات الماء الثلاثة (الشهر واحد بينها).
export const WaterMonthBar = ({ waterMonth, setWaterMonth, note }) => (
    <div className="mx-6 mb-3 p-3 bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl flex flex-wrap items-center gap-3 no-print">
        <label htmlFor="water-month-input" className="text-xs font-black text-[color:var(--ink)]">💧 شهر قائمة الماء:</label>
        <MonthPicker
            id="water-month-input"
            value={waterMonth}
            onChange={setWaterMonth}
            ariaLabel="شهر قائمة الماء"
            className="border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-3 py-1.5 text-xs font-bold outline-none focus-visible:border-[color:var(--action)] focus-visible:ring-2 focus-visible:ring-[color:var(--action)]"
        />
        {note && <span className="text-[11px] text-[color:var(--ink-2)] font-bold">{note}</span>}
    </div>
);
