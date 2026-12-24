import React from 'react';
import { Button } from '../../ui/Button';
import { MoreMenu } from '../../ui/MoreMenu';
import { MonthStepper } from '../../ui/MonthStepper';
import { OutputButtons } from '../../ui/OutputButtons';
import { FIELD, FIELD_ACTIVE, FIELD_IDLE, TOUCH } from '../../ui/toolbarStyles';

// شريط «ملاك الوحدات» و«العمل الإضافي» و«ترشيح المناوبين» الثابت: الوحدة وأدوات التبويب ثم المخرجان
export const UnitsToolbar = ({ ctx }) => {
    const { org, unitsSubView, selectedUnit, setSelectedUnit, searchActive, setPeriodSearchQuery, unitCount, openRosterPreview, downloadRoster, overtimeMonthKey, setOvertimeListMonth, overtimeMonthLabel, overtimeIds, setOvertimeIds, openOvertimePreview, downloadOvertime, prevOvertimeEligible, prevOvertimeLabel, copyPrevOvertime, nominatePeriod, setNominateModal, setShowSquadSchedule } = ctx;
    const overtimeTab = unitsSubView === 'overtime';
    const nominateTab = unitsSubView === 'nominate';

    const onUnit = (name) => {
        const u = org.units.find(x => x.name === name);
        setSelectedUnit(u ? { name: u.name, icon: u.cardIcon, accent: u.cardAccent } : null);
    };

    return (
        <div className="px-3 py-2">
            <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 overflow-x-auto p-0.5">
                    <div className="flex items-center gap-1.5">
                        {overtimeTab && (
                            <MonthStepper value={overtimeMonthKey} onChange={setOvertimeListMonth} ariaLabel="شهر كشف العمل الإضافي"
                                title="الشهر المختار هو كشف العمل الإضافي المعروض وعنوانه" />
                        )}
                        {searchActive ? (
                            <Button variant="secondary" size="sm" onClick={() => setPeriodSearchQuery('')} className={TOUCH}>
                                ✕ مسح البحث
                            </Button>
                        ) : (
                            <>
                                <select value={selectedUnit ? selectedUnit.name : 'all'} onChange={(e) => onUnit(e.target.value)} aria-label="الوحدة"
                                    className={`${FIELD} flex-shrink-0 ${selectedUnit ? FIELD_ACTIVE : FIELD_IDLE}`}>
                                    <option value="all">🏢 جميع الوحدات</option>
                                    {org.units.map(u => (
                                        <option key={u.name} value={u.name}>{u.cardIcon} {u.name}</option>
                                    ))}
                                </select>
                                {selectedUnit && (
                                    <Button variant="ghost" size="sm" onClick={() => setSelectedUnit(null)} className={TOUCH}>
                                        → عودة
                                    </Button>
                                )}
                            </>
                        )}
                        {nominateTab && (
                            <>
                                {nominatePeriod ? (
                                    <>
                                        <span className="flex-shrink-0 whitespace-nowrap bg-amber-50 border border-amber-300 text-amber-900 rounded px-2 py-1 text-xs font-black">
                                            الفترة المفتوحة: <span className="font-mono">{nominatePeriod.start} ← {nominatePeriod.until}</span>
                                        </span>
                                        <Button variant="secondary" size="sm" title="تغيير فترة ترشيح المناوبين" className={TOUCH}
                                            onClick={() => setNominateModal({ mode: 'period', start: nominatePeriod.start, until: nominatePeriod.until })}>✏️ تغيير الفترة</Button>
                                    </>
                                ) : (
                                    <Button variant="primary" size="sm" onClick={() => setNominateModal({ mode: 'period' })} className={TOUCH}>🎯 بدء ترشيح جديد</Button>
                                )}
                                <Button variant="secondary" size="sm" onClick={() => setShowSquadSchedule(true)} className={TOUCH}
                                    title="الوجبات المستلمة لكل يوم من الشهر وفق دورة المناوبة، وكشف بأسماء أفراد كل وجبة">🔄 جدول توزيع الوجبات</Button>
                            </>
                        )}
                    </div>
                </div>

                {/* القائمة ⋯ خارج صندوق التمرير كي لا يقصّها */}
                {unitsSubView === 'roster' && selectedUnit && !searchActive && (
                    <OutputButtons onExcel={downloadRoster} onPrint={openRosterPreview} disabled={unitCount === 0} />
                )}
                {overtimeTab && (overtimeIds.length > 0 ? (
                    <OutputButtons onExcel={downloadOvertime} onPrint={openOvertimePreview}
                        excelLabel="Excel الكشف" printLabel={`طباعة الكشف (${overtimeIds.length})`}
                        excelTitle={`ملف Excel لكشف ${overtimeMonthLabel} كله`} printTitle={`تظهر ورقة كشف ${overtimeMonthLabel} كله أولاً ثم تطبعها`}>
                        <MoreMenu ariaLabel="إجراءات كشف العمل الإضافي" items={[{
                            key: 'clear',
                            label: `🗑️ إفراغ كشف ${overtimeMonthLabel}`,
                            danger: true,
                            onClick: () => {
                                if (confirm(`❓ هل أنت متأكد من إفراغ كشف العمل الإضافي لشهر ${overtimeMonthLabel} وتصفير قائمته؟ (كشوف الأشهر الأخرى لا تتأثر)`)) {
                                    setOvertimeIds([]);
                                }
                            }
                        }]} />
                    </OutputButtons>
                ) : prevOvertimeEligible.length > 0 && (
                    <Button variant="primary" size="sm" onClick={copyPrevOvertime} className={`${TOUCH} ms-auto`} title={`نسخ كشف ${prevOvertimeLabel} إلى كشف ${overtimeMonthLabel} (من هو مناوب لا يُنسخ)`}>
                        {/* النص القصير على الهاتف كي يبقى متسع للشهر والوحدة */}
                        <span className="sm:hidden">📋 نسخ السابق ({prevOvertimeEligible.length})</span>
                        <span className="hidden sm:inline">📋 نسخ كشف {prevOvertimeLabel} ({prevOvertimeEligible.length})</span>
                    </Button>
                ))}
            </div>
        </div>
    );
};
