import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { HolidayAlerts } from './HolidayAlerts';
import { fixedHolidayName } from '../../domain/holidays';

// نافذة إدارة العطل الرسمية والأعياد. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const HolidaysModal = ({ ctx }) => {
    const { pendingHijri, confirmHijriHolidayStart, addOfficialHolidayRange, dailyReportDate, holidayRangeEnd, holidayRangeStart, officialHolidays, setHolidayRangeEnd, setHolidayRangeStart, setShowHolidaysModal, toggleOfficialHolidayDate } = ctx;
    // اسم العطلة الثابتة لتاريخ الموقف إن كان في القائمة فعلاً (تاريخ بعد مدى withFixedHolidays ليس عطلة في الحسابات بعد)، Codex 2026-12-16
    const currentFixedName = officialHolidays.includes(dailyReportDate) ? fixedHolidayName(dailyReportDate) : '';
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center z-[120] p-4 animate-fadeIn no-print">
            <div className="bg-[var(--surface)] rounded-xl max-w-2xl w-full overflow-hidden shadow-xl border border-[color:var(--border)] flex flex-col max-h-[90vh]">
                {/* رأس النافذة */}
                <ModalHeader icon="🎉" title="إدارة العطل الرسمية والأعياد" subtitle="تحديد أيام العطل ليتم اعتبارهن عطلة رسمية لكافة المنتسبين" onClose={() => setShowHolidaysModal(false)} closeLabel="إغلاق النافذة" />

                {/* محتوى النافذة القابل للتمرير */}
                <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[var(--surface-muted)]">

                    <HolidayAlerts ctx={{ pendingHijri, confirmHijriHolidayStart }} onlyHijri />

                    {/* قسم 1: التحكم بتاريخ الموقف المحدد حالياً */}
                    <div className="bg-[var(--surface)] p-4 rounded-xl border border-[color:var(--border)] space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <div>
                                <span className="text-xs font-black text-[color:var(--ink-2)] block">📅 تاريخ الموقف اليومي المحدد حالياً:</span>
                                <span className="text-lg font-black text-[color:var(--ink)] dir-ltr inline-block">{dailyReportDate}</span>
                            </div>
                            <div>
                                {currentFixedName ? (
                                    <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 font-black text-xs flex items-center gap-1">
                                        ⚖️ {currentFixedName} — عطلة ثابتة بالقانون
                                    </span>
                                ) : officialHolidays.includes(dailyReportDate) ? (
                                    <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 font-black text-xs flex items-center gap-1">
                                        🎉 محدد حالياً كـ عطلة رسمية
                                    </span>
                                ) : (
                                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 font-black text-xs flex items-center gap-1">
                                        💼 يوم عمل اعتيادي
                                    </span>
                                )}
                            </div>
                        </div>
                        <Button
                            variant={currentFixedName ? 'secondary' : officialHolidays.includes(dailyReportDate) ? 'danger' : 'primary'}
                            onClick={() => toggleOfficialHolidayDate(dailyReportDate)}
                            disabled={!!currentFixedName}
                            className="w-full"
                        >
                            {currentFixedName ? (
                                <><span>⚖️</span><span>عطلة ثابتة بقانون العطلات الرسمية، لا تُلغى</span></>
                            ) : officialHolidays.includes(dailyReportDate) ? (
                                <><span>❌</span><span>إلغاء اعتبار تاريخ الموقف الحالي ({dailyReportDate}) كـ عطلة</span></>
                            ) : (
                                <><span>🎉</span><span>تثبيت تاريخ الموقف الحالي ({dailyReportDate}) كـ عطلة رسمية</span></>
                            )}
                        </Button>
                    </div>

                    {/* قسم 2: إضافة عطلة أو عيد متعدد الأيام */}
                    <div className="bg-[var(--surface)] p-4 rounded-xl border border-[color:var(--border)] space-y-3">
                        <h4 className="text-sm font-black text-[color:var(--ink)] flex items-center gap-2">
                            <span>🗓️</span>
                            <span>إضافة نطاق عطلة رسمية أو عيد (عدة أيام):</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-[color:var(--ink-2)]">من تاريخ (تاريخ البداية):</label>
                                <input
                                    type="date"
                                    value={holidayRangeStart}
                                    onChange={e => setHolidayRangeStart(e.target.value)}
                                    className="w-full px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-[color:var(--ink-2)]">إلى تاريخ (تاريخ النهاية):</label>
                                <input
                                    type="date"
                                    value={holidayRangeEnd}
                                    onChange={e => setHolidayRangeEnd(e.target.value)}
                                    className="w-full px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
                                />
                            </div>
                        </div>
                        <Button
                            variant="secondary"
                            onClick={() => addOfficialHolidayRange(holidayRangeStart, holidayRangeEnd)}
                            className="w-full"
                        >
                            <span>➕</span>
                            <span>إضافة نطاق التواريخ المحددة كـ عطل رسمية</span>
                        </Button>
                    </div>

                    {/* قسم 3: سجل وقائمة العطل الرسمية المعرفة */}
                    <div className="bg-[var(--surface)] p-4 rounded-xl border border-[color:var(--border)] space-y-3">
                        <div className="flex items-center justify-between border-b border-[color:var(--border)] pb-2">
                            <h4 className="text-sm font-black text-[color:var(--ink)] flex items-center gap-2">
                                <span>📜</span>
                                <span>سجل العطل الرسمية والأعياد المعرفة بالنظام</span>
                            </h4>
                            <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] text-[color:var(--ink)] border border-[color:var(--border)] font-black text-xs">
                                المجموع: {officialHolidays.length} يوم
                            </span>
                        </div>
                        <p className="text-[11px] text-[color:var(--ink-2)] font-bold">العطل الثابتة (1/1، 6/1، 16/3، 21/3، 1/5) تُضاف تلقائياً كل سنة من 2027؛ والهجرية يسألك النظام عن بدايتها قبل موعدها.</p>

                        {officialHolidays.length === 0 ? (
                            <div className="text-center py-6 text-[color:var(--ink-2)] font-bold text-xs space-y-1">
                                <p>لا توجد أي عطل رسمية معرفة بالنظام حالياً.</p>
                                <p>يمكنك استخدام الخيارات أعلاه لتحديد العطل الرسمية والأعياد.</p>
                            </div>
                        ) : (
                            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                                {[...officialHolidays].sort().map((hDate) => (
                                    <div
                                        key={hDate}
                                        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-bold transition ${
                                            hDate === dailyReportDate
                                                ? 'bg-[var(--action-tint)] border-[color:var(--action)] text-[color:var(--action-ink)]'
                                                : 'bg-[var(--surface-muted)] border-[color:var(--border)] text-[color:var(--ink)]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-base">🎉</span>
                                            <span className="dir-ltr font-black">{hDate}</span>
                                            {fixedHolidayName(hDate) && (
                                                <>
                                                    <span className="font-bold">{fixedHolidayName(hDate)}</span>
                                                    <span className="px-2 py-0.5 rounded-md bg-[var(--surface)] text-[color:var(--ink-2)] border border-[color:var(--border)] text-[10px] font-black">ثابتة بالقانون</span>
                                                </>
                                            )}
                                            {hDate === dailyReportDate && (
                                                <span className="px-2 py-0.5 rounded-md bg-[var(--surface)] text-[color:var(--action-ink)] border border-[color:var(--action)] text-[10px] font-black">
                                                    التاريخ الحالي بالموقف
                                                </span>
                                            )}
                                        </div>
                                        {!fixedHolidayName(hDate) && (
                                            <Button
                                                variant="danger"
                                                size="sm"
                                                onClick={() => toggleOfficialHolidayDate(hDate)}
                                                title="حذف هذه العطلة"
                                            >
                                                <span>🗑️</span>
                                                <span>حذف</span>
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>

                {/* أسفل النافذة - أزرار الإجراءات */}
                <div className="bg-[var(--surface)] px-6 py-3 border-t border-[color:var(--border)] flex items-center justify-end">
                    <Button variant="secondary" onClick={() => setShowHolidaysModal(false)}>
                        إغلاق النافذة
                    </Button>
                </div>
            </div>
        </div>
    );
};
