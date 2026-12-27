import React from 'react';
import ReactDOM from 'react-dom';
import { Button } from '../../ui/Button';
import { formatMobileNumber } from '../../core/arabic';
import { shareText } from '../../core/shareText';
import { employeeCardText } from './employeeCardText';

// بطاقة ملف المنتسب قبل الطباعة (عبر portal تحت body). الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const EmployeeCardModal = ({ ctx }) => {
    const { cardFieldsVisibility, org, printEmployeeCard, selectedEmployeeCard, setCardFieldsVisibility, setSelectedEmployeeCard, setShowFieldCustomizer, showFieldCustomizer } = ctx;
    return ReactDOM.createPortal((
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 print:p-0 print:bg-white print:static card-print-root">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] print:bg-white max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-fadeInUp print:shadow-none print:border-none print:max-w-none print:w-full print:max-h-none">
                {/* Header */}
                <div className="bg-[var(--surface)] border-b border-[color:var(--border)] p-5 sm:p-6 text-[color:var(--ink)] relative flex justify-between items-start flex-shrink-0 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-800 print:p-4">
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="w-20 h-20 rounded-xl border-2 border-[color:var(--border)] bg-[var(--surface-muted)] flex items-center justify-center overflow-hidden flex-shrink-0">
                            {selectedEmployeeCard.photo ? (
                                <img src={selectedEmployeeCard.photo} className="w-full h-full object-cover" alt={selectedEmployeeCard.name} />
                            ) : (
                                <span className="text-4xl">👤</span>
                            )}
                        </div>
                        <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[color:var(--ink-2)] print:text-slate-600 mb-0.5">{org.company} · {org.department}</div>
                            <h2 className="text-2xl font-black leading-tight">{selectedEmployeeCard.name}</h2>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="px-2.5 py-0.5 bg-[var(--surface-muted)] text-[color:var(--ink)] print:bg-slate-100 print:text-slate-800 text-xs font-bold rounded-lg border border-[color:var(--border)]">
                                    👔 {selectedEmployeeCard.jobTitle || 'منتسب'}
                                </span>
                                <span className="px-2.5 py-0.5 bg-[var(--surface-muted)] text-[color:var(--ink)] print:bg-slate-100 print:text-slate-800 text-xs font-bold rounded-lg border border-[color:var(--border)]">
                                    📍 {selectedEmployeeCard.unit || selectedEmployeeCard.location || 'غير محدد'}
                                </span>
                            </div>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedEmployeeCard(null)}
                        aria-label="إغلاق"
                        className="print:hidden"
                    >
                        ✕
                    </Button>
                </div>

                {/* Card Details Grid */}
                <div className="p-5 sm:p-6 space-y-4 text-slate-800 text-xs flex-1 overflow-y-auto scrollbar-thin">
                    {/* شريط تخصيص الحقول وإظهارها/إخفائها مع زر التطبيق */}
                    {showFieldCustomizer && (
                        <div className="p-4 bg-[var(--surface-muted)] rounded-xl border border-[color:var(--border)] space-y-3 animate-fadeIn print:hidden">
                            <div className="text-xs font-black text-slate-800 flex justify-between items-center flex-wrap gap-2">
                                <span>⚙️ حدد الحقول المطلوبة فقط لإظهارها وتقليص حجم البطاقة:</span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setCardFieldsVisibility({ mobile: true, jobNumber: true, workType: true, education: true, bloodType: true, safetySizes: true })}
                                >
                                    تحديد جميع الحقول
                                </Button>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-700 font-bold">
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.mobile} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, mobile: e.target.checked})} className="rounded text-blue-600" />
                                    <span>📱 رقم الهاتف النقال</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.jobNumber} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, jobNumber: e.target.checked})} className="rounded text-blue-600" />
                                    <span>🆔 الرقم الوظيفي</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.workType} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, workType: e.target.checked})} className="rounded text-blue-600" />
                                    <span>⏰ طبيعة العمل</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.education} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, education: e.target.checked})} className="rounded text-blue-600" />
                                    <span>🎓 التحصيل الدراسي</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.bloodType} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, bloodType: e.target.checked})} className="rounded text-blue-600" />
                                    <span>🩸 فصيلة الدم</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                    <input type="checkbox" checked={cardFieldsVisibility.safetySizes} onChange={(e) => setCardFieldsVisibility({...cardFieldsVisibility, safetySizes: e.target.checked})} className="rounded text-blue-600" />
                                    <span>👕 قياس البدلة والحذاء</span>
                                </label>
                            </div>
                            <div className="flex justify-end pt-1">
                                <Button variant="secondary" size="sm" onClick={() => setShowFieldCustomizer(false)}>
                                    <span>💾</span>
                                    <span>تطبيق وعرض الحقول المختارة فقط</span>
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* شبكة الحقول النشطة الذكية المتناسقة */}
                    {(() => {
                        const activeItems = [];
                        if (cardFieldsVisibility.mobile) {
                            activeItems.push(
                                <div key="mobile" className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-1">📱 رقم الهاتف النقال:</div>
                                    <div className="text-sm font-mono font-black text-slate-800 text-right">
                                        <span dir="ltr" className="inline-block dir-ltr">
                                            {formatMobileNumber(selectedEmployeeCard.mobile || selectedEmployeeCard.phone)}
                                        </span>
                                    </div>
                                </div>
                            );
                        }
                        if (cardFieldsVisibility.jobNumber) {
                            activeItems.push(
                                <div key="jobNo" className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-1">🆔 الرقم الوظيفي / السجل:</div>
                                    <div className="text-sm font-mono font-black text-slate-800">
                                        {selectedEmployeeCard.jobNumber || 'غير مسجل'}
                                    </div>
                                </div>
                            );
                        }
                        if (cardFieldsVisibility.workType) {
                            activeItems.push(
                                <div key="wt" className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-0.5">⏰ طبيعة العمل:</div>
                                    <div className="font-bold text-slate-800">{selectedEmployeeCard.workType || 'صباحي'}</div>
                                </div>
                            );
                        }
                        if (cardFieldsVisibility.education) {
                            activeItems.push(
                                <div key="edu" className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-0.5">🎓 التحصيل الدراسي:</div>
                                    <div className="font-bold text-slate-800">{selectedEmployeeCard.education || 'غير محدد'}</div>
                                </div>
                            );
                        }
                        if (cardFieldsVisibility.bloodType) {
                            activeItems.push(
                                <div key="blood" className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-0.5">🩸 فصيلة الدم:</div>
                                    <div className="font-bold text-red-600 font-mono">{selectedEmployeeCard.bloodType || 'غير محدد'}</div>
                                </div>
                            );
                        }

                        if (activeItems.length === 0 && !cardFieldsVisibility.safetySizes) {
                            return (
                                <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center text-slate-500 font-bold">
                                    ⚠️ يرجى تحديد حقل واحد على الأقل من شريط التخصيص بالأعلى لإظهاره بالبطاقة.
                                </div>
                            );
                        }

                        const gridCols = activeItems.length === 1 ? 'grid-cols-1' : (activeItems.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3');

                        return (
                            <div className={`grid ${gridCols} gap-3`}>
                                {activeItems}
                            </div>
                        );
                    })()}

                    {/* قياسات السلامة والبدلة الموحدة */}
                    {cardFieldsVisibility.safetySizes && (
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                            <div className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                                <span>👕</span>
                                <span>قياسات السلامة والبدلة المعتمدة للمنتسب:</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-center">
                                <div className="bg-white p-3 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-0.5">👕 قياس البدلة:</div>
                                    <div className="font-extrabold text-slate-800 text-sm">{selectedEmployeeCard.uniformSize || 'غير مسجل'}</div>
                                </div>
                                <div className="bg-white p-3 rounded-xl border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold mb-0.5">🥾 قياس حذاء السلامة:</div>
                                    <div className="font-extrabold text-slate-800 text-sm">{selectedEmployeeCard.shoeSafetySize || selectedEmployeeCard.shoeSize || 'غير مسجل'}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* أزرار التحكم والطباعة وتخصيص الحقول */}
                    <div className="flex justify-between items-center flex-wrap gap-2 pt-2 print:hidden">
                        <Button
                            variant="secondary"
                            onClick={() => setShowFieldCustomizer(!showFieldCustomizer)}
                            title="تحديد الحقول التي ترغب بإظهارها أو إخفائها"
                        >
                            <span>⚙️</span>
                            <span>{showFieldCustomizer ? 'إخفاء لوحة التحديد' : 'تخصيص وتنسيق الحقول'}</span>
                        </Button>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="secondary" onClick={() => shareText('بطاقة المنتسب', employeeCardText(selectedEmployeeCard, cardFieldsVisibility, org))} title="تُرسل الحقول الظاهرة في البطاقة وحدها">
                                <span aria-hidden="true">📲</span>
                                <span>إرسال عبر واتساب</span>
                            </Button>
                            <Button variant="primary" onClick={printEmployeeCard}>
                                <span>🖨️</span>
                                <span>طباعة بطاقة المنتسب A4</span>
                            </Button>
                            <Button variant="secondary" onClick={() => setSelectedEmployeeCard(null)}>
                                إغلاق
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    ), document.body);
};
