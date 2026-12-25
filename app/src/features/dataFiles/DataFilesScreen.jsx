import React from 'react';
import { PageHeader } from '../../ui/PageHeader';

// استيراد البيانات وتصدير النسخة الاحتياطية. الحسابات ومسح القاعدة إجراءات إدارة نظام، فمكانها قائمة
// المستخدم في الترويسة (حيث يراها من يملك صلاحيتها). كل إجراء هنا بشكل واحد: مربع أيقونة ملوّن،
// وعنوان، وسطر وصف. طباعة الاستمارة في تبويب الملاك (قائمة ⋯).
export const DataFilesScreen = ({ ctx }) => {
    const { exportBackupJSON, exportStandardExcel, fileInputRef, loadFile, showBackupWarning, staff } = ctx;
    return (
        <>
            <PageHeader accent="brand" icon="file-spreadsheet" title="استيراد وتصدير" />
            <div className={`bg-[var(--surface)] rounded-xl overflow-hidden border border-[color:var(--border)] ${staff.length > 0 ? '' : 'max-w-xl mx-auto w-full'}`}>
                <div className="bg-[var(--surface)] border-b border-[color:var(--border)] px-5 py-4 flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--surface-muted)] rounded-lg flex items-center justify-center text-xl flex-shrink-0">📊</div>
                    <div className="min-w-0">
                        <div className="text-[color:var(--ink)] font-bold text-base">استيراد وتصدير البيانات</div>
                        <div className="text-[color:var(--ink-2)] text-xs mt-0.5 truncate">
                            {staff.length > 0 ? `${staff.length} موظف محمل · ✅ جاهزة` : 'لم يتم التحميل بعد'}
                        </div>
                    </div>
                </div>

                {/* على الشاشات العريضة: الاستيراد والتصدير جنباً إلى جنب، زر لكل منهما */}
                <div className={`grid grid-cols-1 ${staff.length > 0 ? 'lg:grid-cols-2' : ''}`}>
                    {/* استيراد */}
                    <div className={`p-4 space-y-2 ${staff.length > 0 ? 'lg:border-l border-[color:var(--border)]' : ''}`}>
                        <div className="text-xs font-bold text-gray-500">📥 استيراد</div>
                        <label className="w-full flex items-center gap-3 px-4 py-2.5 bg-[var(--action-tint)] hover:bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-lg transition-colors text-right cursor-pointer focus-within:ring-2 focus-within:ring-[color:var(--action)]">
                            <span className="w-9 h-9 bg-[var(--action)] text-[color:var(--on-action)] rounded-lg flex items-center justify-center flex-shrink-0 text-base">📂</span>
                            <div className="min-w-0">
                                <div className="font-bold text-[color:var(--ink)] text-sm">
                                    {staff.length === 0 ? 'تحميل ملف Excel' : 'تحميل قاعدة بيانات جديدة'}
                                </div>
                                <div className="text-xs text-[color:var(--ink-2)]">
                                    {staff.length === 0 ? 'يدعم ملفات .xlsx و .xls و .json و .txt' : 'ملف Excel أو JSON — يستبدل البيانات الحالية'}
                                </div>
                            </div>
                            <input type="file" accept=".xlsx,.xls,.json,.txt,application/json,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="sr-only"
                                ref={fileInputRef} onChange={loadFile} />
                        </label>
                    </div>

                    {/* تصدير: الموضع الوحيد للنسخة الاحتياطية؛ لا شيء يُصدَّر قبل التحميل */}
                    {staff.length > 0 && (
                        <div className="p-4 space-y-2 border-t lg:border-t-0 border-[color:var(--border)]">
                            <div className="text-xs font-bold text-gray-500">📤 تصدير</div>
                            <button onClick={exportBackupJSON} className={`w-full flex items-center gap-3 px-4 py-2.5 bg-[var(--action-tint)] hover:bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-lg transition-colors text-right ${showBackupWarning ? 'ring-2 ring-[color:var(--warn)]' : ''}`}>
                                <span className="w-9 h-9 bg-[var(--action)] text-[color:var(--on-action)] rounded-lg flex items-center justify-center flex-shrink-0 text-base">💾</span>
                                <div className="min-w-0">
                                    <div className="font-bold text-[color:var(--ink)] text-sm">تصدير نسخة احتياطية (JSON)</div>
                                    <div className={`text-xs ${showBackupWarning ? 'text-[color:var(--warn)]' : 'text-[color:var(--ink-2)]'}`}>{showBackupWarning ? 'لم تُؤخذ نسخة منذ أكثر من 7 أيام' : 'نسخة احتياطية كاملة لقاعدة البيانات'}</div>
                                </div>
                            </button>
                            <button type="button" onClick={exportStandardExcel} className="w-full flex items-center gap-3 px-4 py-2.5 bg-[var(--action-tint)] hover:bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-lg transition-colors text-right cursor-pointer">
                                <span className="w-9 h-9 bg-[var(--action)] text-[color:var(--on-action)] rounded-lg flex items-center justify-center flex-shrink-0 text-base">📑</span>
                                <div className="min-w-0">
                                    <div className="font-bold text-[color:var(--ink)] text-sm">جدول قياسي (Excel)</div>
                                    <div className="text-xs text-[color:var(--ink-2)]">كل المنتسبين بالأعمدة السبعة عشر المعتمدة، بلا أثر للتصفية</div>
                                </div>
                            </button>
                        </div>
                    )}
                </div>

                {staff.length === 0 && (
                    <div className="px-5 py-3 bg-amber-50 border-t border-amber-100 text-sm text-amber-700 flex items-center gap-2">
                        <span>👋</span>
                        <span>مرحباً! ابدأ بتحميل ملف Excel لعرض بيانات الموظفين</span>
                    </div>
                )}
            </div>
        </>
    );
};
