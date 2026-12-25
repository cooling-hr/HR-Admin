import React from 'react';
import { DateStepper, dayLabelAr } from '../../ui/DateStepper';
import { PeriodAlerts } from '../periods/PeriodAlerts';
import { StickyBar } from '../../ui/StickyBar';
import { PickerPopover, usePickerShell } from '../../ui/pickerShell';
import { localDateStr } from '../../core/dates';
import { fixedHolidayName } from '../../domain/holidays';
import { computeDailyShifts } from './statuses';

const SQUADS = ['A', 'B', 'C', 'D'];

// زر الوجبات العاملة، ونافذته: الضغط على وجبة يفتح تأكيد التثبيت
const ShiftsButton = ({ ctx }) => {
    const { dailyReportDate, shifts, setPendingShiftConfirm } = ctx;
    const [open, setOpen] = React.useState(false);
    const buttonRef = React.useRef(null);
    const close = (refocus) => {
        setOpen(false);
        if (refocus) buttonRef.current?.focus();
    };
    const { popRef, pos } = usePickerShell({
        open, anchorRef: buttonRef, onClose: close, width: 308,
        initialFocus: (pop) => pop?.querySelector('[data-squad]'),
    });

    const squad = (type, sq, on, note) => (
        <button key={sq} type="button" data-squad="" aria-pressed={on}
            onClick={() => { close(true); setPendingShiftConfirm({ type, squad: sq, date: dailyReportDate }); }}>
            {sq}<small>{note}</small>
        </button>
    );

    return (
        <>
            <button ref={buttonRef} type="button" className="dy-duty" aria-haspopup="dialog" aria-expanded={open}
                title="الوجبات العاملة في هذا اليوم. اضغط لمطابقتها مع الواقع" onClick={() => (open ? close(true) : setOpen(true))}>
                <span className="dy-dw">وجبة 24 ساعة<b>{shifts.s24}</b>صباحي<b>{shifts.day12}</b>مسائي<b>{shifts.night12}</b></span>
                <span className="dy-ds">
                    <span className="sr-only">الوجبات العاملة: وجبة 24 ساعة {shifts.s24}، صباحي {shifts.day12}، مسائي {shifts.night12}</span>
                    <span aria-hidden="true">🔄</span> <b aria-hidden="true">{shifts.s24}</b><i aria-hidden="true" /><b aria-hidden="true">{shifts.day12}</b><b aria-hidden="true">{shifts.night12}</b>
                </span>
                <span aria-hidden="true">▾</span>
            </button>
            {open && (
                <PickerPopover popRef={popRef} pos={pos} label="الوجبات العاملة">
                    <div className="dy dy-sq">
                        <h2>الوجبات العاملة، {dayLabelAr(dailyReportDate)}</h2>
                        <h3>دوام 24 ساعة</h3>
                        <div className="dy-g4">
                            {SQUADS.map(sq => squad('24h', sq, sq === shifts.s24, sq === shifts.s24 ? 'مستلمة' : 'استراحة'))}
                        </div>
                        <h3>دوام 12 ساعة</h3>
                        <div className="dy-g4">
                            {SQUADS.map(sq => squad('12h', sq, sq === shifts.day12 || sq === shifts.night12,
                                sq === shifts.day12 ? 'صباحي' : sq === shifts.night12 ? 'مسائي' : 'استراحة'))}
                        </div>
                        <p>يحسبها النظام تلقائياً. اضغط وجبة فقط إن خالف الحساب الواقع.</p>
                        <button type="button" className="dy-close" onClick={() => close(true)}>إغلاق</button>
                    </div>
                </PickerPopover>
            )}
        </>
    );
};

// شريط الموقف اليومي: اليوم، ثم الوجبات، ثم العطل، ثم المخرجان في الطرف
export const DailyBar = ({ ctx }) => {
    const { periodAlerts, dailyReportDate, setDailyReportDate, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad, officialHolidays, setShowHolidaysModal, setPendingShiftConfirm, downloadDailyReport, openDailyReport } = ctx;
    const today = localDateStr();
    const shifts = computeDailyShifts(dailyReportDate, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad);
    const holiday = officialHolidays.includes(dailyReportDate) ? (fixedHolidayName(dailyReportDate) || 'عطلة رسمية') : '';
    return (
        <StickyBar className="tb-sticky">
            <div className="tb-bar">
                <DateStepper value={dailyReportDate} onChange={setDailyReportDate} />
                {dailyReportDate !== today && (
                    <button type="button" className="tb-btn" onClick={() => setDailyReportDate(localDateStr())}>العودة إلى اليوم</button>
                )}
                <ShiftsButton ctx={{ dailyReportDate, shifts, setPendingShiftConfirm }} />
                <button type="button" className={holiday ? 'tb-btn dy-hol' : 'tb-btn'} onClick={() => setShowHolidaysModal(true)}
                    title="إدارة وإعلان العطل الرسمية والأعياد المتعددة الأيام" aria-label={holiday ? `${holiday}، العطل` : 'العطل'}>
                    <span aria-hidden="true">🎉</span>
                    {holiday ? <span>{holiday}</span> : <span className="tb-l">العطل</span>}
                </button>
                {periodAlerts.endingSoon.length > 0 && <PeriodAlerts ctx={{ periodAlerts }} />}
                <span className="tb-sp" />
                <button type="button" className="tb-btn" onClick={downloadDailyReport} title="ملف Excel لكشف الموقف مباشرة" aria-label="تصدير Excel">
                    <span aria-hidden="true">📥</span><span className="tb-l">Excel</span>
                </button>
                <button type="button" className="tb-btn" onClick={openDailyReport} title="تظهر الورقة أولاً ويمكنك تعديلها، ثم تطبعها أو ترسلها بواتساب" aria-label="طباعة">
                    <span aria-hidden="true">🖨️</span><span className="tb-l">طباعة</span>
                </button>
            </div>
        </StickyBar>
    );
};
