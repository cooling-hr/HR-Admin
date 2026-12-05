import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { localDateStr } from '../../core/dates';

// مركز الاستعادة والأرشيف الزمني السحابي. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const RestoreCenterModal = ({ ctx }) => {
    const { org, availableSnapshots, currentUserRole, fetchAvailableSnapshots, handleDownloadSnapshot, handleRestoreSnapshot, isLoadingSnapshots, selectedSnapshotPreview, setSelectedSnapshotPreview, setShowRestoreCenterModal, snapshotsError } = ctx;
    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-6 overflow-y-auto">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-fadeInUp my-auto">
                {/* ترويسة النافذة */}
                <ModalHeader
                    icon="🛡️"
                    title={<>
                        <span>مركز الاستعادة والأرشيف الزمني (Time-Machine Recovery)</span>
                        <span className="text-xs bg-[var(--surface-muted)] text-[color:var(--ink-2)] px-2 py-0.5 rounded-full border border-[color:var(--border)] mr-2">{currentUserRole === 'admin' ? 'خاص بالمدير 👑' : 'اطلاع وتنزيل 🛡️'}</span>
                    </>}
                    subtitle="أرشيف سحابي ومحلي تلقائي غير قابل للإلغاء لحفظ واسترجاع لقطات الأيام السابقة بضغطة زر"
                    onClose={() => {
                        setSelectedSnapshotPreview(null);
                        setShowRestoreCenterModal(false);
                    }}
                />

                <div className="p-5 md:p-6 space-y-5 flex-1 min-h-0 overflow-y-auto">
                    {/* بطاقة التوجيه والشرح */}
                    <div className="p-4 bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="space-y-1">
                            <h4 className="text-xs md:text-sm font-black text-[color:var(--ink)] flex items-center gap-1.5">
                                <span>💡 كيف يعمل نظام الأرشفة التلقائية؟</span>
                            </h4>
                            <p className="text-xs text-[color:var(--ink-2)] leading-relaxed">
                                يقوم النظام تلقائياً عند كل تعديل بحفظ <strong>لقطة كاملة مستقلة (Snapshot)</strong> لكل يوم في مجلد الأرشيف السحابي والمحلي. يمكنك معاينة أي يوم، تنزيل ملفه الاحتياطي، أو استعادته فورياً ليصبح هو القاعدة الحية.
                            </p>
                        </div>
                        <Button
                            variant="secondary"
                            onClick={fetchAvailableSnapshots}
                            disabled={isLoadingSnapshots}
                            className="whitespace-nowrap"
                        >
                            <span>{isLoadingSnapshots ? '⏳' : '🔄'}</span>
                            <span>تحديث قائمة الأرشيف</span>
                        </Button>
                    </div>

                    {/* معاينة تفاصيل لقطة محددة */}
                    {selectedSnapshotPreview && (
                        <div className="p-4 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded-xl border border-[color:var(--border)] space-y-3 animate-fadeIn">
                            <div className="flex justify-between items-center flex-wrap gap-2 border-b border-[color:var(--border)] pb-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-xl">📅</span>
                                    <span className="text-sm font-black text-[color:var(--ink)]">تفاصيل لقطة أرشيف يوم [{selectedSnapshotPreview.date}]</span>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => setSelectedSnapshotPreview(null)}>
                                    إغلاق المعاينة
                                </Button>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div className="bg-[var(--surface)] p-2.5 rounded-xl border border-[color:var(--border)]">
                                    <div className="text-[color:var(--ink-2)] text-[10px]">👥 عدد الموظفين بالملاك:</div>
                                    <div className="font-bold text-sm text-[color:var(--ink)] mt-0.5">{selectedSnapshotPreview.staffCount} موظف</div>
                                </div>
                                <div className="bg-[var(--surface)] p-2.5 rounded-xl border border-[color:var(--border)]">
                                    <div className="text-[color:var(--ink-2)] text-[10px]">📅 أيام المواقف المسجلة:</div>
                                    <div className="font-bold text-sm text-[color:var(--ink)] mt-0.5">{selectedSnapshotPreview.overridesCount} أيام</div>
                                </div>
                                <div className="bg-[var(--surface)] p-2.5 rounded-xl border border-[color:var(--border)]">
                                    <div className="text-[color:var(--ink-2)] text-[10px]">👤 القائم بآخر حفظ:</div>
                                    <div className="font-bold text-xs text-[color:var(--ink)] mt-0.5 truncate">{selectedSnapshotPreview.savedBy}</div>
                                </div>
                                <div className="bg-[var(--surface)] p-2.5 rounded-xl border border-[color:var(--border)]">
                                    <div className="text-[color:var(--ink-2)] text-[10px]">⏰ وقت الختم الزمني:</div>
                                    <div className="font-bold text-[10px] text-[color:var(--ink-2)] mt-0.5 truncate">{new Date(selectedSnapshotPreview.timestamp).toLocaleTimeString('ar-IQ')}</div>
                                </div>
                            </div>
                            <div className="flex justify-end flex-wrap gap-2 pt-1">
                                {currentUserRole === 'admin' && (
                                    <Button variant="primary" size="sm" onClick={() => handleRestoreSnapshot(selectedSnapshotPreview)}>
                                        <span>⏪ اعتماد واستعادة هذه النسخة كقاعدة حية</span>
                                    </Button>
                                )}
                                <Button variant="secondary" size="sm" onClick={() => handleDownloadSnapshot(selectedSnapshotPreview)}>
                                    <span>📥 تنزيل ملف النسخة (JSON)</span>
                                </Button>
                            </div>
                        </div>
                    )}

                        {currentUserRole !== 'admin' && (
                            <div className="mb-3 p-3 bg-[var(--warn-tint)] border border-[color:var(--warn)] rounded-xl text-xs font-bold text-[color:var(--warn)]">
                                🛡️ يمكنك استعراض اللقطات وتنزيلها. اعتماد لقطة كقاعدة حية يبدّل بيانات {org.terms.the} {org.terms.whole} ويبقى بيد مدير النظام.
                            </div>
                        )}
                    {/* قائمة اللقطات المتاحة */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center px-1">
                            <span className="text-xs md:text-sm font-black text-[color:var(--ink)] flex items-center gap-1.5">
                                <span>📋 قائمة اللقطات والنسخ المؤرشفة:</span>
                                <span className="text-[11px] bg-[var(--surface-muted)] text-[color:var(--ink-2)] border border-[color:var(--border)] px-2 py-0.5 rounded-full font-bold">{availableSnapshots.length} نسخة محفوظة</span>
                            </span>
                        </div>

                        {snapshotsError && (
                            <div className="p-3 bg-[var(--danger-tint)] border border-[color:var(--danger-border)] rounded-xl text-xs font-bold text-[color:var(--danger)]">
                                ⚠️ {snapshotsError}
                            </div>
                        )}

                        {isLoadingSnapshots ? (
                            <div className="p-8 text-center bg-[var(--surface-muted)] rounded-xl border border-[color:var(--border)]">
                                <div className="text-3xl animate-spin mb-2">⏳</div>
                                <div className="text-xs font-bold text-[color:var(--ink-2)]">جارٍ قراءة الأرشيف السحابي والمحلي...</div>
                            </div>
                        ) : availableSnapshots.length === 0 ? (
                            <div className="p-8 text-center bg-[var(--surface-muted)] rounded-xl border border-[color:var(--border)] text-[color:var(--ink-2)] space-y-2">
                                <div className="text-4xl">📭</div>
                                <div className="text-sm font-bold">لا توجد لقطات مؤرشفة حالياً</div>
                                <p className="text-xs text-[color:var(--ink-2)]">سيقوم النظام بإنشاء أول لقطة تلقائياً فور إجراء وحفظ أي تعديل جديد على الموقف أو الملاك.</p>
                            </div>
                        ) : (
                            <div className="bg-[var(--surface)] rounded-xl border border-[color:var(--border)] overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-right border-collapse text-xs">
                                        <thead>
                                            <tr className="bg-[var(--surface-muted)] text-[color:var(--ink)] border-b border-[color:var(--border)]">
                                                <th className="p-3 font-black text-center w-10">ت</th>
                                                <th className="p-3 font-black">تاريخ اللقطة</th>
                                                <th className="p-3 font-black text-center">وقت الحفظ</th>
                                                <th className="p-3 font-black text-center">الملاك</th>
                                                <th className="p-3 font-black text-center">أيام المواقف</th>
                                                <th className="p-3 font-black text-center">القائم بالحفظ</th>
                                                <th className="p-3 font-black text-center w-48">الإجراءات</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[color:var(--border)]">
                                            {availableSnapshots.map((snap, idx) => {
                                                const isToday = snap.date === localDateStr();
                                                return (
                                                    <tr key={snap.date} className={`hover:bg-[var(--surface-muted)] transition ${isToday ? 'bg-[var(--action-tint)] font-bold' : ''}`}>
                                                        <td className="p-3 text-center font-bold text-[color:var(--ink-2)]">{idx + 1}</td>
                                                        <td className="p-3 font-black text-[color:var(--ink)]">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-mono text-xs">{snap.date}</span>
                                                                {isToday && <span className="text-[10px] bg-[var(--ok-tint)] text-[color:var(--ok)] px-1.5 py-0.2 rounded-full font-bold">اليوم</span>}
                                                            </div>
                                                        </td>
                                                        <td className="p-3 text-center font-mono text-[11px] text-[color:var(--ink-2)]">
                                                            {new Date(snap.timestamp).toLocaleTimeString('ar-IQ')}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-[color:var(--ink)]">
                                                            {snap.staffCount} موظف
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-[color:var(--ink)]">
                                                            <span className="bg-[var(--surface-muted)] px-2 py-0.5 rounded-full border border-[color:var(--border)] text-[11px]">
                                                                {snap.overridesCount} أيام
                                                            </span>
                                                        </td>
                                                        <td className="p-3 text-center text-[color:var(--ink-2)] text-[11px]">
                                                            {snap.savedBy}
                                                        </td>
                                                        <td className="p-3 text-center">
                                                            <div className="flex items-center justify-center gap-1">
                                                                <Button
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => setSelectedSnapshotPreview(snap)}
                                                                    title="معاينة تفاصيل اللقطة"
                                                                >
                                                                    👁️ معاينة
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => handleDownloadSnapshot(snap)}
                                                                    title="تنزيل ملف JSON"
                                                                    aria-label="تنزيل ملف JSON"
                                                                >
                                                                    📥
                                                                </Button>
                                                                {currentUserRole === 'admin' && (
                                                                    <Button
                                                                        variant="secondary"
                                                                        size="sm"
                                                                        onClick={() => handleRestoreSnapshot(snap)}
                                                                        title="استعادة واعتماد هذه النسخة"
                                                                    >
                                                                        ⏪ استعادة
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* تذييل النافذة */}
                <div className="bg-[var(--surface-muted)] p-4 border-t border-[color:var(--border)] flex-shrink-0 flex flex-col sm:flex-row justify-between items-center gap-3">
                    <span className="text-[11px] font-bold text-[color:var(--ink-2)] flex items-center gap-1">
                        <span>🔒</span>
                        <span>حماية الأرشيف: عمليات الاستعادة تتطلب مصادقة رمز مدير النظام للتأكيد.</span>
                    </span>
                    <Button
                        variant="secondary"
                        onClick={() => {
                            setSelectedSnapshotPreview(null);
                            setShowRestoreCenterModal(false);
                        }}
                        className="w-full sm:w-auto"
                    >
                        إغلاق
                    </Button>
                </div>
            </div>
        </div>
    );
};
