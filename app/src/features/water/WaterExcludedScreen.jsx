import React from 'react';
import { PageHeader } from '../../ui/PageHeader';
import { waterAdjustOf } from '../../domain/water';
import { ExcludedRow } from '../staffList/WaterAdjustPanel';
import { WaterMonthBar, WATER_EXCLUSION_NOTE } from './WaterMonthBar';

// المستبعَدون من قائمة ماء الشهر، ومنهم يُعاد من استُبعد. الكتابة في StaffSystem (setWaterAdjust). لا يُطبع.
export const WaterExcludedScreen = ({ ctx }) => {
    const { waterMonth, setWaterMonth, staffWater, excludedWaterIds, setWaterAdjust, autoWaterExclusionReason, canAdjust } = ctx;
    const excluded = staffWater.filter(s => excludedWaterIds.has(s.id));
    const manualCount = excluded.filter(s => { const a = waterAdjustOf(s, waterMonth); return !!(a && a.action === 'exclude'); }).length;
    return (
        <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 pt-6">
                <PageHeader accent="sky" icon="droplet" title="المستبعَدون"
                    meta={<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[color:var(--ink-2)]">{excluded.length} مستبعَد{manualCount > 0 ? `، منهم يدوياً ${manualCount}` : ''}</span>} />
            </div>
            <WaterMonthBar waterMonth={waterMonth} setWaterMonth={setWaterMonth} note={WATER_EXCLUSION_NOTE} />
            <div className="mx-6 mb-6 border border-[color:var(--border)] rounded-xl no-print">
                <div className="px-3 py-2 text-[11px] font-bold text-[color:var(--ink-2)] border-b border-[color:var(--border)]">التعديل اليدوي يخص هذا الشهر وحده، ويتقدّم على الاستبعاد التلقائي، ويدخل في الاستمارة عند إعادة طباعتها.</div>
                {excluded.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-[color:var(--ink-2)]">لا مستبعَدون في هذا الشهر.</div>
                ) : (
                    <ul>
                        {excluded.map(e => <ExcludedRow key={e.id} emp={e} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} autoWaterExclusionReason={autoWaterExclusionReason} canAdjust={canAdjust} />)}
                    </ul>
                )}
            </div>
        </div>
    );
};
