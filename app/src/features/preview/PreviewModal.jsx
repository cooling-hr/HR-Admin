import React from 'react';
import { Button } from '../../ui/Button';

// نافذة معاينة الجداول وتصديرها. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const PreviewModal = ({ ctx }) => {
    const { org, ALL_CUSTOM_COLUMNS, dataEntryOperator, exportExcel, exportUnits, getColSpan, isCustomizable, previewData, previewTitle, printOrientation, printPreview, selectedUnit, setPreviewTitle, setPrintOrientation, setShowPreview, setVisiblePreviewColumns, shareViaWhatsApp, updateCell, view, visiblePreviewColumns, waterMonth, evalMonth } = ctx;
    return (
        <div className="preview-overlay">
            <div className="preview-container">
                <div className="preview-header">
                    <div>
                        <h2 className="text-base md:text-lg font-black">
                             {previewTitle || (
                              view === 'shift' ? 'جدول المناوبين' : 
                              view === 'morning' ? 'جدول الصباحي' : 
                              view === 'contract' ? 'جدول العقود (موظفو العقود)' : 
                              view === 'maa' ? `جدول الماء - ${waterMonth}` :
                              view === 'maaMorning' ? `ماء صباحي - ${waterMonth}` :
                              view === 'maaShift' ? `ماء مناوبين - ${waterMonth}` :
                              view === 'evaluation' ? `جدول التقييم - ${evalMonth}` : 
                              view === 'units' && selectedUnit ? `منتسبو ${selectedUnit.name}` :
                              view === 'dashboard' || view === 'home' ? 'نتائج البحث والاستعلام' :
                              'الملاك الكامل')}
                        </h2>
                        <p className="text-xs mt-1 text-[color:var(--ink-2)]">
                            يمكنك التعديل قبل التصدير • العقود في النهاية • الاسم الثلاثي
                        </p>
                    </div>
                    <Button variant="ghost" size="md" onClick={() => { setShowPreview(false); setPreviewTitle(''); }}>
                        ✕ إغلاق
                    </Button>
                </div>

                <div className="preview-body">
                    {/* لوحة تخصيص الأعمدة التفاعلية */}
                    {(view === 'dashboard' || view === 'home') && (
                        <div className="no-print mb-6 p-4 bg-[var(--surface-muted)] rounded-xl border border-[color:var(--border)]">
                            <div className="flex justify-between items-center flex-wrap gap-2 mb-3">
                                <h4 className="text-sm font-bold text-[color:var(--ink)] flex items-center gap-1.5">
                                    <span>⚙️</span>
                                    <span>تخصيص أعمدة الجدول والتصدير:</span>
                                </h4>
                                <div className="flex gap-2">
                                    <Button variant="secondary" size="sm" onClick={() => setVisiblePreviewColumns(ALL_CUSTOM_COLUMNS)}>
                                        ✓ تحديد الكل
                                    </Button>
                                    <Button variant="secondary" size="sm" onClick={() => setVisiblePreviewColumns([])}>
                                        ✕ إلغاء الكل
                                    </Button>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                                {ALL_CUSTOM_COLUMNS.map((col) => {
                                    const isChecked = visiblePreviewColumns.includes(col);
                                    return (
                                        <label key={col} 
                                            className={`flex items-center gap-2 p-1.5 px-2.5 rounded-lg border-2 cursor-pointer transition select-none text-xs font-bold ${
                                                isChecked 
                                                    ? 'bg-[var(--action-tint)] border-[color:var(--action)] text-[color:var(--action-ink)]' 
                                                    : 'bg-[var(--surface)] border-[color:var(--border)] text-[color:var(--ink-2)] hover:border-[color:var(--border-strong)]'
                                            }`}>
                                            <input type="checkbox" checked={isChecked}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setVisiblePreviewColumns([...visiblePreviewColumns, col]);
                                                    } else {
                                                        setVisiblePreviewColumns(visiblePreviewColumns.filter(c => c !== col));
                                                    }
                                                }}
                                                className="hidden" />
                                            <span>{isChecked ? '🟢' : '⚪'}</span>
                                            <span className="truncate">{col}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <table className="preview-table paper-sheet">
                        <thead>
                            <tr>
                                {previewData.length > 0 && previewData.find(d => d.type === 'data') && 
                                 Object.keys(previewData.find(d => d.type === 'data'))
                                    .filter(k => !['type', 'isFirst', 'location', 'locationSize', 'startRow', 'endRow', 'rowIndex'].includes(k) &&
                                                 (!isCustomizable || ['ت', 'الاسم الكامل', 'الأسم الكامل', 'الأسم الثلاثي', 'الاسم'].includes(k) || visiblePreviewColumns.includes(k)))
                                    .map((key, i) => <th key={i}>{key}</th>)
                                }
                            </tr>
                        </thead>
                        <tbody>
                            {previewData.map((row, idx) => {
                                if (row.type === 'page_break') return null; // ليس صفاً فعلياً — مجرد علامة يقرأها الصف التالي أدناه
                                // الصف التالي مباشرة لعلامة فاصل صفحة يحمل صنف الطباعة
                                // (لا صف فارغ منفصل — ملاحظة Codex: صف فارغ فعلي قد يطبع
                                // بحدوده وحشوه الخاصين فيُنتج فجوة أو صفاً فارغاً ظاهراً)
                                const needsPageBreak = idx > 0 && previewData[idx - 1].type === 'page_break';
                                if (row.type === 'signature_footer') {
                                    // تذييل توقيع مستقل بنهاية كل مجموعة (صباحي/ثلاثية/
                                    // ثنائية) في قائمة الماء الموحّدة — نفس محتوى تذييل
                                    // الصفحة الواحد أدناه، مكرَّر هنا داخل الجدول ليظهر
                                    // في نهاية صفحة كل مجموعة تحديداً لا نهاية المستند فقط
                                    return (
                                        <tr key={idx} className={`signature-footer-row ${needsPageBreak ? 'print-page-break' : ''}`}>
                                            <td colSpan={getColSpan()} className="signature-footer-cell">
                                                <div className="flex justify-between items-center text-slate-950 font-black text-sm md:text-base px-8 pt-10 pb-3">
                                                    <p className="font-black text-base md:text-lg text-slate-950">مسؤول الإدارة</p>
                                                    <p className="font-black text-base md:text-lg text-slate-950">مسؤول {org.terms.the}</p>
                                                </div>
                                                <div className="pt-2 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-700 font-bold px-2">
                                                    <span>منظم الموقف: <strong className="text-slate-950 font-black">{dataEntryOperator || '....................'}</strong></span>
                                                    <span>تاريخ الطباعة والتنظيم: <strong className="text-slate-950 font-black font-mono">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' })}</strong> ({new Date().toISOString().split('T')[0]})</span>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                }
                                if (row.type === 'separator') {
                                    return (
                                        <tr key={idx} className={needsPageBreak ? 'print-page-break' : ''}>
                                            <td colSpan={getColSpan()} className="location-separator">{row.content}</td>
                                        </tr>
                                    );
                                }
                                // أول صف في مجموعة وحدة (قائمة المناوبين أو كشف المرشحين من الوحدات): خلية المبررات تُدمج على صفوفها
                                const isFirstInLocation = row.isFirst && (view === 'shift' || row.locationSize > 0);

                                return (
                                    <tr key={idx} className={needsPageBreak ? 'print-page-break' : ''}>
                                        {Object.entries(row)
                                            .filter(([k]) => !['type', 'isFirst', 'location', 'locationSize', 'startRow', 'endRow', 'rowIndex'].includes(k) &&
                                                             (!isCustomizable || ['ت', 'الاسم الكامل', 'الأسم الكامل', 'الأسم الثلاثي', 'الاسم'].includes(k) || visiblePreviewColumns.includes(k)))
                                            .map(([key, value], i) => {
                                                if (key === 'مبررات التشغيل' && !isFirstInLocation) {
                                                    return null;
                                                }

                                                return (
                                                    <td key={i} 
                                                        rowSpan={isFirstInLocation && key === 'مبررات التشغيل' ? row.locationSize : 1}
                                                        className={isFirstInLocation && key === 'مبررات التشغيل' ? 'merged-cell justification-cell' : ''}>
                                                        {key === 'مبررات التشغيل' ? (
                                                            // قابل للتحرير كباقي الخلايا، ونص يلتف (حقل input بسطر واحد كان يقصّ المبرر الطويل)
                                                            // فقرة واحدة كما كانت في input: Enter ممنوع، لأن textContent يُسقط فاصل السطر فتلتصق الكلمات
                                                            <div contentEditable suppressContentEditableWarning role="textbox" aria-label="مبررات التشغيل"
                                                                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                                                                onBlur={(e) => { const t = e.currentTarget.textContent || ''; if (t !== (value || '')) updateCell(idx, key, t); }}
                                                                className="editable-cell">{value || ''}</div>
                                                        ) : key === 'ت' ? (
                                                            <span className="font-bold text-gray-700">{value}</span>
                                                        ) : (
                                                            // الملاحظات: الحقل يتسع لنصه (العرض الافتراضي ~20 حرفاً كان يقصّ «إجازة ذوي الاحتياجات الخاصة»)
                                                            <input type="text" value={value || ''}
                                                                size={key === 'الملاحظات' ? Math.max(20, String(value || '').length + 2) : undefined}
                                                                onChange={(e) => updateCell(idx, key, e.target.value)}
                                                                className="editable-cell" />
                                                        )}
                                                    </td>
                                                );
                                            })
                                        }
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* قسم عناوين التوقيعات النظيفة — يُخفى إن كان كل مجموعة تحمل تذييلها
                        الخاص بنهايتها داخل الجدول بالفعل (previewData بها signature_footer)،
                        وإلا لظهر تذييل مكرَّر عديم الفائدة بعد تذييل آخر مجموعة مباشرة */}
                    {!previewData.some(d => d.type === 'signature_footer') && (
                    <>
                    <div className="preview-signatures-row mt-52 mb-14 px-12 flex justify-between items-center text-slate-950 font-black text-sm md:text-base">
                        <div className="text-right">
                            <p className="font-black text-base md:text-lg text-slate-950">مسؤول الإدارة</p>
                        </div>
                        <div className="text-left">
                            <p className="font-black text-base md:text-lg text-slate-950">مسؤول {org.terms.the}</p>
                        </div>
                    </div>

                    {/* تذييل الورقة نزلت بنفس المقدار التناسبي أسفل التوقيعات بخط أصغر في نهاية الورقة */}
                    <div className="preview-page-footer pt-3 mt-48 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-700 font-bold px-2">
                        <span>منظم الموقف: <strong className="text-slate-950 font-black">{dataEntryOperator || '....................'}</strong></span>
                        <span>تاريخ الطباعة والتنظيم: <strong className="text-slate-950 font-black font-mono">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' })}</strong> ({new Date().toISOString().split('T')[0]})</span>
                    </div>
                    </>
                    )}
                </div>

                <div className="preview-footer">
                    <Button variant="secondary" onClick={() => { setShowPreview(false); setPreviewTitle(''); }}>
                        → رجوع
                    </Button>
                    <Button variant="secondary" onClick={shareViaWhatsApp}>
                        <span>📲</span>
                        <span>إرسال عبر واتساب</span>
                    </Button>

                    <div className="flex items-stretch rounded-lg overflow-hidden border border-slate-300 shadow-sm" title="اتجاه الورقة عند الطباعة">
                        {[['portrait', '📄 عمودي'], ['landscape', '📃 أفقي']].map(([val, label]) => (
                            <button key={val} onClick={() => setPrintOrientation(val)}
                                className={`px-3 py-3 text-sm font-bold transition ${printOrientation === val ? 'bg-[var(--action-tint)] text-[color:var(--action-ink)]' : 'bg-[var(--surface)] text-[color:var(--ink-2)] hover:bg-[var(--surface-muted)]'}`}>
                                {label}
                            </button>
                        ))}
                    </div>

                    <Button variant="primary" onClick={printPreview}>
                        🖨️ طباعة
                    </Button>

                    <Button variant="secondary" onClick={() => (view === 'units' && !previewTitle) ? exportUnits() : exportExcel()}>
                        📥 تصدير Excel
                    </Button>
                </div>
            </div>
        </div>
    );
};
