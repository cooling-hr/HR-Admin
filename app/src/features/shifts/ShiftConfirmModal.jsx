import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { recalibrateAnchors } from '../../domain/shiftCycle';

// نافذة تأكيد إعادة ضبط وتثبيت الوجبة. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const ShiftConfirmModal = ({ ctx }) => {
    const { anchorDate, timeFormCodeEdits, dailyReportDate, dailyStatusOverrides, dataEntryOperator, hourlyLeaveRecords, hourlyLeaveTimings, mealAuthorizations, officialHolidays, overtimeHoursRecords, overtimeIds, overtimeByMonth, pendingDeletionRequest, pendingShiftConfirm, pushDataToCloud, safeStorage, setAnchorDate, setPendingShiftConfirm, setThreeShiftAnchorSquad, setTwoShiftAnchorSquad, showCustomAlert, staff, systemUsers, threeShiftAnchorSquad, twoShiftAnchorSquad } = ctx;
    return (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[120] flex items-center justify-center p-4 animate-fadeIn no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp">
                <ModalHeader icon="⚠️" title="تأكيد إعادة ضبط تدوير الوجبات" subtitle="إعادة معايرة الوجبة المعتمدة للنظام" />

                <div className="p-6 space-y-4 text-right overflow-y-auto min-h-0 flex-1">
                    <div className="bg-[var(--warn-tint)] border border-[color:var(--warn)] p-4 rounded-xl space-y-2 text-[color:var(--warn)]">
                        <p className="text-xs md:text-sm font-black leading-relaxed">
                            تنبيه هـام: تغيير وتحديد <span className="bg-[var(--surface)] text-[color:var(--ink)] border border-[color:var(--border-strong)] px-2.5 py-0.5 rounded-lg font-black font-mono">الوجبة {pendingShiftConfirm.squad}</span> كوجبة مستلمة بتاريخ <span className="underline font-black dir-ltr inline-block">{pendingShiftConfirm.date}</span> سيؤدي إلى إعادة حساب وتحديث جدول الوجبات لجميع الأيام القادمة والسابقة بناءً على هذا التعديل.
                        </p>
                    </div>

                    <p className="text-xs md:text-sm font-extrabold text-[color:var(--ink)] leading-relaxed">
                        هل أنت متأكد من تثبيت هذا التغيير واعتماد الوجبة الجديدة كمرجع أساسي للنظام؟
                    </p>
                </div>

                <div className="p-4 bg-[var(--surface-muted)] border-t border-[color:var(--border)] flex items-center gap-3 flex-shrink-0">
                    <Button
                        variant="primary"
                        className="flex-1"
                        onClick={() => {
                            const targetDate = pendingShiftConfirm.date || dailyReportDate;
                            setAnchorDate(targetDate);
                            safeStorage.setItem('shiftAnchorDate', targetDate);

                            // النوع الآخر تُحسب وجبته في التاريخ الجديد، فلا تنزاح دورته
                            const { threeSquad: newThreeSquad, twoSquad: newTwoSquad } = recalibrateAnchors(
                                { anchorDate, threeSquad: threeShiftAnchorSquad, twoSquad: twoShiftAnchorSquad },
                                pendingShiftConfirm.type, pendingShiftConfirm.squad, targetDate
                            );
                            setThreeShiftAnchorSquad(newThreeSquad);
                            safeStorage.setItem('threeShiftAnchorSquad', newThreeSquad);
                            setTwoShiftAnchorSquad(newTwoSquad);
                            safeStorage.setItem('twoShiftAnchorSquad', newTwoSquad);

                            // المزامنة السحابية الفورية لضمان عدم عودة الوجبة السابقة
                            pushDataToCloud({
                                staffData: staff,
                                systemUsersList: systemUsers,
                                officialHolidaysList: officialHolidays,
                                hourlyLeaveRecords: hourlyLeaveRecords,
                                hourlyLeaveTimings: hourlyLeaveTimings,
                                timeFormCodeEdits: timeFormCodeEdits,
                                mealAuthorizations: mealAuthorizations,
                                overtimeHoursRecords: overtimeHoursRecords,
                                dailyStatusOverrides: dailyStatusOverrides,
                                shiftAnchorDate: targetDate,
                                threeShiftAnchorSquad: newThreeSquad,
                                twoShiftAnchorSquad: newTwoSquad,
                                dataEntryOperator: dataEntryOperator,
                                overtimeSelectedIds: overtimeIds,
                                overtimeByMonth: overtimeByMonth,
                                lastCloudUpdate: new Date().toISOString(),
                                pendingDeletionRequest: pendingDeletionRequest
                            });

                            setPendingShiftConfirm(null);
                            showCustomAlert(`✅ تم تغيير وتثبيت الوجبة (${pendingShiftConfirm.squad}) بنجاح كمرجع أساسي للنظام وتعميمها سحابياً.`, 'success');
                        }}
                    >
                        <span>✅</span>
                        <span>نعم، اعتماد الوجبة وتأكيد التغيير</span>
                    </Button>
                    <Button variant="secondary" onClick={() => setPendingShiftConfirm(null)}>
                        التراجع (إلغاء)
                    </Button>
                </div>
            </div>
        </div>
    );
};
