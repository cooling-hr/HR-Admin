import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { ModalHeader } from '../../ui/ModalHeader';
import { hasOpenEndedShift } from '../../domain/workHistory';

// نافذة وضع تاريخ نهاية موحّد على المناوبين الحاليين بلا نهاية (منتقي تاريخ منبثق).
// تُرسم في المستوى الأعلى من StaffSystem لتتوسط الشاشة (داخل حاوية متحركة يصير fixed نسبةً إليها).
// شرط الظهور (shiftEndOpen) يبقى عند موضع الاستدعاء.
export const ShiftEndModal = ({ ctx }) => {
    const { staff, todayStr, setCurrentShiftEnd, setShiftEndOpen } = ctx;
    const [shiftEndPick, setShiftEndPick] = useState('');
    const openEndedShiftStaff = staff.filter(s => hasOpenEndedShift(s, todayStr));
    const openEndedShiftCount = openEndedShiftStaff.length;
    const confirmShiftEnd = () => {
        if (!shiftEndPick) return;
        const n = setCurrentShiftEnd(shiftEndPick);
        if (!n) return;
        setShiftEndOpen(false);
        alert('✅ وُضع تاريخ النهاية ' + shiftEndPick + ' على ' + n + ' مناوباً.');
    };
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[130] flex items-center justify-center p-4 no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-md w-full overflow-hidden">
                <ModalHeader icon="📅" title="نهاية مناوبة المناوبين الحاليين" onClose={() => setShiftEndOpen(false)} />
                <div className="p-5 space-y-4 text-right">
                    {openEndedShiftCount > 0 && (
                        <div className="space-y-1">
                            <div className="text-xs font-black text-[color:var(--ink)]">👥 المعنيون ({openEndedShiftCount}):</div>
                            <div className="max-h-32 overflow-y-auto bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl p-2 text-xs font-bold text-[color:var(--ink)] leading-relaxed">
                                {openEndedShiftStaff.map(s => s.name).join('، ')}
                            </div>
                        </div>
                    )}
                    <div className="space-y-1">
                        <label className="block text-xs font-black text-[color:var(--ink)]">📅 آخر يوم لمناوبتهم الحالية:</label>
                        <DateField value={shiftEndPick} min={todayStr} onChange={setShiftEndPick}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-indigo-600" />
                    </div>
                    <div className="bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl p-3 text-xs font-bold text-[color:var(--ink)] leading-relaxed">
                        {shiftEndPick
                            ? <span>سيُوضع تاريخ النهاية <span className="font-mono text-[color:var(--action-ink)]">{shiftEndPick}</span> على {openEndedShiftCount} مناوباً حالياً. من لا تُجدِّد له يعود صباحياً بعد هذا التاريخ تلقائياً، ومن تجدّد له يُرشَّح من اليوم التالي كالمعتاد.</span>
                            : <span>اختر التاريخ من التقويم (مثلاً آخر يوم في الفترة الحالية).</span>}
                    </div>
                    <div className="flex gap-2 justify-end">
                        <Button variant="primary" onClick={confirmShiftEnd} disabled={!shiftEndPick}>✓ تأكيد وحفظ</Button>
                        <Button variant="secondary" onClick={() => setShiftEndOpen(false)}>إلغاء</Button>
                    </div>
                </div>
            </div>
        </div>
    );
};
