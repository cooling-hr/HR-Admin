import React from 'react';
import { PageHeader } from '../../ui/PageHeader';
import { EmptySearch } from '../../ui/EmptySearch';
import { Button } from '../../ui/Button';
import { MoreMenu } from '../../ui/MoreMenu';
import { Segmented } from '../../ui/Segmented';
import { TimeFormView } from './TimeFormView';
import { DailyScreen } from '../daily/DailyScreen';
import { PeriodToolbar } from './PeriodToolbar';
import { UnitsToolbar } from './UnitsToolbar';
import { FreezePane } from '../../ui/FreezePane';
import { StickyBar } from '../../ui/StickyBar';
import { HEAD_CELL } from '../../ui/toolbarStyles';
import { ARABIC_MONTH_NAMES, localDateStr } from '../../core/dates';
import { getThreeName, getTripleName, matchesStaffSearch } from '../../core/arabic';
import { getMissingFields } from '../../domain/employees';
import { timeFormTitle } from '../../domain/timeForm';
import { sortByJobTitleHierarchy } from '../../domain/sorting';
import { withOvertimeMonth } from '../../domain/overtimeMonths';
import { previousMonthStr } from '../../domain/water';
import { hasOpenEndedShift, workOn } from '../../domain/workHistory';
import { unitJustification, unitNames } from '../../domain/org';
import { PendingNominationAlert } from '../shifts/ShiftAssignmentModal';

// شاشة الوحدات بتبويباتها (الموقف اليومي، ضبط الوقت، ملاك الوحدات، العمل الإضافي، ترشيح المناوبين). الحالة والمنطق
// كلها في StaffSystem؛ هذه الشاشة ترسم فقط وتستلم ما تحتاجه عبر ctx صريح.
export const UnitsScreen = ({ ctx }) => {
    const { periodAlerts, setShiftEndOpen, pendingNomCycles, setShiftAssignmentKey, printTimeForm, exportTimeFormExcel, anchorDate, dailyReportDate, dailyStatusOverrides, expandedEmpPeriod, openDailyReport, downloadDailyReport, openPeriodReport, downloadPeriodReport, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, lockedSections, officialHolidays, openEditModal, overtimeByMonth, setOvertimeByMonth, overtimeListMonth, periodEndDate, periodReportData, periodReportRows, periodSearchQuery, periodView, setPeriodView, showTimeForm, timeFormData, timeFormKind, setTimeFormKind, selectTimeFormMonth, periodStartDate, periodUnitFilter, periodWorkTypeFilter, selectedUnit,setDailyReportDate, setEmployeeDailyStatusOverride, setExpandedEmpPeriod, setOvertimeListMonth, setPendingShiftConfirm, setPeriodEndDate, setPeriodPreset, setPeriodSearchQuery, setPeriodStartDate, setPeriodUnitFilter, setPeriodWorkTypeFilter, openReport, downloadReport, exportUnits, setSelectedUnit,setShowHolidaysModal, setShowSquadSchedule, setUnitBulkStatus, canEdit, openDailyFor, openMultiDayPeriod, staff, threeShiftAnchorSquad, twoShiftAnchorSquad, unitsSubView, timeFormCodeEdits, setShowCodesGuide, org, nominateBasket, setNominateBasket, nominatePeriod, setNominatePeriod, setNominateModal, nominationCycles, cancelNominationFor, cancelNominationCycle, groupShiftByUnit, setManyDailyStatus, timeCellOf, openEmployeeIn, openPeriodEdit, deletePeriodFromHistory, setPeriodHistoryEmpId, setAskReturnId, dailyView, dailyBoard, staffRaw } = ctx;
    const searchActive = !!periodSearchQuery.trim();
    // تبويبا العمل الإضافي والترشيح يشتركان مع «ملاك الوحدات» في الوحدات نفسها، ولكل منهما بطاقته وعموده
    const overtimeTab = unitsSubView === 'overtime';
    const nominateTab = unitsSubView === 'nominate';
    // اليوم بالتوقيت المحلي (لا toISOString)
    const todayStr = localDateStr();
    // إضافة موظف إلى سلة الإضافي أو إخراجه منها (زر «إضافة / مشمول» في الملاك ونتائج البحث)
    // الكشف مستقل لكل شهر: الشهر المختار في المنتقي (والفارغ = الشهر الحالي)، والحفظ المحلي في StaffSystem
    const overtimeMonthKey = overtimeListMonth || todayStr.slice(0, 7);
    const overtimeIds = overtimeByMonth[overtimeMonthKey] || [];
    const setOvertimeIds = (ids) => setOvertimeByMonth(prev => withOvertimeMonth(prev, overtimeMonthKey, ids));
    const [overtimeMonthYear, overtimeMonthNum] = overtimeMonthKey.split('-').map(Number);
    const overtimeMonthLabel = `${ARABIC_MONTH_NAMES[overtimeMonthNum - 1]} ${overtimeMonthYear}`;
    const toggleOvertime = (id) => {
        setOvertimeIds(overtimeIds.includes(id) ? overtimeIds.filter(x => x !== id) : [...overtimeIds, id]);
    };
    // ألوان العمودين لا تتداخل (طلب أسامة 2026-12-06): الإضافي أخضر («✓ مشمول» وخلفية الصف)، والترشيح للمناوبة كهرماني كله («✓ مختار» وشارة «مرشح من» وشريط الوضع).
    // المناوب حالياً لا يُشمل بالإضافي (قرار أسامة 2026-11-17)؛ المرشح للمناوبة يُشمل لأنه صباحي اليوم.
    // من صار مناوباً وهو في السلة (أُدرج قبل القرار، أو بدأت فترته) يُخرج منها تلقائياً.
    // والمناوب اليوم الذي تنتهي فترته قبل شهر الإضافي ولم يُجدَّد له يُشمل (طلب أسامة 2026-12-17):
    // لا يُستبعد إلا من هو مناوب اليوم وفي أول يوم من شهر الإضافي معاً، فقاعدة المرشح (صباحي اليوم) باقية.
    // المرجع أول يوم من شهر الإضافي إن كان بعد اليوم، وإلا اليوم: فمن بدأت مناوبته منتصف الشهر الحالي لا يُشمل (مراجعة Codex)
    const overtimeMonthFirst = overtimeMonthKey + '-01';
    // كشف شهر مضى سجلّ: يُحكم فيه بحال الموظف أول ذلك الشهر، ولا يُخرج منه أحد تلقائياً،
    // وإلا حذف فتحُه بصمت من صار مناوباً بعده (Antigravity على 4d8a9bf)
    const overtimePastMonth = overtimeMonthKey < todayStr.slice(0, 7);
    const overtimeRefDate = overtimePastMonth || overtimeMonthFirst > todayStr ? overtimeMonthFirst : todayStr;
    const isShiftForOvertime = (s) => (overtimePastMonth || s.workType === 'مناوب') && workOn(s, overtimeRefDate).workType === 'مناوب';
    const shiftInOvertime = overtimePastMonth ? [] : staff.filter(s => isShiftForOvertime(s) && overtimeIds.includes(s.id)).map(s => s.id);
    React.useEffect(() => {
        if (!shiftInOvertime.length) return;
        const key = overtimeMonthKey;
        setOvertimeByMonth(prev => withOvertimeMonth(prev, key, (prev[key] || []).filter(id => !shiftInOvertime.includes(id))));
    }, [shiftInOvertime.join(','), overtimeMonthKey]);
    // نسخ كشف الشهر السابق: يظهر الزر حين يكون كشف الشهر المختار فارغاً وللسابق كشف
    const prevOvertimeMonthKey = previousMonthStr(overtimeMonthKey);
    const prevOvertimeIds = overtimeByMonth[prevOvertimeMonthKey] || [];
    const [prevOtY, prevOtM] = prevOvertimeMonthKey.split('-').map(Number);
    const prevOvertimeLabel = `${ARABIC_MONTH_NAMES[prevOtM - 1]} ${prevOtY}`;
    // من يُنسخ فعلاً (موجود وغير مناوب في الشهر المختار): الزر يظهر به ويعدّه، فلا زر لا ينسخ شيئاً (Antigravity)
    const prevOvertimeEligible = prevOvertimeIds.filter(id => { const s = staff.find(x => x.id === id); return !!s && !isShiftForOvertime(s); });
    const copyPrevOvertime = () => setOvertimeIds(prevOvertimeEligible);
    const renderOvertimeControl = (s) => {
        const inOvertime = overtimeIds.includes(s.id);
        // المناوب لا يُضاف؛ ومن هو في الكشف يبقى له زر الإخراج (كشف شهر مضى لا يُصفّى تلقائياً — مراجعة Codex)
        if (isShiftForOvertime(s) && !inOvertime) return <span className="text-[11px] font-bold text-slate-400">لا يُشمل (مناوب)</span>;
        return (
            <button onClick={() => toggleOvertime(s.id)}
                className={inOvertime
                    ? 'px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'
                    : 'px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'}>
                <span>{inOvertime ? '✓ مشمول' : '➕ إضافة'}</span>
            </button>
        );
    };
    // ترشيح مسبق قائم قبل بدايته (من السجل المحفوظ في الموظف المشتق)
    const pendingNomPoint = (s) => (s.workHistory || []).find(p => p.from && p.from > todayStr && p.workType === 'مناوب' && p.squad === '');
    // زر الترشيح للصباحي: يبدّل وجوده في السلة؛ والمرشح شارة تلغي ترشيحه قبل البداية؛ المناوب لا زر له
    const renderNominateControl = (s) => {
        const np = pendingNomPoint(s);
        if (np) {
            return (
                <button onClick={() => cancelNominationFor(s.id, np.from)} title="اضغط لإلغاء الترشيح"
                    className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer">
                    <span>🎯 مرشح من {np.from}</span>
                </button>
            );
        }
        // خارج وضع الترشيح لا زر اختيار
        if (!nominatePeriod) {
            return s.workType === 'مناوب' ? <span className="text-[10px] font-black text-brand-700">مناوب حالياً{s.squad ? ' · ' + s.squad : ''}</span> : null;
        }
        const inBasket = nominateBasket.includes(s.id);
        const toggleBasket = () => setNominateBasket(inBasket ? nominateBasket.filter(x => x !== s.id) : [...nominateBasket, s.id]);
        if (s.workType === 'مناوب') {
            // تجديد مسبق: نقطة مستقبلية بوجبة تلي فترة سابقة انتهت قبلها؛ تغيير وجبة داخل الفترة نفسها ليس تجديداً
            const hist = s.workHistory || [];
            const renewal = hist.find(p => {
                if (!(p.from && p.from > todayStr && p.workType === 'مناوب' && p.squad)) return false;
                // النقطة الأولى قد تكون {from:''} (سجل أُنشئ من حقلي الموظف): '' أقدم من كل تاريخ فتُحسب، لا تُسقط (Antigravity)
                const before = hist.filter(x => typeof x.from === 'string' && x.from < p.from).sort((a, b) => (a.from < b.from ? -1 : 1)).pop();
                return !!(before && before.workType === 'مناوب' && before.until && before.until < p.from);
            });
            return (
                <div className="flex flex-col items-start gap-1">
                    <span className="text-[10px] font-black text-brand-700">مناوب حالياً{s.squad ? ' · ' + s.squad : ''}</span>
                    {renewal ? (
                        <span className="text-xs font-bold text-slate-400">🔄 مُجدَّد من {renewal.from}</span>
                    ) : (
                        <button onClick={toggleBasket} aria-pressed={inBasket} title={inBasket ? 'مختار ولم يُحفظ بعد: احفظ من «✓ مراجعة وحفظ» في الشريط أسفل الشاشة' : undefined}
                            className={inBasket
                                ? 'px-2.5 py-1 bg-amber-200 hover:bg-amber-100 text-amber-900 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'
                                : 'px-2.5 py-1 bg-brand-100 hover:bg-brand-200 text-brand-800 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'}>
                            <span>{inBasket ? '✓ مختار' : '🔄 إعادة ترشيح'}</span>
                        </button>
                    )}
                </div>
            );
        }
        return (
            <button onClick={toggleBasket} aria-pressed={inBasket} title={inBasket ? 'مختار ولم يُحفظ بعد: احفظ من «✓ مراجعة وحفظ» في الشريط أسفل الشاشة' : undefined}
                className={inBasket
                    ? 'px-2.5 py-1 bg-amber-200 hover:bg-amber-100 text-amber-900 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'
                    : 'px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'}>
                <span>{inBasket ? '✓ مختار' : '🎯 اختيار'}</span>
            </button>
        );
    };
    // معاينة وطباعة كشف المرشحين للمناوبة (من السلة أو من دورة محفوظة): مجمَّعون حسب الوحدة كقائمة المناوبين،
    // بفاصل لكل وحدة ومبررات تشغيلها في خلية مدموجة على صفوفها
    const buildNomineesDoc = (ids, title) => {
        const rows = [];
        let counter = 1;
        groupShiftByUnit(staff.filter(s => ids.includes(s.id))).forEach(([unit, group]) => {
            rows.push({ type: 'separator', content: `━━━ ${unit} ━━━` });
            group.forEach((s, idx) => rows.push({
                type: 'data',
                isFirst: idx === 0,
                location: unit,
                locationSize: group.length,
                'ت': counter++,
                'الرقم الوظيفي': s.jobNumber || '',
                'الاسم': getThreeName(s.name),
                'العنوان الوظيفي': s.jobTitle || '',
                'الوحدة': s.unit || '',
                'مبررات التشغيل': idx === 0 ? (unitJustification(org, unit) || '') : ''
            }));
        });
        return { rows, columns: ['الرقم الوظيفي', 'الاسم', 'العنوان الوظيفي', 'الوحدة', 'مبررات التشغيل'], title };
    };
    const openNomineesPreview = (ids, title) => openReport(() => buildNomineesDoc(ids, title), '❌ خطأ في تحضير كشف المرشحين: ');
    const downloadNominees = (ids, title) => downloadReport(() => buildNomineesDoc(ids, title), '❌ خطأ في تصدير كشف المرشحين: ');
    // مناوبون حاليون بلا تاريخ نهاية: يُوضع لهم تاريخ موحّد دفعة واحدة، ومن لم يُجدَّد له يعود صباحياً
    const openEndedShiftStaff = staff.filter(s => hasOpenEndedShift(s, todayStr));
    const openEndedShiftCount = openEndedShiftStaff.length;
    // عدد المحفوظين في دورة فترة الترشيح المفتوحة: يطمئن المستخدم بعد كل حفظ أن الفترة باقية للوحدات الأخرى
    const periodCycle = nominatePeriod ? nominationCycles.find(c => c.start === nominatePeriod.start && c.until === nominatePeriod.until) : null;
    const periodSavedCount = periodCycle ? periodCycle.ids.length : 0;
    // كشف الساعات الإضافية الموحد
    const buildOvertimeDoc = () => {
        const selectedEmployees = staff.filter(s => overtimeIds.includes(s.id));
        const sortedSelected = sortByJobTitleHierarchy(selectedEmployees, 'كشف الإضافي');
        return {
            rows: sortedSelected.map((s, i) => ({
                type: 'data',
                'ت': i + 1,
                'الرقم الوظيفي': s.jobNumber || '',
                'الاسم': getThreeName(s.name),
                'العنوان الوظيفي': s.jobTitle || ''
            })),
            columns: ['الرقم الوظيفي', 'الاسم', 'العنوان الوظيفي'],
            title: `كشف الساعات الإضافية لشهر ${overtimeMonthLabel} ل${org.section}`
        };
    };
    const openOvertimePreview = () => openReport(buildOvertimeDoc, '❌ خطأ في تحضير كشف الإضافي: ');
    const downloadOvertime = () => downloadReport(buildOvertimeDoc, '❌ خطأ في تصدير كشف الإضافي: ');
    // ملاك الوحدة المختارة: عنوانه فارغ عمداً، به تُعرف أعمدة التخصيص
    const unitStaff = selectedUnit ? staff.filter(s => s.unit === selectedUnit.name) : [];
    const sortedStaff = selectedUnit ? sortByJobTitleHierarchy(unitStaff, selectedUnit.name) : [];
    const buildRosterDoc = () => ({
        rows: sortedStaff.map((s, i) => ({
            type: 'data',
            'ت': i + 1,
            'الاسم الكامل': s.name,
            'الرقم الوظيفي': s.jobNumber || '',
            'العنوان الوظيفي': s.jobTitle || '',
            'القسم': s.department || '',
            'الشعبة': s.section || '',
            'الموقع': s.location || '',
            'الوحدة': s.unit || '',
            'طبيعة العمل': s.workType || '',
            'هاتف العمل': s.workPhone || '',
            'التولد': s.birthDate || '',
            'رقم العمل': s.workNumber || '',
            'تاريخ التعيين': s.hireDate || '',
            'التحصيل الدراسي': s.education || '',
            'سنة التخرج': s.graduationYear || '',
            'الاختصاص': s.specialization || '',
            'الجنس': s.gender || '',
            'التوطين': s.bank || '',
            'النقال': s.mobile || '',
            'الحالة': s.status || '',
            'أيام الإجازة': s.vacationDays || '',
            'قياس البدلة': s.uniformSize || '',
            'قياس حذاء السلامة': s.shoeSafetySize || '',
            'تاريخ آخر تجهيز': s.lastSafetyDelivery || '',
            'البريد الإلكتروني': s.email || ''
        })),
        columns: ['الرقم الوظيفي', 'العنوان الوظيفي', 'النقال'],
        title: ''
    });
    const openRosterPreview = () => openReport(buildRosterDoc, '❌ خطأ في تحضير المعاينة: ');
    const downloadRoster = () => exportUnits(buildRosterDoc());
    // عند تغيير الوحدة والصفحة ممرَّرة يعود رأس البطاقة إلى أعلى الشاشة، لا وسط قائمة الوحدة السابقة
    const unitCardRef = React.useRef(null);
    const shownUnitName = selectedUnit ? selectedUnit.name : '';
    const prevUnitName = React.useRef(shownUnitName);
    React.useLayoutEffect(() => {
        if (prevUnitName.current === shownUnitName) return;
        prevUnitName.current = shownUnitName;
        const card = unitCardRef.current;
        const navHeight = parseFloat(document.documentElement.style.getPropertyValue('--nav-h')) || 62;
        if (card && card.getBoundingClientRect().top < navHeight) card.scrollIntoView({ block: 'start' });
    }, [shownUnitName]);
    return (
        <div className="space-y-5">
            <PendingNominationAlert ctx={{ pendingNomCycles, setShiftAssignmentKey }} />
            {unitsSubView === 'nominate' && openEndedShiftCount > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs font-black text-amber-900 flex flex-wrap items-center gap-3 no-print">
                    <span>⏱️ {openEndedShiftCount} مناوباً حالياً بلا تاريخ نهاية لفترتهم ولا قرار (تجديد أو عودة صباحية) بعدها، فيبقون مناوبين{openEndedShiftCount <= 5 ? ': ' + openEndedShiftStaff.map(s => s.name).join('، ') : ''}</span>
                    <Button variant="secondary" size="sm" onClick={() => setShiftEndOpen(true)}>📅 تحديد نهاية لهم</Button>
                </div>
            )}
            {/* شاشات القسم الثلاث انتقلت إلى الشريط الملتصق أعلى الصفحة، في صفّ تحت
                الأقسام، فتبقى ظاهرة مع التمرير — انظر تبويبات القسم داخل <nav>. */}

            {unitsSubView === 'dailyStatus' ? (
                <DailyScreen ctx={{ org, staffRaw, setManyDailyStatus, timeCellOf, openEmployeeIn, openPeriodEdit, deletePeriodFromHistory, setPeriodHistoryEmpId, setAskReturnId, staff, selectedUnit, setSelectedUnit, dailyView, dailyBoard, dailyReportDate, setDailyReportDate, lockedSections, periodAlerts, periodSearchQuery, setPeriodSearchQuery, timeFormCodeEdits, dailyStatusOverrides, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, setEmployeeDailyStatusOverride, setUnitBulkStatus, openMultiDayPeriod, canEdit, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad, officialHolidays, setShowHolidaysModal, setPendingShiftConfirm, downloadDailyReport, openDailyReport }} />
            ) : unitsSubView === 'periodReport' ? (
                // بلا overflow-hidden: وإلا تعطّل ثبات شريط الأدوات ورأس الجدول
                <div className="tb-page pb-4">
                    <StickyBar className="tb-sticky">
                        <PeriodToolbar ctx={{ org, periodView, setPeriodView, timeFormKind, setTimeFormKind, showTimeForm, timeFormData, setShowCodesGuide, printTimeForm, exportTimeFormExcel, openPeriodReport, downloadPeriodReport, periodReportData, periodStartDate, periodEndDate, setPeriodStartDate, setPeriodEndDate, setPeriodPreset, selectTimeFormMonth, periodUnitFilter, setPeriodUnitFilter, periodWorkTypeFilter, setPeriodWorkTypeFilter }} />
                    </StickyBar>

                    {periodView === 'timeForm' ? (
                        <TimeFormView ctx={{ org, timeFormData, timeFormKind, timeFormCodeEdits, searchActive, periodSearchQuery, setPeriodSearchQuery, openDailyFor }} />
                    ) : (
                        <div className="tb-frame">
                        <FreezePane label="موقف الحضور والدوام للفترة">
                            <table aria-label={`موقف الحضور والدوام للفترة من ${periodStartDate} إلى ${periodEndDate}، ${periodReportData.summary.totalDaysCount} يوماً. أيام الحضور تُحسب للأيام المنقضية حتى اليوم`} className="w-full text-right border-collapse text-xs md:text-sm">
                                <thead data-freeze-head="">
                                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-200 font-black text-[12px]">
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center w-10">ت</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-4 py-3.5 text-right">الاسم الكامل</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center">الرقم الوظيفي</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center">طبيعة الدوام</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-emerald-700">أيام الحضور</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-emerald-800">دوام إضافي</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-amber-900 font-black">ساعات الإضافي ⚡</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-rose-700">إجازات</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-purple-700">دورات</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-brand-700">إيفادات</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-teal-700">خارج {org.terms.the}</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center text-red-700">غياب</th>
                                        <th className="sticky top-[var(--freeze-top)] z-[12] bg-slate-100 shadow-[inset_0_-1px_0_0_var(--border-strong)] px-3 py-3.5 text-center">سجل الأيام</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {periodReportData.employees.length === 0 ? (
                                        <tr>
                                            <td colSpan="13" className="px-4 py-8 text-center text-slate-500 font-bold">
                                                {searchActive
                                                    ? <EmptySearch query={periodSearchQuery} screen="موقف الحضور للفترة" onClear={() => setPeriodSearchQuery('')} />
                                                    : '🚫 لا توجد نتائج مطابقة لخيارات الفلترة المحددة.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        periodReportRows.map((item, idx) => {
                                            const emp = item.employee;
                                            const isExpanded = expandedEmpPeriod === emp.id;
                                            return (
                                                <React.Fragment key={emp.id}>
                                                    <tr data-search-hit={periodSearchQuery.trim() ? '' : undefined} className={`border-b border-slate-100 hover:bg-brand-50/40 transition ${isExpanded ? 'bg-brand-50/60' : ''}`}>
                                                        <td className="px-3 py-3 text-center text-slate-500 font-extrabold">{idx + 1}</td>
                                                        <td className="px-4 py-3 font-black text-slate-900">
                                                            <button type="button" onClick={() => openEditModal(emp)} className="text-[color:var(--action-ink)] hover:underline text-right cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]">
                                                                {getTripleName(emp.name)}
                                                            </button>
                                                        </td>
                                                        <td className="px-3 py-3 text-center font-mono font-bold text-slate-600">{emp.jobNumber || '-'}</td>
                                                        <td className="px-3 py-3 text-center">
                                                            <span className={`px-2 py-0.5 rounded text-[11px] font-black ${emp.workType === 'مناوب' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                                                                {emp.workType}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-3 text-center font-black text-emerald-700 bg-emerald-50/30">{item.regularDuty} يوم</td>
                                                        <td className="px-3 py-3 text-center font-black bg-emerald-50/40 text-emerald-800">
                                                            {item.overtimeDuty > 0 ? `${item.overtimeDuty} يوم` : '0'}
                                                        </td>
                                                        <td className="px-3 py-3 text-center font-black bg-amber-50/60">
                                                            {item.monthlyOvertimeHoursSum > 0 ? (
                                                                <span className="px-2.5 py-1 bg-amber-200 text-amber-950 rounded-lg font-black text-xs ring-1 ring-amber-300">
                                                                    ⚡ {item.monthlyOvertimeHoursSum}س
                                                                </span>
                                                            ) : (
                                                                <span className="text-[color:var(--ink-2)] font-bold">0</span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3 text-center font-black text-rose-700">{item.leaves > 0 ? `${item.leaves} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-purple-700">{item.courses > 0 ? `${item.courses} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-brand-700">{item.deputations > 0 ? `${item.deputations} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-teal-700">{item.detached > 0 ? `${item.detached} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-red-700">{item.absence > 0 ? `${item.absence} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => setExpandedEmpPeriod(isExpanded ? null : emp.id)}
                                                            >
                                                                {isExpanded ? 'إخفاء 🔼' : 'عرض السجل 🔽'}
                                                            </Button>
                                                        </td>
                                                    </tr>

                                                    {/* السجل اليومي التفصيلي عند الضغط */}
                                                    {isExpanded && (
                                                        <tr className="bg-[var(--surface-muted)] text-[color:var(--ink)] border-b-2 border-[color:var(--border)]">
                                                            <td colSpan="13" className="p-4 space-y-3">
                                                                <div className="flex justify-between items-center">
                                                                    <h4 className="font-black text-[color:var(--ink)] text-xs md:text-sm flex items-center gap-1.5">
                                                                        <span>🗓️</span>
                                                                        <span>السجل اليومي التفصيلي للمنتسب: ({emp.name}) للفترة من {periodStartDate} إلى {periodEndDate}</span>
                                                                    </h4>
                                                                    <span className="text-[color:var(--ink-2)] text-xs">إجمالي الأيام: {item.dailyLog.length} يوم</span>
                                                                </div>

                                                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-60 overflow-y-auto p-1 scrollbar-thin">
                                                                    {item.dailyLog.map(dayItem => {
                                                                        let bgClass = 'bg-[var(--surface)] border-[color:var(--border)] text-[color:var(--ink)]';
                                                                        if (dayItem.status === 'دوام صباحي' || dayItem.status.includes('12 ساعة') || dayItem.status.includes('24 ساعة')) bgClass = 'bg-[var(--ok-tint)] border-[color:var(--ok)] text-[color:var(--ok)]';
                                                                        else if (dayItem.status === 'دوام إضافي' || dayItem.status.includes('إضافي')) bgClass = 'bg-[var(--action-tint)] border-[color:var(--action)] text-[color:var(--action-ink)] font-black';
                                                                        else if (dayItem.status.includes('إجازة') || dayItem.status.includes('مرضية') || dayItem.countedLeaveNote) bgClass = 'bg-[var(--warn-tint)] border-[color:var(--warn)] text-[color:var(--warn)]';
                                                                        else if (dayItem.status === 'غياب') bgClass = 'bg-[var(--danger-tint)] border-[color:var(--danger)] text-[color:var(--danger)] font-black';
                                                                        else if (dayItem.status === 'سحب يد') bgClass = 'bg-[var(--danger-tint)] border-2 border-[color:var(--danger)] text-[color:var(--danger)] font-black';

                                                                        return (
                                                                            <div key={dayItem.dateStr} className={`p-2 rounded-lg border text-xs space-y-1 ${bgClass}`}>
                                                                                <div className="flex justify-between items-center text-[10px] opacity-80">
                                                                                    <span>{dayItem.dayName}</span>
                                                                                    <span className="font-mono">{dayItem.dateStr}</span>
                                                                                </div>
                                                                                <div className="font-bold text-[11px] truncate" title={dayItem.status}>
                                                                                    {dayItem.isOverride ? '📌 ' : ''}{dayItem.status}
                                                                                </div>
                                                                                {dayItem.countedLeaveNote && (
                                                                                    <div className="text-[10px] font-bold leading-snug">🏖️ {dayItem.countedLeaveNote}</div>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </FreezePane>
                        </div>
                    )}
                </div>
            ) : (
                <div className={`space-y-4 ${nominateTab && nominatePeriod ? 'pb-56 sm:pb-44' : ''}`}>
            {nominateTab && nominatePeriod && (
                // شريط ثابت أسفل الشاشة طوال وضع الترشيح: الفترة معتمدة مسبقاً والصفوف تختار الأشخاص فقط
                <div className="fixed bottom-[calc(1rem+var(--tabbar-h))] [.net-bar-on_&]:bottom-[calc(11rem+var(--tabbar-h))] sm:[.net-bar-on_&]:bottom-[calc(8rem+var(--tabbar-h))] start-[calc(var(--rail-w)+0.75rem)] end-3 z-40 flex justify-center pointer-events-none no-print">
                    <div className="pointer-events-auto w-full max-w-xl p-3 bg-amber-50 border border-amber-300 rounded-xl shadow-lg text-xs font-black text-amber-900 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex flex-col gap-0.5">
                            <span>🎯 ترشيح {org.terms.the} {org.terms.whole} للفترة {nominatePeriod.start} ← {nominatePeriod.until}: {nominateBasket.length} مختار</span>
                            <span className="text-[11px] font-bold text-amber-800">تنقّل بين الوحدات واختر منها، ثم احفظ مرة واحدة أو بعد كل وحدة</span>
                            {/* «✓ مختار» اختيار في السلة فقط؛ لم يُعرف أن الحفظ من هنا فبقي مرشح بلا ترشيح (أسامة 2026-12-16) */}
                            {/* منطقة حية مركّبة طوال وضع الترشيح فيُنطق التحذير عند أول اختيار (Antigravity على 8e86086) */}
                            <span role="status" className="text-[11px] font-black text-[color:var(--danger)] empty:hidden">{nominateBasket.length > 0 ? `⚠️ المختارون (${nominateBasket.length}) لم يُحفظوا بعد: اضغط «✓ مراجعة وحفظ» ثم «🎯 ترشيح»` : ''}</span>
                            {periodSavedCount > 0 && (
                                <span className="text-[11px] font-bold text-emerald-700">✓ محفوظ في هذه الفترة: {periodSavedCount}{nominateBasket.length === 0 ? ' — الفترة باقية لبقية الوحدات' : ''}</span>
                            )}
                        </span>
                        <span className="flex flex-wrap gap-2">
                            <Button variant="primary" size="sm" onClick={() => setNominateModal({ mode: 'new' })} disabled={nominateBasket.length === 0}
                                className={nominateBasket.length > 0 ? 'whitespace-nowrap ring-2 ring-[color:var(--danger)]' : 'whitespace-nowrap'}>✓ مراجعة وحفظ</Button>
                            {nominateBasket.length > 0 && (
                                <Button variant="secondary" size="sm" className="whitespace-nowrap"
                                    onClick={() => openNomineesPreview(nominateBasket, `كشف المرشحين للمناوبة من ${nominatePeriod ? nominatePeriod.start : '—'} إلى ${nominatePeriod ? nominatePeriod.until : '—'} ل${org.section}`)}>🖨️ طباعة المختارين</Button>
                            )}
                            <Button variant="secondary" size="sm" className="whitespace-nowrap" onClick={() => {
                                if (nominateBasket.length > 0 && !confirm('إلغاء الترشيح؟ ستُمسح اختياراتك غير المحفوظة (' + nominateBasket.length + ')، وما حُفظ سابقاً يبقى.')) return;
                                setNominateBasket([]); setNominatePeriod(null);
                            }}>{nominateBasket.length === 0 ? 'خروج من وضع الترشيح' : '✕ إلغاء الترشيح'}</Button>
                        </span>
                    </div>
                </div>
            )}
            {(() => {
                // بطاقة واحدة بلا overflow-hidden: وإلا تعطّل ثبات شريط الأدوات ورأس الجدول
                const UNIT_ORDER = unitNames(org);
                const allUnits = [...UNIT_ORDER, ...[...new Set(staff.map(s => s.unit).filter(u => u && !UNIT_ORDER.includes(u)))]];
                // نتائج البحث من كل الوحدات، بترتيب الوحدات ثم الهرمية كما في ملاك كل وحدة
                const results = searchActive ? allUnits.flatMap(u => sortByJobTitleHierarchy(staff.filter(s => s.unit === u && matchesStaffSearch(s, periodSearchQuery)), u)) : [];
                const overtimeInUnit = sortedStaff.filter(s => overtimeIds.includes(s.id)).length;
                const basketInUnit = sortedStaff.filter(s => nominateBasket.includes(s.id)).length;
                const header = searchActive ? {
                    icon: 'building-2',
                    title: 'نتائج البحث في كل الوحدات',
                    description: `${results.length} موظف يطابق «${periodSearchQuery.trim()}» — امسح البحث للعودة إلى الوحدات`
                } : selectedUnit ? {
                    icon: <span className="text-2xl flex-shrink-0">{selectedUnit.icon}</span>,
                    title: `منتسبو ${selectedUnit.name}`,
                    meta: (
                        <>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[color:var(--ink-2)]">{sortedStaff.length} موظف</span>
                            {overtimeTab && overtimeInUnit > 0 && (
                                <span className="bg-emerald-500 text-white font-bold px-2.5 py-0.5 rounded text-xs shadow-sm inline-flex items-center gap-1">
                                    <span>🛒 مشمولو الإضافي بالوحدة:</span>
                                    <span>{overtimeInUnit}</span>
                                </span>
                            )}
                            {/* تعداد المناوبين اليوم والمرشحين لفترة قادمة (طلب أسامة 2026-11-17)؛ المجدَّد له مسبقاً يُعدّ في الاثنين */}
                            {!overtimeTab && sortedStaff.filter(s => s.workType === 'مناوب').length > 0 && (
                                <span className="bg-brand-100 text-brand-800 font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                    <span>🔄 مناوبون حالياً:</span>
                                    <span>{sortedStaff.filter(s => s.workType === 'مناوب').length}</span>
                                </span>
                            )}
                            {!overtimeTab && sortedStaff.filter(s => pendingNomPoint(s)).length > 0 && (
                                <span className="bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                    <span>🎯 مرشحون:</span>
                                    <span>{sortedStaff.filter(s => pendingNomPoint(s)).length}</span>
                                </span>
                            )}
                            {nominateTab && basketInUnit > 0 && (
                                <span className="bg-[var(--danger-tint)] text-[color:var(--danger)] font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                    <span>⏳ مختارون لم يُحفظوا:</span>
                                    <span>{basketInUnit}</span>
                                </span>
                            )}
                        </>
                    )
                } : overtimeTab ? {
                    icon: <span className="text-xl">⏱️</span>,
                    title: `كشف الإضافي ${org.terms.forThe}`,
                    description: overtimeIds.length > 0
                        ? `قمت بتحديد (${overtimeIds.length}) موظف لكشف الساعات الإضافية لشهر ${overtimeMonthLabel} الموحد ${org.terms.forThe}.`
                        : `لم تحدد أحداً لشهر ${overtimeMonthLabel} بعد: اضغط «➕ إضافة» أمام الموظف في الوحدات.`
                } : nominateTab ? {
                    icon: <span className="text-xl">🎯</span>,
                    title: 'ترشيح المناوبين',
                    description: nominatePeriod
                        ? 'اختر الأشخاص من الوحدات ثم اضغط «✓ مراجعة وحفظ» في الشريط السفلي.'
                        : nominationCycles.length > 0
                            ? `${nominationCycles.length} فترة محفوظة`
                            : 'رشّح مناوبين لفترة (3 أو 6 أشهر) ثم اختر الأشخاص من الوحدات.'
                } : {
                    icon: 'building-2',
                    title: 'الوحدات الإدارية',
                    description: 'اختر وحدة لعرض موظفيها'
                };

                return (
                    <div ref={unitCardRef} className="bg-white rounded-2xl shadow-lg border border-slate-100 pb-2" style={{ scrollMarginTop: 'var(--nav-h, 62px)' }}>
                        <div className="px-4 pt-3">
                            <PageHeader compact accent="teal" {...header} />
                        </div>

                        <StickyBar>
                            <UnitsToolbar ctx={{ org, unitsSubView, selectedUnit, setSelectedUnit, searchActive, setPeriodSearchQuery, unitCount: sortedStaff.length, openRosterPreview, downloadRoster, overtimeMonthKey, setOvertimeListMonth, overtimeMonthLabel, overtimeIds, setOvertimeIds, openOvertimePreview, downloadOvertime, prevOvertimeEligible, prevOvertimeLabel, copyPrevOvertime, nominatePeriod, setNominateModal, setShowSquadSchedule }} />
                        </StickyBar>

                        {nominateTab && nominationCycles.length > 0 && (
                            <div className="px-4 py-3 space-y-2 no-print">
                                {nominationCycles.map(c => {
                                    const title = `كشف المرشحين للمناوبة من ${c.start} إلى ${c.until || '—'} ل${org.section}`;
                                    return (
                                        <div key={c.start + '|' + c.until} className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-black text-amber-900 flex flex-wrap items-center justify-between gap-2">
                                            <span>{c.ids.length} مرشحاً · {c.start} ← {c.until || '—'}</span>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button variant="secondary" size="sm" onClick={() => openNomineesPreview(c.ids, title)}>🖨️ طباعة الكشف</Button>
                                                <Button variant="secondary" size="sm" onClick={() => downloadNominees(c.ids, title)}>📥 Excel</Button>
                                                <MoreMenu variant="secondary" ariaLabel={`إجراءات فترة ${c.start} ← ${c.until || '—'}`} items={[
                                                    !nominatePeriod && c.until && c.start >= todayStr && {
                                                        key: 'add',
                                                        label: '➕ ترشيح آخرين لهذه الفترة',
                                                        onClick: () => { setNominateBasket([]); setNominatePeriod({ start: c.start, until: c.until }); }
                                                    },
                                                    !pendingNomCycles.some(p => p.start === c.start && p.until === c.until) && {
                                                        key: 'assign',
                                                        label: '🧩 توزيع الوجبات الآن',
                                                        onClick: () => setShiftAssignmentKey(c.start + '|' + c.until)
                                                    },
                                                    {
                                                        key: 'edit',
                                                        label: '✏️ تعديل التاريخين',
                                                        onClick: () => setNominateModal({ mode: 'edit', start: c.start, until: c.until })
                                                    },
                                                    {
                                                        key: 'cancel',
                                                        label: '🗑️ إلغاء ترشيح الفترة',
                                                        danger: true,
                                                        onClick: () => cancelNominationCycle(c.start, c.until)
                                                    }
                                                ]} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {searchActive ? (
                            results.length > 0 ? (
                                <FreezePane key="search" label="نتائج البحث">
                                    <table className="w-full">
                                        <thead data-freeze-head="">
                                            <tr>
                                                <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>ت</th>
                                                <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الرقم الوظيفي</th>
                                                <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الاسم</th>
                                                <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>العنوان الوظيفي</th>
                                                <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الوحدة</th>
                                                {overtimeTab && <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap w-32 no-print`}>كشف الإضافي</th>}
                                                {nominateTab && <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-amber-800 whitespace-nowrap w-32 no-print`}>ترشيح للمناوبة</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {results.map((s, i) => (
                                                <tr key={s.id} data-search-hit="" className={`border-b border-[color:var(--border)] hover:bg-gray-50 transition ${overtimeTab && overtimeIds.includes(s.id) ? 'bg-emerald-100' : (s.workType === 'مناوب' ? 'bg-brand-50' : '')}`}>
                                                    <td className="px-4 py-3 text-gray-600">{i + 1}</td>
                                                    <td className="px-4 py-3 font-mono text-blue-600 font-semibold">{s.jobNumber}</td>
                                                    <td className="px-4 py-3">
                                                        <button type="button" onClick={() => openEditModal(s)} className="font-bold text-[color:var(--action-ink)] hover:underline cursor-pointer text-right rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]">
                                                            {s.name}
                                                        </button>
                                                    </td>
                                                    <td className="px-4 py-3 text-gray-700">{s.jobTitle}</td>
                                                    <td className="px-4 py-3 text-gray-700 font-bold">{s.unit || '—'}</td>
                                                    {overtimeTab && <td className="px-4 py-3 no-print">{renderOvertimeControl(s)}</td>}
                                                    {nominateTab && <td className="px-4 py-3 no-print">{renderNominateControl(s)}</td>}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </FreezePane>
                            ) : (
                                <EmptySearch query={periodSearchQuery} screen={{ overtime: 'كشف الإضافي', nominate: 'ترشيح المناوبين' }[unitsSubView] || 'ملاك الوحدات'} onClear={() => setPeriodSearchQuery('')} />
                            )
                        ) : !selectedUnit ? (
                            // عرض الملصقات
                            <div className="p-4 md:p-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {org.units.map(u => ({ name: u.name, icon: u.cardIcon, accent: u.cardAccent })).map(unit => {
                                        const unitStaff = staff.filter(s => s.unit === unit.name);
                                        const activeCount = unitStaff.filter(s => s.status === 'نشط').length;
                                
                                        return (
                                            <button
                                                key={unit.name}
                                                onClick={() => setSelectedUnit(unit)}
                                                className={`bg-[var(--surface)] border border-[color:var(--border)] border-t-4 ${unit.accent} hover:border-x-[color:var(--border-strong)] hover:border-b-[color:var(--border-strong)] rounded-xl p-6 transition-colors cursor-pointer text-right`}
                                            >
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="w-14 h-14 rounded-lg bg-[var(--surface-muted)] flex items-center justify-center text-4xl">{unit.icon}</div>
                                                    <div className="bg-[var(--surface-muted)] text-[color:var(--ink-2)] rounded-full px-3 py-1 text-sm font-bold">
                                                        {unitStaff.length} موظف
                                                    </div>
                                                </div>
                                                <h3 className="text-xl font-bold mb-2 text-[color:var(--ink)]">{unit.name}</h3>
                                                <div className="text-sm text-[color:var(--ink-2)]">
                                                    <div>نشط: {activeCount}</div>
                                                    <div className="mt-1">صباحي: {unitStaff.filter(s => s.workType === 'صباحي').length} • مناوب: {unitStaff.filter(s => s.workType === 'مناوب').length}{!overtimeTab && unitStaff.filter(s => pendingNomPoint(s)).length > 0 && ` • مرشحون: ${unitStaff.filter(s => pendingNomPoint(s)).length}`}</div>
                                                    {overtimeTab && unitStaff.filter(s => overtimeIds.includes(s.id)).length > 0 && (
                                                        <div className="mt-2 font-bold text-xs bg-[var(--surface-muted)] text-[color:var(--ink)] rounded px-2.5 py-1 inline-block">
                                                            🛒 مشمولو الإضافي: {unitStaff.filter(s => overtimeIds.includes(s.id)).length}
                                                        </div>
                                                    )}
                                                    {nominateTab && unitStaff.filter(s => nominateBasket.includes(s.id)).length > 0 && (
                                                        <div className="mt-2 font-bold text-xs bg-[var(--danger-tint)] text-[color:var(--danger)] rounded px-2.5 py-1 inline-block">
                                                            ⏳ مختارون لم يُحفظوا: {unitStaff.filter(s => nominateBasket.includes(s.id)).length}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="mt-4 text-sm font-bold text-[color:var(--action-ink)]">
                                                    ← اضغط للعرض
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : sortedStaff.length > 0 ? (
                            <FreezePane key="unit" label={`منتسبو ${selectedUnit.name}`}>
                                <table className="w-full">
                                    <thead data-freeze-head="">
                                        <tr>
                                            <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>ت</th>
                                            <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الرقم الوظيفي</th>
                                            <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الاسم</th>
                                            <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>العنوان الوظيفي</th>
                                            <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap`}>الملاحظات</th>
                                            {overtimeTab && <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-[color:var(--ink-2)] whitespace-nowrap w-32 no-print`}>كشف الإضافي</th>}
                                            {nominateTab && <th className={`${HEAD_CELL} px-4 py-3 text-right text-xs font-bold text-amber-800 whitespace-nowrap w-32 no-print`}>ترشيح للمناوبة</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sortedStaff.map((s, i) => {
                                            const missingFields = getMissingFields(s);
                                            return (
<tr key={s.id} className={`border-b border-[color:var(--border)] hover:bg-gray-50 transition ${overtimeTab && overtimeIds.includes(s.id) ? 'bg-emerald-100' : (s.workType === 'مناوب' ? 'bg-brand-50' : '')}`}>
                                                <td className="px-4 py-3 text-gray-600">{i + 1}</td>
                                                <td className="px-4 py-3 font-mono text-blue-600 font-semibold">{s.jobNumber}</td>
                                                <td className="px-4 py-3 font-bold text-gray-800">
                                                    <div className="flex flex-col gap-0.5">
                                                        <button type="button" onClick={() => openEditModal(s)} className="font-bold text-[color:var(--action-ink)] hover:underline cursor-pointer text-right rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]">
                                                            {s.name}
                                                        </button>
                                                        {missingFields.length > 0 && (
                                                            <span className="text-[10px] text-red-700 font-bold self-start bg-red-50 border border-red-100 px-1 py-0 rounded-md">
                                                                ⚠️ نواقص: {missingFields.join('، ')}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-gray-700">{s.jobTitle}</td>
                                                <td className="px-4 py-3 text-gray-400"></td>
                                                {overtimeTab && <td className="px-4 py-3 no-print">{renderOvertimeControl(s)}</td>}
                                                {nominateTab && <td className="px-4 py-3 no-print">{renderNominateControl(s)}</td>}
                                            </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </FreezePane>
                        ) : (
                            <div className="p-12 text-center text-gray-500">
                                <div className="text-6xl mb-4">📭</div>
                                <p className="text-xl font-bold">لا يوجد موظفون في هذه الوحدة</p>
                            </div>
                        )}
                    </div>
                );
            })()}
        </div>
            )}
        </div>
    );
};
