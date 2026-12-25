import React from 'react';
import { MoreMenu } from '../../ui/MoreMenu';

// شريط الملاك: العنوان والعرض ونوع الدوام، ثم الإضافة ومخرجا المعروض
export const RosterBar = ({ ctx }) => {
    const { title, missingOnly, setMissingOnly, missingCount, staffFilter, setStaffFilter, workCounts, canAdd, openNewEmployee, setShowPrintForm, printCount, printScope, onExcel, onPrint } = ctx;
    const scope = printCount ? printScope : 'لا أحد في هذا العرض';
    return (
        <div className="tb-bar">
            <b className="pf-cap">{title}</b>
            <div className="dy-sw" role="group" aria-label="العرض">
                <button type="button" aria-pressed={!missingOnly} onClick={() => setMissingOnly(false)}>الجميع</button>
                <button type="button" aria-pressed={missingOnly} onClick={() => setMissingOnly(true)}>بيانات ناقصة <bdi>({missingCount})</bdi></button>
            </div>
            <select className={`tb-pick${staffFilter === 'all' ? '' : ' on'}`} value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} aria-label="نوع الدوام">
                <option value="all">كل الدوام ({workCounts.all})</option>
                <option value="morning">صباحي ({workCounts.morning})</option>
                <option value="shift">مناوب ({workCounts.shift})</option>
                <option value="contract">عقود ({workCounts.contract})</option>
            </select>
            <span className="tb-sp" />
            {canAdd && (
                <button type="button" className="tb-btn" onClick={openNewEmployee} aria-label="إضافة منتسب" title="إضافة منتسب">
                    <span aria-hidden="true">➕</span><span className="tb-l">إضافة منتسب</span>
                </button>
            )}
            <button type="button" className="tb-btn" onClick={onExcel} disabled={!printCount} title={`ملف Excel ${scope}`} aria-label="تصدير Excel">
                <span aria-hidden="true">📥</span><span className="tb-l">Excel</span>
            </button>
            <button type="button" className="tb-btn" onClick={onPrint} disabled={!printCount} title={`الورقة ${scope}، تظهر أولاً ثم تطبعها`} aria-label="طباعة">
                <span aria-hidden="true">🖨️</span><span className="tb-l">طباعة</span>
            </button>
            <div className="tb-more">
                <MoreMenu items={[{ key: 'form', label: '📄 استمارة موظف فارغة', onClick: () => setShowPrintForm(true) }]} />
            </div>
        </div>
    );
};
