import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { HOURLY_LEAVE_TIMINGS, DUTY_STATUS, DUTY_KIND_PRESETS, DUTY_KIND_MAX } from '../../domain/hourlyLeave';
import { isOvertimeStatus } from '../../domain/dailyCounts';

// «وحده» للمذكر و«وحدها» للمؤنث
const aloneLabel = (kind) => `${kind} ${kind === 'دوام إضافي' || kind === DUTY_STATUS ? 'وحده' : 'وحدها'}`;

// نافذة الإجازة الزمنية (عدد الساعات وتوقيتها من الدوام) وورقة العمل (التوقيت وحده) ومكلف بواجب (نوع الواجب، اختياري)
// والدوام الإضافي (ساعاته). وإن كان لليوم موقف آخر من الأربعة سُئل: معه أم وحده (domain/dayParts.ts).
// الحالة (pendingHourlyLeave) والحفظ في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه عبر ctx صريح.
// شرط الظهور يبقى عند موضع الاستدعاء. والقيم السابقة تصل من الطرف المطابق في موقف اليوم.
export const HourlyLeaveModal = ({ ctx }) => {
    const { confirmHourlyLeave, pendingHourlyLeave, setPendingHourlyLeave } = ctx;
    const { empName, hours, timing, status, maxHours, others = [], keep } = pendingHourlyLeave;
    const isDuty = status === DUTY_STATUS;
    const isWorkPaper = status === 'ورقة عمل';
    const isOvertime = isOvertimeStatus(status);
    const set = (patch) => setPendingHourlyLeave(prev => prev && ({ ...prev, ...patch }));
    const isTimingValue = HOURLY_LEAVE_TIMINGS.includes(timing);

    const keepChoice = others.length > 0 && (
        <div className="space-y-2">
            <p id="day-keep-label" className="text-xs font-black text-[color:var(--ink)]">مسجَّل له في هذا اليوم: {others.map(o => (o.timing ? `${o.kind} (${o.timing})` : o.kind)).join('، و')}</p>
            <div role="group" aria-labelledby="day-keep-label" className="flex flex-wrap gap-2">
                {[...others.map(o => ({ value: o.kind, label: `مع ${o.kind}` })), { value: '', label: aloneLabel(status) }].map(o => (
                    <button key={o.value} type="button" aria-pressed={keep === o.value} onClick={() => set({ keep: o.value })}
                        className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${keep === o.value ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)] shadow-sm' : 'bg-[var(--surface)] text-[color:var(--ink)] border-[color:var(--border-strong)] hover:bg-[var(--surface-muted)]'}`}>
                        {o.label}
                    </button>
                ))}
            </div>
        </div>
    );

    if (isOvertime) {
        return (
            <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[120] flex items-center justify-center p-4 animate-fadeIn no-print">
                <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp">
                    <ModalHeader icon="⚡" title="دوام إضافي" subtitle={empName} />

                    <div className="p-6 space-y-5 text-right overflow-y-auto min-h-0 flex-1">
                        {keepChoice}
                        <div className="space-y-2">
                            <p className="block text-xs font-black text-[color:var(--ink)]">عدد ساعات الإضافي (الحد لهذا اليوم {maxHours}):</p>
                            <div className="flex flex-wrap gap-2">
                                {Array.from({ length: maxHours }, (_, i) => i + 1).map(h => (
                                    <button key={h} type="button" aria-pressed={hours === h} onClick={() => set({ hours: h })}
                                        className={`w-10 h-10 rounded-xl text-sm font-black border transition cursor-pointer ${hours === h ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                        {h}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="p-4 bg-[var(--surface-muted)] border-t border-[color:var(--border)] flex gap-2 justify-end flex-shrink-0">
                        <Button variant="primary" onClick={confirmHourlyLeave} autoFocus>
                            ✅ تثبيت
                        </Button>
                        <Button variant="secondary" onClick={() => setPendingHourlyLeave(null)}>
                            إلغاء
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    if (isDuty) {
        // النص يُقرأ بالموقف لا بمحتواه (واجب نصه يطابق توقيتاً يبقى ظاهراً، ملاحظة Codex)
        const text = timing || '';
        return (
            <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[120] flex items-center justify-center p-4 animate-fadeIn no-print">
                <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp">
                    <ModalHeader icon="🛠️" title="مكلف بواجب" subtitle={empName} />

                    <div className="p-6 space-y-3 text-right overflow-y-auto min-h-0 flex-1">
                        {keepChoice}
                        <label htmlFor="duty-kind-input" className="block text-xs font-black text-[color:var(--ink)]">نوع الواجب (اختياري):</label>
                        <div className="flex flex-wrap gap-2">
                            {DUTY_KIND_PRESETS.map(k => (
                                <button key={k} type="button" aria-pressed={text === k} onClick={() => set({ timing: text === k ? '' : k })}
                                    className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${text === k ? 'bg-sky-600 text-white border-sky-600 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                    {k}
                                </button>
                            ))}
                        </div>
                        <input id="duty-kind-input" type="text" value={text} maxLength={DUTY_KIND_MAX}
                            onChange={e => set({ timing: e.target.value })}
                            onKeyDown={e => { if (e.key === 'Enter') confirmHourlyLeave(); }}
                            placeholder="أو اكتب واجباً آخر..."
                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400" />
                        <p className="text-[11px] font-bold text-[color:var(--ink-2)]">يظهر نوع الواجب في عمود الملاحظات بكشف الموقف اليومي.</p>
                    </div>

                    <div className="p-4 bg-[var(--surface-muted)] border-t border-[color:var(--border)] flex gap-2 justify-end flex-shrink-0">
                        <Button variant="primary" onClick={confirmHourlyLeave}>
                            ✅ تثبيت
                        </Button>
                        <Button variant="secondary" onClick={() => setPendingHourlyLeave(null)}>
                            إلغاء
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    // الألوان ألوان الاستمارتين الرسميتين: ورقة العمل برتقالية، والإجازة الزمنية خضراء
    const pickedCls = isWorkPaper ? 'bg-amber-500 text-[#451a03] border-amber-500 shadow-sm' : 'bg-emerald-600 text-white border-emerald-600 shadow-sm';
    return (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[120] flex items-center justify-center p-4 animate-fadeIn no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp">
                <ModalHeader icon={isWorkPaper ? '📝' : '⏰'} title={isWorkPaper ? 'ورقة عمل' : 'إجازة زمنية'} subtitle={empName} />

                <div className="p-6 space-y-5 text-right overflow-y-auto min-h-0 flex-1">
                    {keepChoice}
                    {!isWorkPaper && <div className="space-y-2">
                        <label className="block text-xs font-black text-[color:var(--ink)]">عدد الساعات:</label>
                        <div className="flex flex-wrap gap-2">
                            {[1, 2, 3, 4, 5, 6, 7].map(h => (
                                <button key={h} type="button" aria-pressed={hours === h} onClick={() => set({ hours: h })}
                                    className={`w-10 h-10 rounded-xl text-sm font-black border transition cursor-pointer ${hours === h ? pickedCls : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                    {h}
                                </button>
                            ))}
                        </div>
                    </div>}

                    <div className="space-y-2">
                        <label className="block text-xs font-black text-[color:var(--ink)]">{isWorkPaper ? 'توقيت ورقة العمل:' : 'توقيت الإجازة:'}</label>
                        <div className="grid grid-cols-3 gap-2">
                            {HOURLY_LEAVE_TIMINGS.map(t => (
                                <button key={t} type="button" aria-pressed={timing === t} onClick={() => set({ timing: t })}
                                    className={`px-2 py-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${timing === t ? pickedCls : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                    {t}
                                </button>
                            ))}
                        </div>
                        <p className="text-[11px] font-bold text-[color:var(--ink-2)]">يظهر التوقيت في عمود الملاحظات بكشف الموقف اليومي.</p>
                    </div>
                </div>

                <div className="p-4 bg-[var(--surface-muted)] border-t border-[color:var(--border)] flex gap-2 justify-end flex-shrink-0">
                    <Button variant="primary" onClick={confirmHourlyLeave} disabled={!isTimingValue}>
                        ✅ تثبيت
                    </Button>
                    <Button variant="secondary" onClick={() => setPendingHourlyLeave(null)}>
                        إلغاء
                    </Button>
                </div>
            </div>
        </div>
    );
};
