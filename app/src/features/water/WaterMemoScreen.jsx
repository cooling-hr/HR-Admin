import React from 'react';
import { PageHeader } from '../../ui/PageHeader';
import { Button } from '../../ui/Button';
import { StickyBar } from '../../ui/StickyBar';
import { MonthStepper } from '../../ui/MonthStepper';

// استمارة تجهيز المياه للمجموعات الثلاث ومنها المذكرة. الحساب والحالة في StaffSystem؛ هنا رسم فقط.
export const WaterMemoScreen = ({ ctx }) => {
    const { waterMonth, setWaterMonth, getWaterGroupSummary, setWaterGroupDays, resetWaterGroupDaysToAuto, setWaterMemoGroup } = ctx;
    return (
        <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm">
            <div className="px-4 pt-3">
                <PageHeader compact accent="sky" icon="droplet" title="استمارة التجهيز والمذكرة" />
            </div>
            <StickyBar className="mb-3">
                <div className="px-3 py-2 flex items-center gap-1.5">
                    <MonthStepper value={waterMonth} onChange={setWaterMonth} ariaLabel="شهر قائمة الماء" />
                </div>
            </StickyBar>
            <div className="mx-6 mb-3 p-3 bg-[var(--surface)] border border-[color:var(--border)] rounded-xl no-print">
                <div className="text-xs font-black text-[color:var(--ink)] mb-2">📋 استمارة تجهيز مياه معدنية — {waterMonth}</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                    {[
                        { key: 'morning', label: 'صباحي' },
                        { key: 'triple', label: 'مناوبة ثلاثية' },
                        { key: 'double', label: 'مناوبة ثنائية' }
                    ].map(g => {
                        const sum = getWaterGroupSummary(g.key, waterMonth);
                        return (
                            <div key={g.key} className="border border-[color:var(--border)] rounded-lg p-2 space-y-1">
                                <div className="font-black text-[color:var(--ink)]">{g.label}</div>
                                <div className="flex justify-between"><span>عدد المنتسبين:</span><span className="font-mono font-bold">{sum.headcount}</span></div>
                                <div className="flex justify-between items-center gap-2">
                                    <span>أيام الدوام الفعلي: {sum.isAuto && <span className="text-emerald-700 font-black" title="محسوبة تلقائياً من «الموقف اليومي» ودورة المناوبة">(تلقائي 🔄)</span>}{sum.estimated && <span id={`water-est-${g.key}`} className="block text-[10px] text-amber-700 font-bold">تقديري: الوجبات لم تُوزَّع بعد</span>}</span>
                                    <div className="flex items-center gap-1">
                                        <input
                                            type="number"
                                            min="0"
                                            value={sum.days}
                                            placeholder="0"
                                            aria-label={`أيام الدوام الفعلي — ${g.label}`}
                                            aria-describedby={sum.estimated ? `water-est-${g.key}` : undefined}
                                            title={sum.isAuto ? 'قيمة محسوبة تلقائياً — عدّلها لتثبيت رقم يدوي بدلاً منها' : 'قيمة مُعدَّلة يدوياً'}
                                            onChange={(e) => setWaterGroupDays(g.key, waterMonth, parseInt(e.target.value, 10) || 0)}
                                            className={`w-16 border rounded px-1 py-0.5 text-center font-mono font-bold outline-none focus:border-[color:var(--action)] ${sum.isAuto ? 'border-emerald-300 bg-emerald-50' : 'border-[color:var(--border-strong)]'}`}
                                        />
                                        {!sum.isAuto && (
                                            <Button variant="ghost" size="sm" onClick={() => resetWaterGroupDaysToAuto(g.key, waterMonth)} title="إعادة للحساب التلقائي" aria-label={`إعادة أيام الدوام للحساب التلقائي — ${g.label}`}>↺</Button>
                                        )}
                                    </div>
                                </div>
                                <div className="flex justify-between"><span>المعدل الموسمي:</span><span className="font-mono font-bold" title="٤ قناني/يوم صيفاً (أيار–أيلول)، وقنينتان شتاءً (تشرين الأول–نيسان)">{sum.rate}/يوم</span></div>
                                <div className="flex justify-between"><span>💧 عدد القناني:</span><span className="font-mono font-bold text-[color:var(--ink)]">{sum.bottles}</span></div>
                                <div className="flex justify-between"><span>عدد السيتات:</span><span className="font-mono font-bold">{sum.sets}</span></div>
                                <div className="flex justify-between"><span>المبلغ:</span><span className="font-mono font-bold">{sum.cost.toLocaleString()} د.ع</span></div>
                                <Button variant="secondary" size="sm" onClick={() => setWaterMemoGroup(g.key)} className="w-full mt-1">
                                    🖨️ طباعة المذكرة
                                </Button>
                            </div>
                        );
                    })}
                </div>
                <div className="text-[10px] text-[color:var(--ink-2)] mt-2">أيام الدوام الفعلي (🔄) تُحسب تلقائياً — للصباحي من أيام العمل التقويمية، وللمناوَبين من دورة الوجبة المسجَّلة («الموقف اليومي»). عدِّل الرقم يدوياً لتثبيته بدل الحساب التلقائي، أو اضغط ↺ للعودة إليه. وإن كان في المجموعة مرشحون لم تُوزَّع وجباتهم فأيامهم تقديرية من دورة الوجبات الأربع («تقديري»)، وتُضبط تلقائياً بعد توزيع الوجبات. المعدل الموسمي 4 قناني/يوم صيفاً (أيار–أيلول) وقنينتان شتاءً (تشرين الأول–نيسان). أي تعديل يدوي محفوظ على هذا الجهاز فقط حالياً.</div>
            </div>
        </div>
    );
};
