import React from 'react';
import { Button } from '../../ui/Button';
import { percentExact, peopleWord } from '../../domain/staffStats';
import { localDateStr } from '../../core/dates';

// عدد الخلايا المعدَّلة بمعدودها
const editedWord = (n) => {
    const r = n % 100;
    return n === 1 ? 'حقل واحد' : n === 2 ? 'حقلان' : `${n} ${r >= 3 && r <= 10 ? 'حقول' : r >= 11 ? 'حقلاً' : 'حقل'}`;
};
const NAME_KEYS = ['ت', 'الاسم الكامل', 'الأسم الكامل', 'الأسم الثلاثي', 'الاسم'];

// نافذة معاينة الجداول وتصديرها. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const PreviewModal = ({ ctx }) => {
    const { org, ALL_CUSTOM_COLUMNS, dataEntryOperator, setDataEntryOperator, exportExcel, exportUnits, getColSpan, isCustomizable, previewData, previewTitle, printOrientation, printPreview, selectedUnit, setPreviewTitle, setPrintOrientation, setShowPreview, setVisiblePreviewColumns, shareViaWhatsApp, updateCell, view, visiblePreviewColumns, waterMonth, evalMonth, names, hasRecord, toggleNameColumn, pickNameColumns, cancelNameEdits, openFileFromNames, openPhotoCard } = ctx;
    // names: نافذة «نتائج البحث والاستعلام» وحدها؛ بقية الأوراق names فيها null ولا يتغير فيها شيء.
    // وnames.card: النافذة نفسها بطاقةً لمنتسب واحد من البحث
    const isEdited = (idx, key, value) => !!names && String(value ?? '') !== String(names.orig[idx]?.[key] ?? '');
    const edited = names ? previewData.reduce((n, row, idx) => n + Object.keys(row).filter(k => isEdited(idx, k, row[k])).length, 0) : 0;
    const close = () => { setShowPreview(false); setPreviewTitle(''); };
    return (
        <div className="preview-overlay">
            <div className={names ? 'preview-container nm-win' : 'preview-container'}>
                <div className="preview-header">
                    {names && <span className="nm-ico no-print" aria-hidden="true">📋</span>}
                    <div>
                        <h2 className={names?.asked ? 'nm-crumb' : 'text-base md:text-lg font-black'}>
                             {names?.card ? 'بطاقة المنتسب' : previewTitle || (
                              view === 'shift' ? 'جدول المناوبين' : 
                              view === 'morning' ? 'جدول الصباحي' : 
                              view === 'contract' ? 'جدول العقود (موظفو العقود)' : 
                              view === 'maa' ? `جدول الماء - ${waterMonth}` :
                              view === 'maaMorning' ? `ماء صباحي - ${waterMonth}` :
                              view === 'maaShift' ? `ماء مناوبين - ${waterMonth}` :
                              view === 'evaluation' ? `جدول التقييم - ${evalMonth}` : 
                              view === 'units' && selectedUnit ? `منتسبو ${selectedUnit.name}` :
                              view === 'units' && previewData.length > 0 && !previewData.some(d => d.type === 'separator') ? 'منتسبون بلا وحدة' :
                              view === 'home' ? 'نتائج البحث والاستعلام' :
                              'الملاك الكامل')}
                        </h2>
                        {!names ? (
                            <p className="text-xs mt-1 text-[color:var(--ink-2)]">
                                يمكنك التعديل قبل التصدير • العقود في النهاية • الاسم الثلاثي
                            </p>
                        ) : names.asked && <p className="nm-asked no-print">{names.asked}</p>}
                    </div>
                    {names?.card && hasRecord(names.ids[0]) && (
                        <p className="nm-share no-print">
                            <button type="button" onClick={() => openPhotoCard(names.ids[0])}><span aria-hidden="true">🪪</span> بطاقة بالصورة للطباعة</button>
                        </p>
                    )}
                    {names && !names.card && (
                        <p className="nm-share no-print">
                            <b>{names.ids.length}</b> {names.ids.length === names.total
                                ? peopleWord(names.total)
                                : <>من {names.total}، <bdi>{percentExact(names.ids.length, names.total)}</bdi> من {org.terms.the}</>}
                        </p>
                    )}
                    <Button variant="ghost" size="md" className={names ? 'nm-close' : ''} onClick={close}>
                        <span><span aria-hidden="true">✕</span> إغلاق</span>
                    </Button>
                </div>

                <div className="preview-body">
                    {/* لوحة تخصيص الأعمدة التفاعلية */}
                    {names && (
                        <section className="no-print nm-cols" aria-label="تخصيص أعمدة الجدول والتصدير">
                            <div className="nm-wh">
                                <h3><span aria-hidden="true">⚙️</span> أعمدة الجدول والتصدير</h3>
                                <p>اضغط أي خانة في الجدول لتعديلها قبل الطباعة أو التصدير، ولا يتغير شيء في السجلات.</p>
                                <button type="button" onClick={() => pickNameColumns(ALL_CUSTOM_COLUMNS)}><span aria-hidden="true">✓</span> تحديد الكل</button>
                                <button type="button" onClick={() => pickNameColumns([])}><span aria-hidden="true">✕</span> إلغاء الكل</button>
                            </div>
                            <div className="nm-ch">
                                {ALL_CUSTOM_COLUMNS.map((col) => (
                                    <button key={col} type="button" aria-pressed={visiblePreviewColumns.includes(col)} onClick={() => toggleNameColumn(col)}>
                                        <i aria-hidden="true" />{col}
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* جدول الأسماء يتبع الوضع الليلي على الشاشة، والمطبوع أبيض بقواعد الطباعة نفسها */}
                    <table className={names ? 'preview-table nm-table' : 'preview-table paper-sheet'}>
                        <thead>
                            <tr>
                                {previewData.length > 0 && previewData.find(d => d.type === 'data') && 
                                 Object.keys(previewData.find(d => d.type === 'data'))
                                    .filter(k => !['type', 'isFirst', 'location', 'locationSize', 'startRow', 'endRow', 'rowIndex'].includes(k) &&
                                                 (!isCustomizable || NAME_KEYS.includes(k) || visiblePreviewColumns.includes(k)))
                                    .map((key) => <th key={key}>{key}</th>)
                                }
                                {names && <th className="no-print nm-file"><span className="sr-only">الملف</span></th>}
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
                                                    <span>تاريخ الطباعة والتنظيم: <strong className="text-slate-950 font-black font-mono">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' })}</strong> ({localDateStr()})</span>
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
                                                             (!isCustomizable || NAME_KEYS.includes(k) || visiblePreviewColumns.includes(k)))
                                            .map(([key, value]) => {
                                                if (key === 'مبررات التشغيل' && !isFirstInLocation) {
                                                    return null;
                                                }

                                                return (
                                                    <td key={key} 
                                                        rowSpan={isFirstInLocation && key === 'مبررات التشغيل' ? row.locationSize : 1}
                                                        className={isFirstInLocation && key === 'مبررات التشغيل' ? 'merged-cell justification-cell' : isEdited(idx, key, value) ? 'nm-ed' : ''}>
                                                        {key === 'مبررات التشغيل' ? (
                                                            // قابل للتحرير كباقي الخلايا، ونص يلتف (حقل input بسطر واحد كان يقصّ المبرر الطويل)
                                                            // فقرة واحدة كما كانت في input: Enter ممنوع، لأن textContent يُسقط فاصل السطر فتلتصق الكلمات
                                                            <div contentEditable suppressContentEditableWarning role="textbox" aria-label="مبررات التشغيل"
                                                                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                                                                onBlur={(e) => { const t = e.currentTarget.textContent || ''; if (t !== (value || '')) updateCell(idx, key, t); }}
                                                                onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/^\s*[\r\n]+|[\r\n]+\s*$/g, '').replace(/\s*[\r\n]+\s*/g, ' ')); }}
                                                                className="editable-cell">{value || ''}</div>
                                                        ) : key === 'ت' ? (
                                                            <span className="font-bold text-gray-700">{value}</span>
                                                        ) : key === 'الملاحظات' && !names ? (
                                                            // ملاحظات الأوراق تلتف (موقفان في اليوم يطيلانها): حقل input بسطر واحد كان يزاحم الأعمدة أو يُقصّ
                                                            <div contentEditable suppressContentEditableWarning role="textbox" aria-label={key}
                                                                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                                                                onBlur={(e) => { const t = e.currentTarget.textContent || ''; if (t !== String(value || '')) updateCell(idx, key, t); }}
                                                                onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/^\s*[\r\n]+|[\r\n]+\s*$/g, '').replace(/\s*[\r\n]+\s*/g, ' ')); }}
                                                                className={`editable-cell min-h-[1.6em] break-words ${value ? 'min-w-[11rem]' : 'min-w-[6rem]'}`}>{value || ''}</div>
                                                        ) : (
                                                            // الملاحظات: الحقل يتسع لنصه (العرض الافتراضي ~20 حرفاً كان يقصّ «إجازة ذوي الاحتياجات الخاصة»)
                                                            <input type="text" value={value || ''} aria-label={key}
                                                                size={key === 'الملاحظات' ? Math.max(20, String(value || '').length + 2)
                                                                    : !names && 'الموقف اليومي' in row ? Math.max(4, String(value || '').length + 1) : undefined}
                                                                onChange={(e) => updateCell(idx, key, e.target.value)}
                                                                // كشف الموقف اليومي: كل حقل بعرض نصه، فالعرض المتساوي كان يقصّ الاسم والموقف
                                                                className={`editable-cell${!names && 'الموقف اليومي' in row ? ' w-auto min-w-full [field-sizing:content]' : ''}`} />
                                                        )}
                                                    </td>
                                                );
                                            })
                                        }
                                        {/* على الشاشة وحدها؛ ومن حُذف سجله لا زر له */}
                                        {names && (
                                            <td className="no-print nm-file">
                                                {hasRecord(names.ids[idx]) && (
                                                    <button type="button" aria-label={`ملف ${row['الاسم الكامل']}`} onClick={(e) => openFileFromNames(names.ids[idx], e.currentTarget)}>
                                                        <span aria-hidden="true">🧑‍💼</span> الملف
                                                    </button>
                                                )}
                                            </td>
                                        )}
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
                        <span>تاريخ الطباعة والتنظيم: <strong className="text-slate-950 font-black font-mono">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' })}</strong> ({localDateStr()})</span>
                    </div>
                    </>
                    )}
                </div>

                <div className="preview-footer">
                    {/* كل ورقة هنا تطبع «منظم الموقف»؛ يُكتب في الشريط فيتغير على الورقة فوراً، ولا يُطبع الحقل */}
                    <label className="no-print me-auto flex items-center gap-2 text-xs font-bold text-[color:var(--ink)]">
                        <span className="whitespace-nowrap"><span aria-hidden="true">✍️</span> منظم الموقف</span>
                        <input type="text" value={dataEntryOperator} onChange={(e) => setDataEntryOperator(e.target.value)}
                            className="min-w-0 w-48 rounded-lg border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]" />
                    </label>
                    {names ? (
                        <div className="nm-edits" tabIndex={-1}>
                            <span aria-live="polite">{edited > 0 && <><b>عُدّل {editedWord(edited)}</b> في هذه الورقة وحدها</>}</span>
                            {edited > 0 && <button type="button" onClick={(e) => { e.currentTarget.parentElement.focus(); cancelNameEdits(); }}>إلغاء التعديل</button>}
                        </div>
                    ) : (
                        <Button variant="secondary" onClick={close}>
                            → رجوع
                        </Button>
                    )}
                    <Button variant="secondary" onClick={shareViaWhatsApp}>
                        <span aria-hidden="true">📲</span>
                        <span>إرسال عبر واتساب</span>
                    </Button>

                    <div className="flex items-stretch rounded-lg overflow-hidden border border-[color:var(--border-strong)] shadow-sm" role="group" aria-label="اتجاه الورقة عند الطباعة" title="اتجاه الورقة عند الطباعة">
                        {[['portrait', '📄', 'عمودي'], ['landscape', '📃', 'أفقي']].map(([val, icon, label]) => (
                            <button key={val} type="button" aria-pressed={printOrientation === val} onClick={() => setPrintOrientation(val)}
                                className={`px-3 py-2 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--action)] ${printOrientation === val ? 'bg-[var(--action-tint)] text-[color:var(--action-ink)]' : 'bg-[var(--surface)] text-[color:var(--ink-2)] hover:bg-[var(--surface-muted)]'}`}>
                                <span aria-hidden="true">{icon}</span> {label}
                            </button>
                        ))}
                    </div>

                    <Button variant="primary" onClick={printPreview}>
                        <span aria-hidden="true">🖨️</span> طباعة
                    </Button>

                    <Button variant="secondary" onClick={() => (view === 'units' && !previewTitle) ? exportUnits() : exportExcel()}>
                        <span aria-hidden="true">📥</span> تصدير Excel
                    </Button>
                </div>
            </div>
        </div>
    );
};
