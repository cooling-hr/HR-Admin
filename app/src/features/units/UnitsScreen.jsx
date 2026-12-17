import React from 'react';
import { PageHeader } from '../../ui/PageHeader';
import { Button } from '../../ui/Button';
import { fixedHolidayName } from '../../domain/holidays';
import { Segmented } from '../../ui/Segmented';
import { MonthPicker } from '../../ui/MonthPicker';
import { TimeFormView } from './TimeFormView';
import { ARABIC_MONTH_NAMES, getArabicDayName, getDaysBetweenDates, localDateStr } from '../../core/dates';
import { getThreeName, getTripleName, matchesStaffSearch } from '../../core/arabic';
import { getMissingFields } from '../../domain/employees';
import { isLongOrMaternityLeave } from '../../domain/periods';
import { isHourlyLeaveStatus, isCourseLikeStatus, SEMINAR_STATUS } from '../../domain/dailyCounts';
import { resolveCodeTable } from '../../domain/timeForm';
import { sortByJobTitleHierarchy } from '../../domain/sorting';
import { withOvertimeMonth } from '../../domain/overtimeMonths';
import { previousMonthStr } from '../../domain/water';
import { hasOpenEndedShift, workOn } from '../../domain/workHistory';
import { SPECIAL_NEEDS_REST, isFixedRestDay } from '../../domain/specialNeedsRest';
import { CAREGIVER_STATUS_OPTION, EARLY_LEAVE_KINDS, NURSERY_STATUS_OPTION } from '../../domain/hourlyLeave';
import { unitJustification, unitNames } from '../../domain/org';
import { PendingNominationAlert } from '../shifts/ShiftAssignmentModal';
import { refocusMainSearch } from '../../ui/SearchBox';

// علَم على مستوى الوحدة: آخر تفاعل مع قائمة الموقف كان بالمؤشر (لا بالأسهم، فهي تطلق onChange مع كل ضغطة)
let selectPointerUsed = false;

// خيارات قائمة الموقف اليومي مرتّبة بتكرارها كما ذكرها أسامة (2026-10-20). كل الحالات المؤرَّخة (الدورة
// والإيفادان والإجازة خارج العراق وبدون راتب والغياب وسحب اليد، والأمومة والطويلة) ليست هنا عمداً:
// تُسجَّل فترة من زر الحالة في تبويب الملاك (قرار أسامة 2026-10-30). الاعتيادية والمرضية تبقيان يوميتين برمز L
export const DAILY_STATUS_GROUPS = [
    { label: 'الأكثر تكراراً', options: [
        { value: 'إجازة اعتيادية', label: '🏖️ إجازة اعتيادية', className: 'bg-white text-rose-700 font-bold' },
        { value: 'إجازة زمنية', label: '⏰ إجازة زمنية', className: 'bg-white text-blue-700 font-bold' },
        { value: 'ورقة عمل', label: '📝 ورقة عمل', className: 'bg-white text-orange-700 font-bold' },
        { value: 'إجازة مرضية', label: '🏥 إجازة مرضية', className: 'bg-white text-rose-700 font-bold' },
    ] },
    { label: 'باقي الحالات', options: [
        { value: 'دوام صباحي', label: '🟢 دوام صباحي (حضور فعلي)', className: 'bg-white text-blue-700 font-bold' },
        { value: 'دوام إضافي', label: '⚡ دوام إضافي', className: 'bg-white text-emerald-800 font-bold' },
        { value: 'مكلف بواجب', label: '🛠️ مكلف بواجب', className: 'bg-white text-sky-700 font-bold' },
        // يوم يحضر فيه صاحب دورة إلكترونية امتحانها حضورياً (طلب أسامة 2026-12-13): كلمة «دورة» في اسمه تضعه في فئة الدورة
        // في العدّ وتقرير الفترة وألوان الشارة والصف، ورمزه في الاستمارة G (STATUS_TO_CODE_ID)
        { value: 'امتحان دورة', label: '🎓 امتحان دورة', className: 'bg-white text-indigo-700 font-bold' },
        // ندوة أو ورشة عمل يُرشَّح لها الموظف (طلب أسامة 2026-12-16): كامتحان الدورة تماماً (isCourseLikeStatus في domain/dailyCounts)
        { value: SEMINAR_STATUS, label: '🎤 ندوة أو ورشة عمل', className: 'bg-white text-indigo-700 font-bold' },
        // «أعمال لجنة» صارت نوع واجب داخل «مكلف بواجب» (2026-12-01)؛ ما حُفظ بها يبقى بشارته ويُحسب حاضراً
        { value: 'تعذر حضور', label: '🚧 تعذر حضور', className: 'bg-white text-amber-800 font-bold' },
        { value: 'استراحة ذوي الاحتياجات الخاصة', label: '♿ استراحة ذوي الاحتياجات الخاصة', className: 'bg-white text-teal-800 font-bold' },
        // قيمة واجهة فقط (طلب أسامة 2026-12-09): الموقف المخزَّن يبقى «دوام صباحي»، والتثبيت في سجل الموظف (domain/hourlyLeave.ts)
        { value: NURSERY_STATUS_OPTION, label: '👶 إجازة حضانة (خروج مبكر يومي)', className: 'bg-white text-teal-800 font-bold' },
        { value: CAREGIVER_STATUS_OPTION, label: '♿ إجازة رعاية ذوي الاحتياجات (خروج مبكر يومي)', className: 'bg-white text-teal-800 font-bold' },
    ] },
];

// أزرار سريعة تحت القائمة للحالات اليومية الأكثر تكراراً (الإضافي بطلب أسامة 2026-10-30)
const QUICK_DAILY_STATUSES = [
    { value: 'إجازة اعتيادية', label: '🏖️ اعتيادية' },
    { value: 'إجازة زمنية', label: '⏰ زمنية' },
    { value: 'ورقة عمل', label: '📝 ورقة عمل' },
    { value: 'إجازة مرضية', label: '🏥 مرضية' },
    { value: 'دوام إضافي', label: '⚡ إضافي' },
];

// شارات أعداد الموقف اليومي: مجموعها عدد الوحدة، والإضافي عدد فرعي من الحاضرين. الحاضر والإضافي
// والمجاز والدورة تظهر دائماً (طلب أسامة 2026-10-19)، والبقية عند وجودها فقط
const DAILY_COUNT_CHIPS = [
    { key: 'present', label: '✅ حاضر', className: 'bg-emerald-50 text-emerald-800 border-emerald-300', always: true },
    { key: 'overtime', label: '⚡ منهم إضافي', className: 'bg-emerald-50 text-emerald-700 border-emerald-300', always: true },
    // الزمنية وورقة العمل عددان فرعيان من الحاضرين كالإضافي (طلب أسامة 2026-12-09). ولا شارة للاستراحة أصلاً
    // (استراحات المناوبين وعطلة الصباحيين) بقرار أسامة 2026-12-09، فمجموع الشارات الظاهرة أقل من عدد الوحدة بعددهم.
    // ألوانهما ألوان أسمائهم في الكشف: الزمنية أزرق، وورقة العمل برتقالي
    { key: 'hourly', label: '⏰ منهم زمنية', className: 'bg-blue-50 text-blue-700 border-blue-200', always: true },
    { key: 'worksheet', label: '📝 منهم ورقة عمل', className: 'bg-orange-50 text-orange-700 border-orange-200', always: true },
    { key: 'leave', label: '🏖️ مجاز', className: 'bg-rose-50 text-rose-700 border-rose-200', always: true },
    { key: 'course', label: '🎓 دورة', className: 'bg-indigo-50 text-indigo-700 border-indigo-200', always: true },
    { key: 'mission', label: '✈️ إيفاد', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { key: 'detached', label: terms => `🏢 خارج ${terms.the}`, className: 'bg-teal-50 text-teal-700 border-teal-200' },
    { key: 'excused', label: '🚧 تعذر حضور', className: 'bg-amber-100 text-amber-900 border-amber-300' },
    { key: 'absent', label: '❌ غياب', className: 'bg-red-600 text-white border-red-600' },
    { key: 'suspended', label: '✋ سحب يد', className: 'bg-red-800 text-white border-red-800' },
    { key: 'other', label: '❔ غير مصنّف', className: 'bg-white text-slate-700 border-slate-200' },
];

const DailyCountChips = ({ counts, terms }) => DAILY_COUNT_CHIPS.filter(c => c.always || (counts || {})[c.key] > 0).map(c => (
    <span key={c.key} className={`border font-black px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap ${c.className}`}>
        {typeof c.label === 'function' ? c.label(terms) : c.label} {(counts || {})[c.key] || 0}
    </span>
));

// الوجبات العاملة في تاريخ ما: دالة صافية بلا React يستعملها بيان الشريط والبطاقة المطوية وأزرار المطابقة.
// s24 الوجبة المستلمة للثلاثية (24 ساعة)، وday12/night12 الصباحية والمسائية للثنائية (12 ساعة)
const computeDailyShifts = (dateStr, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad) => {
    const diffDays = getDaysBetweenDates(dateStr, anchorDate);
    const idxAnchor = ['A', 'B', 'C', 'D'].indexOf(threeShiftAnchorSquad);
    const idxActive = (idxAnchor + (diffDays % 4) + 4) % 4;
    const squadToDayMap = { 'A': 1, 'C': 2, 'D': 3, 'B': 4 };
    const anchorDay = squadToDayMap[twoShiftAnchorSquad] || 1;
    const cycleDay = ((anchorDay - 1 + diffDays) % 4 + 4) % 4 + 1;
    const dayShiftMap = { 1: 'A', 2: 'C', 3: 'D', 4: 'B' };
    const nightShiftMap = { 1: 'B', 2: 'A', 3: 'C', 4: 'D' };
    return { s24: ['A', 'B', 'C', 'D'][idxActive], day12: dayShiftMap[cycleDay], night12: nightShiftMap[cycleDay] };
};

// حبوب الوجبات الثلاث (عرض فقط بلا نقر)
const ShiftPills = ({ shifts }) => (<>
    <span title="الوجبة العاملة 24 ساعة في تاريخ الموقف" className="bg-purple-600 text-white rounded-lg px-2 py-1 text-xs font-black whitespace-nowrap">🕒 24س: {shifts.s24}</span>
    <span title="الوجبة الصباحية (12 ساعة) العاملة في تاريخ الموقف" className="bg-amber-400 text-black rounded-lg px-2 py-1 text-xs font-black whitespace-nowrap">☀️ صباحي {shifts.day12}</span>
    <span title="الوجبة المسائية (12 ساعة) العاملة في تاريخ الموقف" className="bg-indigo-700 text-white rounded-lg px-2 py-1 text-xs font-black whitespace-nowrap">🌙 مسائي {shifts.night12}</span>
</>);

// شاشة الوحدات بشاشاتها الفرعية الثلاث (الموقف اليومي، تقرير الفترة، الوحدات). الحالة والمنطق
// كلها في StaffSystem؛ هذه الشاشة ترسم فقط وتستلم ما تحتاجه عبر ctx صريح.
export const UnitsScreen = ({ ctx }) => {
    const { setShiftEndOpen, pendingNomCycles, setShiftAssignmentKey, printTimeForm, exportTimeFormExcel, showShiftEditor, setShowShiftEditor, anchorDate, changeReportDateByDays, dailyReportDate, dailyStats, dailyUnitCounts, dailyStatusOverrides, dataEntryOperator, expandedEmpPeriod, exportDailyReportExcel, exportPeriodReportExcel, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, lockedSections, officialHolidays, openEditModal, overtimeByMonth, setOvertimeByMonth, overtimeListMonth, periodEndDate, periodReportData, periodReportRows, periodSearchQuery, periodView, setPeriodView, showTimeForm, timeFormData, timeFormKind, setTimeFormKind, selectTimeFormMonth, periodStartDate, periodUnitFilter, periodWorkTypeFilter, safeStorage, selectedDailyUnitTab, selectedUnit, setDailyReportDate, setDataEntryOperator, setEmployeeDailyStatusOverride, setExpandedEmpPeriod, setOvertimeListMonth, setPendingShiftConfirm, setPeriodEndDate, setPeriodPreset, setPeriodSearchQuery, setPeriodStartDate, setPeriodUnitFilter, setPeriodWorkTypeFilter, setPreviewData, setPreviewTitle, setSelectedDailyUnitTab, setSelectedUnit, setShowHolidaysModal, setShowPreview, setShowSquadSchedule, setUnitBulkStatus, setUnitsSubView, setVisiblePreviewColumns, staff, threeShiftAnchorSquad, twoShiftAnchorSquad, unitsSubView, timeFormCodeEdits, setShowCodesGuide, org, nominateBasket, setNominateBasket, nominatePeriod, setNominatePeriod, setNominateModal, nominationCycles, cancelNominationFor, cancelNominationCycle, groupShiftByUnit } = ctx;
    // الرموز المضافة من دليل الرموز (والرسمية المفعَّلة) خيارات في مجموعة «رموز أخرى»، تُحسب مرة واحدة لكل الموظفين
    const extraStatusOptions = Object.values(resolveCodeTable(timeFormCodeEdits).extraByMeaning).map(c => ({ value: c.meaning, label: '🔤 ' + c.meaning + ' (' + c.letter + ')', className: 'bg-white text-slate-700 font-bold' }));
    const statusGroups = [...DAILY_STATUS_GROUPS, ...(extraStatusOptions.length ? [{ label: 'رموز أخرى', options: extraStatusOptions }] : [])];
    const knownStatusValues = new Set(statusGroups.flatMap(g => g.options.map(o => o.value)));
    const searchActive = !!periodSearchQuery.trim();
    // اليوم بالتوقيت المحلي (لا toISOString) لتمييز منقّل الشريط حين يكون التاريخ غير اليوم
    const todayStr = localDateStr();
    const isToday = dailyReportDate === todayStr;
    const dailyShifts = computeDailyShifts(dailyReportDate, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad);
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
            return s.workType === 'مناوب' ? <span className="text-[10px] font-black text-indigo-700">مناوب حالياً{s.squad ? ' · ' + s.squad : ''}</span> : null;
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
                    <span className="text-[10px] font-black text-indigo-700">مناوب حالياً{s.squad ? ' · ' + s.squad : ''}</span>
                    {renewal ? (
                        <span className="text-xs font-bold text-slate-400">🔄 مُجدَّد من {renewal.from}</span>
                    ) : (
                        <button onClick={toggleBasket} aria-pressed={inBasket} title={inBasket ? 'مختار ولم يُحفظ بعد: احفظ من «✓ مراجعة وحفظ» في الشريط أسفل الشاشة' : undefined}
                            className={inBasket
                                ? 'px-2.5 py-1 bg-amber-200 hover:bg-amber-100 text-amber-900 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'
                                : 'px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer'}>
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
    const openNomineesPreview = (ids, title) => {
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
        setPreviewData(rows);
        setVisiblePreviewColumns(['الرقم الوظيفي', 'الاسم', 'العنوان الوظيفي', 'الوحدة', 'مبررات التشغيل']);
        setPreviewTitle(title);
        setShowPreview(true);
    };
    // مناوبون حاليون بلا تاريخ نهاية: يُوضع لهم تاريخ موحّد دفعة واحدة، ومن لم يُجدَّد له يعود صباحياً
    const openEndedShiftStaff = staff.filter(s => hasOpenEndedShift(s, todayStr));
    const openEndedShiftCount = openEndedShiftStaff.length;
    // عدد المحفوظين في دورة فترة الترشيح المفتوحة: يطمئن المستخدم بعد كل حفظ أن الفترة باقية للوحدات الأخرى
    const periodCycle = nominatePeriod ? nominationCycles.find(c => c.start === nominatePeriod.start && c.until === nominatePeriod.until) : null;
    const periodSavedCount = periodCycle ? periodCycle.ids.length : 0;
    // معاينة كشف الساعات الإضافية الموحد (بند في قائمة «معاينة وطباعة الكشوف»)
    const openOvertimePreview = () => {
        const selectedEmployees = staff.filter(s => overtimeIds.includes(s.id));
        const sortedSelected = sortByJobTitleHierarchy(selectedEmployees, 'كشف الإضافي');
        setPreviewData(sortedSelected.map((s, i) => ({
            type: 'data',
            'ت': i + 1,
            'الرقم الوظيفي': s.jobNumber || '',
            'الاسم': getThreeName(s.name),
            'العنوان الوظيفي': s.jobTitle || ''
        })));
        setVisiblePreviewColumns(['الرقم الوظيفي', 'الاسم', 'العنوان الوظيفي']);
        setPreviewTitle(`كشف الساعات الإضافية لشهر ${overtimeMonthLabel} ل${org.section}`);
        setShowPreview(true);
    };
    // قائمة الزر الموحد: كشف الإضافي أو كشوف المرشحين (السلة الحالية والدورات المحفوظة)
    const [printMenuOpen, setPrintMenuOpen] = React.useState(false);
    const printOptionsCount = (overtimeIds.length > 0 ? 1 : 0) + (nominateBasket.length > 0 ? 1 : 0) + nominationCycles.length;
    const printMenuRef = React.useRef(null);
    React.useEffect(() => {
        if (!printMenuOpen) return;
        const onKey = (e) => { if (e.key === 'Escape') setPrintMenuOpen(false); };
        // النقر خارج القائمة وزرها يغلقها (Antigravity)
        const onDown = (e) => { if (printMenuRef.current && !printMenuRef.current.contains(e.target)) setPrintMenuOpen(false); };
        window.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onDown);
        return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
    }, [printMenuOpen]);
    // اختفاء كل بنود القائمة (تصفير السلة) يغلقها، فلا تعود مفتوحة عند أول إضافة
    React.useEffect(() => { if (printOptionsCount === 0 && printMenuOpen) setPrintMenuOpen(false); }, [printOptionsCount, printMenuOpen]);
    return (
        <div className="space-y-5 animate-fadeIn">
            <PendingNominationAlert ctx={{ pendingNomCycles, setShiftAssignmentKey }} />
            {openEndedShiftCount > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs font-black text-amber-900 flex flex-wrap items-center gap-3 no-print">
                    <span>⏱️ {openEndedShiftCount} مناوباً حالياً بلا تاريخ نهاية لفترتهم ولا قرار (تجديد أو عودة صباحية) بعدها، فيبقون مناوبين{openEndedShiftCount <= 5 ? ': ' + openEndedShiftStaff.map(s => s.name).join('، ') : ''}</span>
                    <Button variant="secondary" size="sm" onClick={() => setShiftEndOpen(true)}>📅 تحديد نهاية لهم</Button>
                </div>
            )}
            {/* شاشات القسم الثلاث انتقلت إلى الشريط الملتصق أعلى الصفحة، في صفّ تحت
                الأقسام، فتبقى ظاهرة مع التمرير — انظر «شاشات الوحدات والموقف» داخل <nav>. */}

            {unitsSubView === 'dailyStatus' ? (
                <div className="space-y-5 animate-fadeIn">
                    {lockedSections['dailyReport'] && (
                        <div className="mb-3 p-3 bg-amber-50 border-2 border-amber-400 rounded-xl text-xs font-black text-amber-900 flex items-center gap-2 no-print">
                            <span className="text-lg">🔒</span>
                            <span>{lockedSections['dailyReport']} يعدّل الموقف اليومي الآن — أنت في وضع الاطلاع. تعود صلاحيتك تلقائياً خلال 15 ثانية من خروجه. الطباعة والتصدير متاحان كالمعتاد.</span>
                        </div>
                    )}
                    {/* شريط الموقف اليومي البصري */}
                    <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden">
                    <div className="px-6 pt-6">
                    <PageHeader
                        accent="teal"
                        icon="clipboard-list"
                        title={`الموقف اليومي لمنتسبي ${org.terms.the}`}
                        description="موقف موحد حسب الوحدات يعرض جميع المناوبين (في الدوام أو الاستراحة) والصباحيين غير الحاضرين فقط"
                        actions={
                            <Button variant="primary" onClick={exportDailyReportExcel} className="flex-1 md:flex-initial">
                                <span>👁️</span>
                                <span>معاينة وتصدير الموقف</span>
                            </Button>
                        }
                    />
                    </div>

                        <div className="p-6 bg-slate-50/50 border-b border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                            {/* زر إدارة العطل الرسمية والأعياد المستقل - 4 أعمدة */}
                            <div className="md:col-span-4 space-y-1.5">
                                <label className="block text-xs font-black text-amber-900">🎉 العطل والأعياد:</label>
                                <Button
                                    variant="secondary"
                                    onClick={() => setShowHolidaysModal(true)}
                                    className="w-full whitespace-nowrap"
                                    title="إدارة وإعلان العطل الرسمية والأعياد المتعددة الأيام"
                                >
                                    <span>🎉</span>
                                    <span>{officialHolidays.includes(dailyReportDate) ? (fixedHolidayName(dailyReportDate) || 'محدد كـ عطلة') : 'إدارة العطل'}</span>
                                </Button>
                            </div>

                            {/* اسم منظم الموقف / مدخل البيانات - 4 أعمدة */}
                            <div className="md:col-span-4 space-y-1.5">
                                <label className="block text-xs font-black text-slate-800">👤 اسم منظم الموقف / مدخل البيانات:</label>
                                <div className="bg-white border-2 border-slate-300 rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-2 focus-within:border-blue-500">
                                    <span className="text-slate-400 text-sm">✍️</span>
                                    <input 
                                        type="text" 
                                        value={dataEntryOperator} 
                                        onChange={(e) => setDataEntryOperator(e.target.value)} 
                                        placeholder="اسم منظم الموقف..." 
                                        className="w-full outline-none font-bold text-slate-800 text-xs bg-transparent"
                                    />
                                </div>
                            </div>

                            {/* زر محرك تقارير موقف الفترة - 4 أعمدة يسار في RTL */}
                            <div className="md:col-span-4 space-y-1.5">
                                <label className="block text-xs font-black text-blue-900">📊 موقف فترة زمنية (من - إلى):</label>
                                <Button
                                    variant="secondary"
                                    onClick={() => setUnitsSubView('periodReport')}
                                    className="w-full whitespace-nowrap"
                                    title="فتح محرك تقارير موقف الفترة الزمانية"
                                >
                                    <span>📊</span>
                                    <span>محرك تقارير موقف الفترة</span>
                                </Button>
                            </div>
                            
                            {/* مطابقة الوجبات: مطويّة افتراضياً في سطر واحد بالحبوب الثلاث، وزر التعديل يفتح الصفّين A–D */}
                            <div className="md:col-span-12 bg-white border border-slate-200 p-4 rounded-xl shadow-sm space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-black text-slate-800">⚙️ الوجبات العاملة لتاريخ الموقف:</span>
                                        <ShiftPills shifts={dailyShifts} />
                                    </div>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setShowShiftEditor(v => !v)}
                                        className="whitespace-nowrap"
                                    >
                                        {showShiftEditor ? 'إخفاء' : '⚙️ تعديل الوجبات'}
                                    </Button>
                                </div>
                                {showShiftEditor && (<>
                                <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5 border-b pb-2">
                                    <span>⚙️</span>
                                    <span>مطابقة وجبات الدوام لتاريخ الموقف المحدد:</span>
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-bold text-slate-700">
                                    <div className="space-y-1.5">
                                        <span className="block text-slate-500 text-[10px]">الوجبة المستلمة للوجبة الثلاثية (24 ساعة) اليوم:</span>
                                        <div className="flex gap-1">
                                            {['A', 'B', 'C', 'D'].map(sq => {
                                                const isCurrentActive = sq === dailyShifts.s24;

                                                return (
                                                    <button
                                                        key={sq}
                                                        onClick={() => { setPendingShiftConfirm({ type: '24h', squad: sq, date: dailyReportDate }); }}
                                                        title={isCurrentActive ? 'الوجبة المستلمة للدوام اليوم (24 ساعة)' : 'وجبة استراحة (انقر لتثبيتها كمستلمة اليوم)'}
                                                        className={`flex-1 py-1 px-1 rounded-lg border-2 text-center transition cursor-pointer flex flex-col items-center justify-center ${
                                                            isCurrentActive
                                                                ? 'bg-purple-600 border-purple-600 text-white shadow-sm font-black'
                                                                : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <span className="text-[11px] font-black">الوجبة {sq}</span>
                                                        {isCurrentActive ? (
                                                            <span className="text-[9px] bg-purple-700/70 px-1 py-0 rounded mt-0.5 block font-bold">🕒 مستلمة (24س)</span>
                                                        ) : (
                                                            <span className="text-[9px] text-slate-400 mt-0.5 block">🏖️ استراحة</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <span className="block text-slate-500 text-[10px]">وجبات الدوام الثنائية (12 ساعة) اليوم (صباحي + مسائي):</span>
                                        <div className="flex gap-1">
                                            {['A', 'B', 'C', 'D'].map(sq => {
                                                const isMorning = sq === dailyShifts.day12;
                                                const isNight = sq === dailyShifts.night12;

                                                let btnStyle = 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100';
                                                let badge = <span className="text-[9px] text-slate-400 mt-0.5 block">🏖️ استراحة</span>;

                                                if (isMorning) {
                                                    btnStyle = 'bg-amber-500 border-amber-500 text-white shadow-sm font-black';
                                                    badge = <span className="text-[9px] bg-amber-600/70 px-1 py-0 rounded mt-0.5 block font-bold">☀️ صباحي (12س)</span>;
                                                } else if (isNight) {
                                                    btnStyle = 'bg-indigo-700 border-indigo-700 text-white shadow-sm font-black';
                                                    badge = <span className="text-[9px] bg-indigo-800/70 px-1 py-0 rounded mt-0.5 block font-bold">🌙 مسائي (12س)</span>;
                                                }

                                                return (
                                                    <button
                                                        key={sq}
                                                        onClick={() => { setPendingShiftConfirm({ type: '12h', squad: sq, date: dailyReportDate }); }}
                                                        title={isMorning ? 'الوجبة الصباحية العاملة اليوم' : isNight ? 'الوجبة المسائية العاملة اليوم' : 'وجبة استراحة (انقر لتثبيتها كصباحي اليوم)'}
                                                        className={`flex-1 py-1 px-1 rounded-lg border-2 text-center transition cursor-pointer flex flex-col items-center justify-center ${btnStyle}`}
                                                    >
                                                        <span className="text-[11px] font-black">الوجبة {sq}</span>
                                                        {badge}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                                </>)}
                            </div>
                            </div>
                        </div>


                    {/* شريط الأرقام المدمج: إحصاء الشعبة كلها (لا الوحدة المختارة) من المصنِّف نفسه الذي تعتمده شارات «كافة الوحدات» */}
                    <div className="text-xs font-black text-slate-600 no-print">📊 إحصاء {org.terms.the} {org.terms.whole} ليوم {getArabicDayName(dailyReportDate)} {dailyReportDate}</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 no-print">
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">🏢 الدوام الفعلي {org.terms.forThe}</span>
                            <span className="text-lg font-black text-slate-800">{dailyStats.onDuty}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2" title="يشمل ورقة العمل والمكلف بواجب وأعمال اللجنة والإجازة الزمنية">
                            <span className="text-[11px] font-bold text-slate-600">☀️ الدوام الصباحي</span>
                            <span className="text-lg font-black text-blue-600">{dailyStats.morningOnDuty}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">⏱️ مناوب صباحي (12س)</span>
                            <span className="text-lg font-black text-orange-700">{dailyStats.dayShift12h}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">🌙 مناوب مسائي (12س)</span>
                            <span className="text-lg font-black text-slate-700">{dailyStats.nightShift12h}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">🕒 مناوب 24 ساعة</span>
                            <span className="text-lg font-black text-purple-600">{dailyStats.shift24h}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">⚡ الدوام الإضافي</span>
                            <span className="text-lg font-black text-emerald-700">{dailyStats.overtimeDuty}</span>
                        </div>
                        <div className="col-span-2 sm:col-span-1 flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-100 shadow-sm px-3 py-2">
                            <span className="text-[11px] font-bold text-slate-600">🚫 غير الحاضرين</span>
                            <span className="text-lg font-black text-slate-500">{dailyStats.notPresent}</span>
                        </div>
                    </div>

                    {/* شريط أزرار الفلترة الكحلي والذهبي المجمد أسفل شريط التنقل الرئيسي تماماً.
                        موضعه من ارتفاع الشريط الحيّ (--nav-h) + 6px، لا من top-[68px] الثابتة:
                        حين صار الشريط سطرين في هذا القسم دفن ذلك الرقم 37px من اللوحة خلفه (مقيس). */}
                    <div id="dailyUnitPickerBar" className="sticky z-20 bg-[var(--surface)] text-[color:var(--ink)] p-2.5 sm:p-3.5 rounded-2xl shadow-md border border-[color:var(--border)] space-y-2 no-print my-2 sm:my-4 transition-all" style={{ top: 'calc(var(--nav-h, 62px) + 6px)' }}>
                        <div className="flex flex-wrap justify-between items-center gap-2 px-1">
                            {/* منقّل اليوم الوحيد في الشاشة: بارز في أول الشريط، ويتلوّن بالبرتقالي حين لا يكون التاريخ هو اليوم */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className={`flex flex-wrap items-center gap-1.5 border-2 rounded-xl p-1 ${isToday ? 'border-[color:var(--border-strong)]' : 'border-orange-400'}`}>
                                    <Button variant="secondary" size="sm" onClick={() => changeReportDateByDays(-1)} title="اليوم السابق"
                                        className="h-8 sm:h-9 md:h-10 whitespace-nowrap">
                                        ◀️ السابق
                                    </Button>
                                    <span className="text-[color:var(--ink)] font-black text-sm md:text-base whitespace-nowrap px-1">{getArabicDayName(dailyReportDate)}</span>
                                    <input type="date" value={dailyReportDate} onChange={(e) => setDailyReportDate(e.target.value)}
                                        className="h-8 sm:h-9 md:h-10 bg-[var(--surface)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded-lg px-1.5 sm:px-2 text-xs font-black font-mono cursor-pointer outline-none" />
                                    <Button variant="secondary" size="sm" onClick={() => changeReportDateByDays(1)} title="اليوم التالي"
                                        className="h-8 sm:h-9 md:h-10 whitespace-nowrap">
                                        التالي ▶️
                                    </Button>
                                </div>
                                {/* التاريخ غير اليوم: زر برتقالي واحد يقول ذلك ويعيد إلى اليوم، فلا يتضخّم الشريط على الهاتف */}
                                {!isToday && (
                                    <Button variant="secondary" size="sm" onClick={() => setDailyReportDate(localDateStr())} title="العودة إلى تاريخ اليوم"
                                        className="h-8 sm:h-9 md:h-10 whitespace-nowrap">
                                        {dailyReportDate < todayStr ? '⚠️ يوم سابق' : '⚠️ يوم قادم'} · 📅 العودة لليوم
                                    </Button>
                                )}
                            </div>
                            {/* بيان الوجبات العاملة لتاريخ الموقف: للعرض فقط */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <ShiftPills shifts={dailyShifts} />
                            </div>
                        </div>

                        <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-[var(--surface-muted)] scrollbar-thin">
                            {[
                                { id: 'all', name: '🏢 كافة الوحدات', count: staff.length },
                                ...org.units.map(u => ({ id: u.name, name: u.tabLabel, count: staff.filter(s => s.unit === u.name).length }))
                            ].map(u => {
                                const isActive = selectedDailyUnitTab === u.id;
                                return (
                                    <button
                                        type="button"
                                        aria-pressed={isActive}
                                        key={u.id}
                                        onClick={() => {
                                            setSelectedDailyUnitTab(u.id);
                                            // الانتقال المباشر لكشف الوحدة المختارة نفسه بدل قفزة ثابتة لأعلى الصفحة.
                                            // التأخير يمنح React فرصة إعادة الرسم أولاً ليصير عنصر الوحدة موجوداً.
                                            setTimeout(() => {
                                                if (u.id === 'all') {
                                                    window.scrollTo({ top: 340, behavior: 'smooth' });
                                                    return;
                                                }
                                                const section = document.getElementById('unitSection-' + u.id);
                                                if (!section) {
                                                    window.scrollTo({ top: 340, behavior: 'smooth' });
                                                    return;
                                                }
                                                // الإزاحة تُقاس لحظة النقر: الشريط الملتصق + لوحة الوحدات + فراغ. كانت 150 ثابتة،
                                                // واللوحة وحدها تنتهي عند 170 (68 + ارتفاعها 102) — فكان عنوان الوحدة يُدفن 20px
                                                // حتى قبل أن يصير الشريط سطرين (مقيس).
                                                const navEl = document.querySelector('nav');
                                                const pickerEl = document.getElementById('dailyUnitPickerBar');
                                                const offset = (navEl ? navEl.getBoundingClientRect().height : 62)
                                                             + (pickerEl ? pickerEl.getBoundingClientRect().height : 102) + 18;
                                                const target = section.getBoundingClientRect().top + window.scrollY - offset;
                                                window.scrollTo({ top: target > 0 ? target : 0, behavior: 'smooth' });
                                            }, 60);
                                        }}
                                        className={`py-2 px-3.5 rounded-lg font-black text-xs md:text-sm whitespace-nowrap transition-colors cursor-pointer flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)] ${
                                            isActive
                                                ? 'bg-[var(--surface-raised)] text-[color:var(--action-ink)] shadow-sm'
                                                : 'text-[color:var(--ink-2)] hover:text-[color:var(--ink)]'
                                        }`}
                                    >
                                        <span>{u.name}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-black bg-[var(--surface-muted)] ${isActive ? 'text-[color:var(--action-ink)]' : 'text-[color:var(--ink-2)]'}`}>
                                            {u.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto md:flex-wrap md:overflow-visible px-1 pb-1">
                            <span className="text-xs font-black text-[color:var(--ink-2)] whitespace-nowrap">
                                {selectedDailyUnitTab === 'all' ? `موقف ${org.terms.the} ${org.terms.whole}:` : `موقف ${selectedDailyUnitTab}:`}
                            </span>
                            <DailyCountChips counts={dailyUnitCounts[selectedDailyUnitTab]} terms={org.terms} />
                        </div>
                    </div>

                    {/* البحث من شريط الشاشات يُبقي صفوف المطابقين وحدها */}
                    {searchActive && (() => {
                        // يُحسب مما تعرضه القائمة أدناه فعلاً: الوحدات الست الثابتة وحدها
                        const DAILY_UNITS = unitNames(org);
                        const shown = staff.filter(s => DAILY_UNITS.includes(s.unit) && matchesStaffSearch(s, periodSearchQuery)
                            && !isLongOrMaternityLeave(getEmployeeDailyStatus(s, dailyReportDate))).length;
                        return (
                            <div className="no-print bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-xs md:text-sm font-bold">
                                <span>🔍 {shown > 0 ? `يُعرض ${shown} موظف يطابق «${periodSearchQuery.trim()}» من كل الوحدات` : `لا يوجد في الموقف اليومي من يطابق «${periodSearchQuery.trim()}»`}</span>
                                <Button variant="secondary" size="sm" onClick={() => setPeriodSearchQuery('')}>
                                    ✕ مسح البحث
                                </Button>
                            </div>
                        );
                    })()}

                    {/* كشوفات الموظفين مجمعة حسب الوحدات */}
                    <div className="space-y-6">
                        {unitNames(org).map(unitName => {
                             // البحث يشمل كل الوحدات مهما كان التبويب المختار (حقله فوق التبويبات)
                             if (!searchActive && selectedDailyUnitTab !== 'all' && selectedDailyUnitTab !== unitName) return null;
                            const unitStaff = staff.filter(s => s.unit === unitName);
                            if (unitStaff.length === 0) return null;
                            
                            const unitDailyStaff = unitStaff.filter(s => {
                                if (!matchesStaffSearch(s, periodSearchQuery)) return false;
                                const status = getEmployeeDailyStatus(s, dailyReportDate);
                                if (isLongOrMaternityLeave(status)) return false;
                                return true;
                            });
                             if (unitDailyStaff.length === 0) return null;
                             // نفس دالة ترتيب "الوحدات والموقف" — معيار واحد موحَّد في كل شاشات الوحدات:
                             // أولويات عامة، ثم مسؤولو الوحدة، ثم الهرمية الوظيفية، والعقود تُحسَب دائماً
                             // أدنى رتبة (mainCategory=100) فتنتهي في آخر كل قائمة وحدة تلقائياً
                             const sortedStaff = sortByJobTitleHierarchy(unitDailyStaff, unitName);
                            
                            return (
                                <div key={unitName} id={'unitSection-' + unitName} className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
                                    <div className="bg-slate-50/90 px-4 md:px-5 py-3 border-b border-slate-100 flex flex-wrap justify-between items-center gap-2">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="font-black text-slate-800 text-sm md:text-base flex items-center gap-2">
                                                <span>📍</span>
                                                <span>{unitName}</span>
                                            </h3>
                                            <span className="bg-slate-200 text-slate-700 font-black px-2.5 py-0.5 rounded-full text-xs">
                                                {unitStaff.length} موظف
                                            </span>
                                            <DailyCountChips counts={dailyUnitCounts[unitName]} terms={org.terms} />
                                        </div>

                                        {/* أزرار الإجراء السريع الجماعي لموقع / وحدة الدوام */}
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => setUnitBulkStatus(unitName, 'تعذر حضور')}
                                                title={`تسليط تعذر حضور لموظفي الصباحي فقط في (${unitName}) لهذا اليوم بضغطة واحدة`}
                                            >
                                                <span>🚧</span>
                                                <span>تسليط تعذر حضور (للصباحي)</span>
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setUnitBulkStatus(unitName, 'default')}
                                                title={`استعادة الموقف الطبيعي الافتراضي لكافة منتسبي (${unitName}) لهذا اليوم`}
                                            >
                                                <span>🔄</span>
                                                <span>استعادة الافتراضي</span>
                                            </Button>
                                        </div>
                                    </div>
                                    
                                    <div className="overflow-x-auto w-full">
                                        <table className="w-full text-right border-collapse text-sm md:text-base">
                                            <thead>
                                                <tr className="bg-slate-100/70 text-slate-700 border-b border-slate-200">
                                                    <th className="px-4 py-4 font-black text-slate-600 w-14 text-center text-sm md:text-base">ت</th>
                                                    <th className="px-5 py-4 font-black text-slate-900 w-2/5 text-right text-sm md:text-base">الاسم الثلاثي</th>
                                                    <th className="px-4 py-4 font-black text-slate-700 w-1/4 text-center text-sm md:text-base">طبيعة الدوام</th>
                                                    <th className="px-4 py-4 font-black text-slate-800 w-1/3 text-center text-sm md:text-base">الموقف اليومي</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedStaff.map((emp, idx) => {
                                                    const status = getEmployeeDailyStatus(emp, dailyReportDate);
                                                    const isOverride = dailyStatusOverrides[dailyReportDate] && dailyStatusOverrides[dailyReportDate][emp.id];
                                                    const missingFields = getMissingFields(emp);
                                                    // طبيعة العمل بتاريخ الموقف لا بتاريخ اليوم (emp هنا من staffToday)
                                                    const dayWork = workOn(emp, dailyReportDate).workType;
                                                    
                                                    let statusBadgeColor = 'bg-slate-100 text-slate-700 border-slate-200';
                                                    if (status === 'دوام صباحي') statusBadgeColor = 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100';
                                                    else if (status === 'دوام صباحي (12 ساعة)') statusBadgeColor = 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100';
                                                    else if (status === 'دوام مسائي (12 ساعة)') statusBadgeColor = 'bg-indigo-900 text-indigo-100 border-indigo-900 hover:bg-indigo-800';
                                                    else if (status === 'دوام 24 ساعة') statusBadgeColor = 'bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-200';
                                                    // الزمنية أزرق وورقة العمل برتقالي (طلب أسامة 2026-12-09)، قبل فحص «إجازة» و«استراحة»
                                                    else if (isHourlyLeaveStatus(status)) statusBadgeColor = 'bg-blue-600 text-white border-blue-600 font-bold'; // داكن ليتميز عن «دوام صباحي» الأزرق الفاتح (Antigravity)
                                                    else if (status === 'ورقة عمل') statusBadgeColor = 'bg-orange-50 text-orange-800 border-orange-200 font-bold';
                                                    else if (status.includes('استراحة')) statusBadgeColor = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
                                                    else if (status.includes('إجازة') || status.includes('مرضية')) statusBadgeColor = 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100';
                                                    else if (status.includes('إضافي')) statusBadgeColor = 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 font-bold';
                                                    else if (status === 'مكلف بواجب') statusBadgeColor = 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100 font-bold';
                                                    else if (status === 'أعمال لجنة') statusBadgeColor = 'bg-cyan-50 text-cyan-800 border-cyan-300 hover:bg-cyan-100 font-bold';
                                                    else if (status.includes('تعذر') || status.includes('توقف موقع')) statusBadgeColor = 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200 font-bold';
                                                    else if (isCourseLikeStatus(status)) statusBadgeColor = 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';
                                                    else if (status === 'غياب') statusBadgeColor = 'bg-red-600 text-white border-red-600 hover:bg-red-700';
                                                    else if (status === 'سحب يد') statusBadgeColor = 'bg-red-800 text-white border-red-800 hover:bg-red-900';
                                                    
                                                    // تمييز الصف المعدَّل موقفه لهذا اليوم: خلفية خفيفة وشريط سميك على الخلية الأولى بعائلة لون الموقف نفسها
                                                    // (بترتيب سلسلة statusBadgeColor). أصناف كاملة حرفية لأن Tailwind يمسح النص؛ وكل خلفية جديدة لها قاعدة ليلية في القالبين
                                                    let rowTone = 'bg-slate-100/70 border-r-slate-400';
                                                    if (status === 'دوام صباحي') rowTone = 'bg-blue-50/70 border-r-blue-400';
                                                    else if (status === 'دوام صباحي (12 ساعة)') rowTone = 'bg-amber-50/70 border-r-amber-400';
                                                    else if (status === 'دوام مسائي (12 ساعة)') rowTone = 'bg-indigo-50/70 border-r-indigo-700';
                                                    else if (status === 'دوام 24 ساعة') rowTone = 'bg-purple-50/70 border-r-purple-500';
                                                    else if (isHourlyLeaveStatus(status)) rowTone = 'bg-blue-50/70 border-r-blue-600';
                                                    else if (status === 'ورقة عمل') rowTone = 'bg-orange-50/70 border-r-orange-500';
                                                    else if (status.includes('استراحة')) rowTone = 'bg-slate-100/70 border-r-slate-400';
                                                    else if (status.includes('إجازة') || status.includes('مرضية')) rowTone = 'bg-rose-50/70 border-r-rose-500';
                                                    else if (status.includes('إضافي')) rowTone = 'bg-emerald-50/70 border-r-emerald-500';
                                                    else if (status === 'مكلف بواجب') rowTone = 'bg-sky-50/70 border-r-sky-500';
                                                    else if (status === 'أعمال لجنة') rowTone = 'bg-cyan-50/70 border-r-cyan-500';
                                                    else if (status.includes('تعذر') || status.includes('توقف موقع')) rowTone = 'bg-amber-100/70 border-r-amber-500';
                                                    else if (isCourseLikeStatus(status)) rowTone = 'bg-indigo-50/70 border-r-indigo-500';
                                                    else if (status === 'غياب') rowTone = 'bg-red-50/70 border-r-red-600';
                                                    else if (status === 'سحب يد') rowTone = 'bg-red-100/70 border-r-red-700';

                                                    // يوم الاستراحة المثبَّتة بقاعدة لا بتعديل يومي: يُعرض في القائمة ليبقى «الافتراضي» قابلاً للاختيار (إلغاء التثبيت)
                                                    const fixedRest = !isOverride && status === SPECIAL_NEEDS_REST && isFixedRestDay(emp, dailyReportDate);
                                                    // إذن الخروج المبكر الثابت (حضانة أو رعاية): يُعرض اسمه في القائمة ليبقى «الافتراضي» قابلاً للاختيار (إلغاء التثبيت)
                                                    const earlyKindToday = (!isOverride && (status === 'دوام صباحي' || status === 'حضور فعلي')) ? EARLY_LEAVE_KINDS.find(k => k.isOn(emp, dailyReportDate)) : null;
                                                    // لون الاسم يميّز المجاز اعتيادياً (أحمر) وصاحب الزمنية (أزرق) والخارج بورقة عمل (برتقالي)، بخلفية خفيفة
                                                    // لأن لون الأسماء الافتراضي نيلي قريب من الأزرق (طلب أسامة 2026-12-09)
                                                    const nameTone = status === 'إجازة اعتيادية' ? 'text-rose-700 bg-rose-50 px-1.5'
                                                        : isHourlyLeaveStatus(status) ? 'text-blue-700 bg-blue-100 px-1.5'
                                                        : status === 'ورقة عمل' ? 'text-orange-700 bg-orange-50 px-1.5'
                                                        : 'text-[color:var(--action-ink)]';
                                                    const selectValue = isOverride ? ((status.includes('تعذر') || status.includes('توقف موقع')) ? 'تعذر حضور' : status) : (fixedRest ? SPECIAL_NEEDS_REST : (earlyKindToday ? earlyKindToday.option : 'default'));

                                                    return (
                                                        <tr key={emp.id} data-search-hit={searchActive ? '' : undefined} className={`border-b border-slate-100 transition items-center ${isOverride ? `${rowTone.split(' ')[0]}` : 'hover:bg-slate-50/70'}`}>
                                                            <td className={`px-4 py-3.5 text-center text-slate-500 font-extrabold w-14 text-sm md:text-base border-r-4 ${isOverride ? rowTone.split(' ')[1] : 'border-r-transparent'}`}>{idx + 1}</td>
                                                            <td className="px-5 py-3.5 font-bold text-slate-900 w-2/5">
                                                                <div className="flex flex-col gap-0.5">
                                                                    <button type="button" onClick={() => openEditModal(emp)} className={`font-black ${nameTone} self-start hover:underline cursor-pointer text-right rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)] text-base md:text-lg`}>
                                                                        {getTripleName(emp.name)}
                                                                    </button>
                                                                    {missingFields.length > 0 && (
                                                                        <span className="text-[10px] text-red-600 font-bold self-start bg-red-50 border border-red-100 px-1.5 py-0.5 rounded-md">
                                                                            ⚠️ نواقص: {missingFields.join('، ')}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3.5 text-center font-bold text-slate-600 w-1/4">
                                                                <span className={`inline-block px-4 py-1.5 rounded-xl text-xs md:text-sm font-black ${
                                                                    dayWork === 'مناوب' ? 'bg-purple-50 text-purple-700 border border-purple-200 shadow-sm' : 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm'
                                                                }`}>
                                                                    {dayWork}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3.5 text-center w-1/3">
                                                                <select 
                                                                    value={selectValue}
                                                                    aria-label={`الموقف اليومي — ${getTripleName(emp.name)}`}
                                                                    onPointerDown={() => { selectPointerUsed = true; }}
                                                                    onKeyDown={() => { selectPointerUsed = false; }}
                                                                    onChange={(e) => { setEmployeeDailyStatusOverride(emp.id, dailyReportDate, e.target.value); if (selectPointerUsed) refocusMainSearch(); }}
                                                                    className={`w-full text-xs md:text-sm font-black rounded-xl px-3.5 py-2.5 border shadow-sm outline-none cursor-pointer transition-all ${statusBadgeColor}`}
                                                                >
                                                                    <option value="default" className="bg-white text-slate-800 font-bold">
                                                                        ⚙️ الافتراضي ({getEmployeeDefaultNaturalStatus(emp, dailyReportDate)})
                                                                    </option>
                                                                    {isOverride && !knownStatusValues.has(selectValue) && (
                                                                        <option value={selectValue} className="bg-white text-slate-800 font-bold">{selectValue}</option>
                                                                    )}
                                                                    {statusGroups.map(group => (
                                                                        <optgroup key={group.label} label={group.label} className="bg-white text-slate-500">
                                                                            {group.options.map(opt => (
                                                                                <option key={opt.value} value={opt.value} className={opt.className}>{opt.label}</option>
                                                                            ))}
                                                                        </optgroup>
                                                                    ))}
                                                                </select>
                                                                <div role="group" aria-label={`حالات سريعة — ${getTripleName(emp.name)}`} className="mt-1.5 flex flex-wrap justify-center gap-1">
                                                                    {QUICK_DAILY_STATUSES.map(q => {
                                                                        const active = status === q.value;
                                                                        // الضغط على الزر المفعَّل لا يعيد الافتراضي (القائمة لذلك)، والزمنية وورقة العمل
                                                                        // يفتح نافذة توقيتها للتعديل. والحالة الآتية من فترة مؤرَّخة لا تُكرَّر تعديلاً لليوم
                                                                        const reopensTiming = q.value === 'إجازة زمنية' || q.value === 'ورقة عمل';
                                                                        const inert = active && !(isOverride && reopensTiming);
                                                                        return (
                                                                            <button
                                                                                key={q.value}
                                                                                type="button"
                                                                                aria-pressed={active}
                                                                                aria-disabled={inert}
                                                                                aria-label={`${active && reopensTiming && isOverride ? `تعديل توقيت ${q.value}` : q.value} — ${getTripleName(emp.name)}`}
                                                                                onClick={(e) => {
                                                                                    if (inert) return;
                                                                                    setEmployeeDailyStatusOverride(emp.id, dailyReportDate, q.value);
                                                                                    if (e.detail > 0) refocusMainSearch();
                                                                                }}
                                                                                title={active ? (reopensTiming && isOverride ? `تعديل توقيت ${q.value}` : `الموقف الحالي: ${q.value}`) : `تسجيل ${q.value} لهذا اليوم`}
                                                                                className={`px-2 py-1 rounded-lg border text-[11px] md:text-xs font-black whitespace-nowrap transition ${inert ? 'cursor-default' : 'cursor-pointer active:scale-95'} ${active ? (inert ? statusBadgeColor.replace(/\bhover:\S+/g, '') : statusBadgeColor) : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                                                                            >
                                                                                {q.label}
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : unitsSubView === 'periodReport' ? (
                <div className="space-y-6 animate-fadeIn">
                    {/* شريط العنوان والتقرير الشامل للفترة */}
                    <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden">
                        <div className="px-6 pt-6">
                        <PageHeader
                            accent="teal"
                            icon="chart-column"
                            title="محرك تقارير موقف الحضور والدوام للفترة المحددة"
                            description="حدد الفترة الزمنية واضغط على استخراج الموقف لمعاينة وسجل إجازات ودورات وغياب ودواير المنتسبين للفترة"
                            actions={
                                <Button
                                    variant="primary"
                                    onClick={exportPeriodReportExcel}
                                    className="flex-1 md:flex-initial"
                                >
                                    <span>📊</span>
                                    <span>معاينة وتصدير تقرير الفترة</span>
                                </Button>
                            }
                        />
                        </div>

                        {/* شريط التحكم بالفترة والفلترة */}
                        <div className="p-6 bg-slate-50/70 border-b border-slate-200 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                {/* من تاريخ */}
                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="block text-xs font-black text-slate-700">📅 من تاريخ:</label>
                                    <div className="relative bg-white border-2 border-slate-300 rounded-xl px-3 py-2 shadow-sm focus-within:border-indigo-500 flex items-center gap-2">
                                        <span className="text-slate-400 text-base">🗓️</span>
                                        <input 
                                            type="date"
                                            value={periodStartDate}
                                            onChange={(e) => setPeriodStartDate(e.target.value)}
                                            className="w-full outline-none font-black text-slate-800 text-sm bg-transparent cursor-pointer font-mono"
                                        />
                                    </div>
                                </div>

                                {/* إلى تاريخ */}
                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="block text-xs font-black text-slate-700">📅 إلى تاريخ:</label>
                                    <div className="relative bg-white border-2 border-slate-300 rounded-xl px-3 py-2 shadow-sm focus-within:border-indigo-500 flex items-center gap-2">
                                        <span className="text-slate-400 text-base">🏁</span>
                                        <input 
                                            type="date"
                                            value={periodEndDate}
                                            onChange={(e) => setPeriodEndDate(e.target.value)}
                                            className="w-full outline-none font-black text-slate-800 text-sm bg-transparent cursor-pointer font-mono"
                                        />
                                    </div>
                                </div>

                                {/* فلتر الوحدة */}
                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="block text-xs font-black text-slate-700">📍 فلترة حسب الوحدة:</label>
                                    <select
                                        value={periodUnitFilter}
                                        onChange={(e) => setPeriodUnitFilter(e.target.value)}
                                        className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 shadow-sm font-bold text-slate-800 text-xs md:text-sm outline-none cursor-pointer focus:border-indigo-500"
                                    >
                                        <option value="all">🏢 جميع الوحدات</option>
                                        {unitNames(org).map(u => (
                                            <option key={u} value={u}>📍 {u}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* فلتر طبيعة الدوام — أيام الدوام تُحتسب لكل موظف حسب نمطه (صباحي أو دورة مناوبة) */}
                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="block text-xs font-black text-slate-700">⏰ طبيعة الدوام:</label>
                                    <select
                                        value={periodWorkTypeFilter}
                                        onChange={(e) => setPeriodWorkTypeFilter(e.target.value)}
                                        className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 shadow-sm font-bold text-slate-800 text-xs md:text-sm outline-none cursor-pointer focus:border-indigo-500"
                                    >
                                        <option value="all">👥 الكل</option>
                                        <option value="صباحي">☀️ الصباحي</option>
                                        <option value="مناوب">🔄 المناوبين</option>
                                    </select>
                                </div>

                            </div>

                            {/* أزرار الفترات السريعة */}
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60">
                                <span className="text-xs font-bold text-slate-500 ml-2">⚡ اختصارات سريعة للفترة:</span>
                                <Button variant="secondary" size="sm" onClick={() => setPeriodPreset('currentMonth')}>
                                    🗓️ الشهر الحالي
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => setPeriodPreset('prevMonth')}>
                                    📅 الشهر الماضي
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => setPeriodPreset('last7')}>
                                    ⏩ آخر 7 أيام
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => setPeriodPreset('last30')}>
                                    ⏪ آخر 30 يوماً
                                </Button>
                            </div>
                        </div>

                        {/* بطاقات الملخص التجميعي للفترة */}
                        <div className="p-4 bg-slate-50/60 border-b border-slate-200 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex items-center justify-between gap-3">
                                    <div>
                                        <div className="text-[11px] font-black text-slate-500">👥 الموظفون المشمولون بالتقرير:</div>
                                        <div className="text-2xl font-black text-slate-900 mt-1">{periodReportData.summary.totalStaff} منتسب</div>
                                        <div className="text-[10px] font-bold text-slate-400 mt-0.5">
                                            {(periodUnitFilter === 'all' && periodWorkTypeFilter === 'all' && !periodSearchQuery.trim())
                                                ? `يشمل جميع كادر ${org.terms.the} المعتمد بالكامل`
                                                : `مُصفّى: ${[periodUnitFilter !== 'all' ? periodUnitFilter : null, periodWorkTypeFilter !== 'all' ? (periodWorkTypeFilter === 'صباحي' ? 'الملاك الصباحي' : 'الملاك المناوب') : null, periodSearchQuery.trim() ? 'بحث بالاسم/الرقم' : null].filter(Boolean).join(' — ')}`}
                                        </div>
                                    </div>
                                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl font-bold flex-shrink-0">
                                        👥
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex items-center justify-between gap-3">
                                    <div>
                                        <div className="text-[11px] font-black text-slate-500">📅 أيام الفترة المحددة بالتقرير:</div>
                                        <div className="text-2xl font-black text-indigo-600 mt-1">{periodReportData.summary.totalDaysCount} يوم</div>
                                        <div className="text-[10px] font-mono font-bold text-indigo-500 mt-0.5">من {periodStartDate} إلى {periodEndDate}</div>
                                    </div>
                                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-2xl font-bold flex-shrink-0">
                                        🗓️
                                    </div>
                                </div>
                            </div>

                            <div className="bg-amber-50/90 border border-amber-200/80 rounded-xl px-4 py-2 text-xs font-bold text-amber-950 flex items-center gap-2 shadow-xs">
                                <span className="text-base flex-shrink-0">💡</span>
                                <span>تنبيه ذكي: يتم حساب <strong>أيام الحضور</strong> والإحصائيات التراكمية تلقائياً من بداية الفترة وتزداد يوماً بعد يوم للأيام المنقضية حتى تاريخ اليوم الحالي.</span>
                            </div>
                        </div>
                    </div>

                    {/* جدول موقف المنتسبين التفصيلي للفترة */}
                    <div className="bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 bg-slate-100/80 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                            <h3 className="font-black text-slate-800 text-sm md:text-base flex items-center gap-2">
                                <span>📋</span>
                                <span>سجل حضور وإجازات المنتسبين للفترة من ({periodStartDate}) إلى ({periodEndDate})</span>
                            </h3>
                            <div className="flex flex-wrap items-center gap-2">
                                {/* مبدّل العرض: إجمالي لكل موظف، أو استمارة ضبط الوقت لشهر كامل */}
                                <div className="no-print">
                                    <Segmented ariaLabel="طريقة العرض" value={periodView} options={[{ value: 'summary', icon: '📊', label: 'إجمالي' }, { value: 'timeForm', icon: '📋', label: 'استمارة ضبط الوقت' }]} onChange={v => v === 'summary' ? setPeriodView('summary') : showTimeForm()} />
                                </div>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setShowSquadSchedule(true)}
                                    disabled={periodReportData.datesList.length === 0}
                                    className="no-print"
                                    title="جدول الوجبات المستلمة لكل يوم في الفترة وفق دورة المناوبة، بغض النظر عن الإجازات"
                                >
                                    🔄 توزيع الوجبات
                                </Button>
                                <span className="bg-indigo-100 text-indigo-800 font-extrabold px-3 py-1 rounded-full text-xs">
                                    {periodReportData.employees.length} منتسب
                                </span>
                            </div>
                        </div>

                        {periodView === 'timeForm' ? (
                            <TimeFormView ctx={{ org, printTimeForm, exportTimeFormExcel, timeFormData, timeFormKind, setTimeFormKind, selectTimeFormMonth, timeFormCodeEdits, setShowCodesGuide }} />
                        ) : (
                        <div className="overflow-x-auto w-full">
                            <table className="w-full text-right border-collapse text-xs md:text-sm">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-200 font-black text-[12px]">
                                        <th className="px-3 py-3.5 text-center w-10">ت</th>
                                        <th className="px-4 py-3.5 text-right">الاسم الكامل</th>
                                        <th className="px-3 py-3.5 text-center">الرقم الوظيفي</th>
                                        <th className="px-3 py-3.5 text-center">طبيعة الدوام</th>
                                        <th className="px-3 py-3.5 text-center text-emerald-700 bg-emerald-50/50">أيام الحضور</th>
                                        <th className="px-3 py-3.5 text-center text-emerald-800 bg-emerald-100/40">دوام إضافي</th>
                                        <th className="px-3 py-3.5 text-center text-amber-900 bg-amber-100/70 font-black">ساعات الإضافي ⚡</th>
                                        <th className="px-3 py-3.5 text-center text-rose-700">إجازات</th>
                                        <th className="px-3 py-3.5 text-center text-purple-700">دورات</th>
                                        <th className="px-3 py-3.5 text-center text-indigo-700">إيفادات</th>
                                        <th className="px-3 py-3.5 text-center text-teal-700">خارج {org.terms.the}</th>
                                        <th className="px-3 py-3.5 text-center text-red-700">غياب</th>
                                        <th className="px-3 py-3.5 text-center">سجل الأيام</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {periodReportData.employees.length === 0 ? (
                                        <tr>
                                            <td colSpan="13" className="px-4 py-8 text-center text-slate-500 font-bold">
                                                🚫 لا توجد نتائج مطابقة لخيارات الفلترة المحددة.
                                            </td>
                                        </tr>
                                    ) : (
                                        periodReportRows.map((item, idx) => {
                                            const emp = item.employee;
                                            const isExpanded = expandedEmpPeriod === emp.id;
                                            return (
                                                <React.Fragment key={emp.id}>
                                                    <tr data-search-hit={periodSearchQuery.trim() ? '' : undefined} className={`border-b border-slate-100 hover:bg-indigo-50/40 transition ${isExpanded ? 'bg-indigo-50/60' : ''}`}>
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
                                                                <span className="text-slate-400 font-bold">0</span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3 text-center font-black text-rose-700">{item.leaves > 0 ? `${item.leaves} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-purple-700">{item.courses > 0 ? `${item.courses} يوم` : '0'}</td>
                                                        <td className="px-3 py-3 text-center font-black text-indigo-700">{item.deputations > 0 ? `${item.deputations} يوم` : '0'}</td>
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
                        </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className={`space-y-4 ${nominatePeriod ? 'pb-56 sm:pb-44' : ''}`}>
            {/* ترشيح المناوبين: دورات قائمة وسلة الترشيح */}
            {(nominationCycles.length > 0 || nominatePeriod) && (
                <div className="space-y-2 no-print">
                    {nominationCycles.map(c => (
                        <div key={c.start + '|' + c.until} className="p-3 bg-amber-50 border-2 border-amber-400 rounded-xl text-xs font-black text-amber-900 flex flex-wrap items-center justify-between gap-2">
                            <span>🎯 ترشيح المناوبين: {c.ids.length} مرشحاً للفترة من {c.start} إلى {c.until || '—'}</span>
                            <span className="flex flex-wrap gap-2">
                                {/* العودة إلى الترشيح بتاريخي الدورة نفسها بلا إدخالهما ثانية (دورة لم تبدأ بعد وذات نهاية) */}
                                {!nominatePeriod && c.until && c.start >= todayStr && (
                                    <Button variant="secondary" size="sm" onClick={() => { setNominateBasket([]); setNominatePeriod({ start: c.start, until: c.until }); }}>➕ ترشيح آخرين لهذه الفترة</Button>
                                )}
                                {/* دورة لا يعرضها تنبيه «توزيع وقرارات» (أبعد من أسبوع): زر لفتح نافذة التوزيع مبكراً */}
                                {!pendingNomCycles.some(p => p.start === c.start && p.until === c.until) && (
                                    <Button variant="secondary" size="sm" onClick={() => setShiftAssignmentKey(c.start + '|' + c.until)}>🧩 توزيع الوجبات الآن</Button>
                                )}
                                <Button variant="secondary" size="sm" onClick={() => setNominateModal({ mode: 'edit', start: c.start, until: c.until })}>✏️ تعديل التاريخين</Button>
                                <Button variant="ghost" size="sm" onClick={() => cancelNominationCycle(c.start, c.until)}>🗑️ إلغاء الجميع</Button>
                            </span>
                        </div>
                    ))}
                    {nominatePeriod && (
                        // شريط ثابت أسفل الشاشة طوال وضع الترشيح: الفترة معتمدة مسبقاً والصفوف تختار الأشخاص فقط
                        <div className="fixed bottom-4 [.net-bar-on_&]:bottom-44 sm:[.net-bar-on_&]:bottom-32 inset-x-3 z-40 flex justify-center pointer-events-none no-print">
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
                                <span className="flex gap-2">
                                    <Button variant="primary" size="sm" onClick={() => setNominateModal({ mode: 'new' })} disabled={nominateBasket.length === 0}
                                        className={nominateBasket.length > 0 ? 'whitespace-nowrap ring-2 ring-[color:var(--danger)]' : 'whitespace-nowrap'}>✓ مراجعة وحفظ</Button>
                                    <Button variant="secondary" size="sm" className="whitespace-nowrap" onClick={() => {
                                        if (nominateBasket.length > 0 && !confirm('إلغاء الترشيح؟ ستُمسح اختياراتك غير المحفوظة (' + nominateBasket.length + ')، وما حُفظ سابقاً يبقى.')) return;
                                        setNominateBasket([]); setNominatePeriod(null);
                                    }}>{nominateBasket.length === 0 ? 'خروج من وضع الترشيح' : '✕ إلغاء الترشيح'}</Button>
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}
            {/* سلة العمل الإضافي (بطاقة محايدة): إعدادات الاختيار من الوحدات — شهر العمل الإضافي (شهري) وفترة ترشيح المناوبين (3 أو 6 أشهر) */}
                <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl p-4 mb-6 flex flex-wrap gap-4 items-center justify-between no-print animate-fadeIn">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-[var(--surface-muted)] flex items-center justify-center text-3xl flex-shrink-0">🛒</div>
                        <div>
                            <h4 className="font-bold text-sm text-[color:var(--ink)]">سلة العمل الإضافي الموحدة {org.terms.forThe}</h4>
                            <p className="text-xs text-[color:var(--ink-2)] mt-0.5">
                                {overtimeIds.length > 0
                                    ? `قمت بتحديد (${overtimeIds.length}) موظف لكشف الساعات الإضافية لشهر ${overtimeMonthLabel} الموحد ${org.terms.forThe}.`
                                    : `لم تحدد أحداً لشهر ${overtimeMonthLabel} بعد: اضغط «➕ إضافة» أمام الموظف في الوحدات.`}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-[var(--surface-muted)] text-[color:var(--ink)] px-3 py-1.5 rounded-lg text-xs font-bold" title="الشهر المختار هو كشف العمل الإضافي المعروض وعنوانه">
                            <span>📅 العمل الإضافي:</span>
                            <MonthPicker
                                value={overtimeMonthKey}
                                onChange={setOvertimeListMonth}
                                ariaLabel="شهر كشف العمل الإضافي"
                                title="الشهر المختار هو كشف العمل الإضافي المعروض وعنوانه"
                                className="bg-[var(--surface)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded px-1.5 py-0.5 font-black outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--action)]"
                            />
                        </div>
                        {nominatePeriod ? (
                            <Button variant="secondary" size="sm" onClick={() => setNominateModal({ mode: 'period', start: nominatePeriod.start, until: nominatePeriod.until })}
                                title="تغيير فترة ترشيح المناوبين">
                                <span>🎯 المناوبون:</span>
                                <span className="bg-[var(--surface-muted)] text-[color:var(--ink)] rounded px-1.5 py-0.5 font-mono font-black">{nominatePeriod.start} ← {nominatePeriod.until}</span>
                                <span>✏️</span>
                            </Button>
                        ) : (
                            <Button variant="secondary" size="sm" onClick={() => setNominateModal({ mode: 'period' })}>🎯 ترشيح المناوبين</Button>
                        )}
                        {printOptionsCount > 0 && (
                            <div className="relative" ref={printMenuRef}>
                                <Button variant="secondary" size="sm" onClick={() => setPrintMenuOpen(o => !o)} aria-haspopup="menu" aria-expanded={printMenuOpen}>
                                    🖨️ معاينة وطباعة الكشوف
                                </Button>
                                {printMenuOpen && (
                                    <div role="menu" className="absolute top-full right-0 mt-1 z-50 min-w-[16rem] bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-right">
                                        {overtimeIds.length > 0 && (
                                            <button type="button" role="menuitem" onClick={() => { setPrintMenuOpen(false); openOvertimePreview(); }}
                                                className="w-full text-right px-3 py-2 text-xs font-bold text-[color:var(--ink)] hover:bg-[var(--surface-muted)] transition cursor-pointer">⏱️ كشف العمل الإضافي ({overtimeIds.length})</button>
                                        )}
                                        {nominateBasket.length > 0 && (
                                            <button type="button" role="menuitem" onClick={() => { setPrintMenuOpen(false); openNomineesPreview(nominateBasket, `كشف المرشحين للمناوبة من ${nominatePeriod ? nominatePeriod.start : '—'} إلى ${nominatePeriod ? nominatePeriod.until : '—'} ل${org.section}`); }}
                                                className="w-full text-right px-3 py-2 text-xs font-bold text-[color:var(--ink)] hover:bg-[var(--surface-muted)] transition cursor-pointer">🎯 المرشحون المختارون الآن ({nominateBasket.length})</button>
                                        )}
                                        {nominationCycles.map(c => (
                                            <button key={c.start + '|' + c.until} type="button" role="menuitem" onClick={() => { setPrintMenuOpen(false); openNomineesPreview(c.ids, `كشف المرشحين للمناوبة من ${c.start} إلى ${c.until || '—'} ل${org.section}`); }}
                                                className="w-full text-right px-3 py-2 text-xs font-bold text-[color:var(--ink)] hover:bg-[var(--surface-muted)] transition cursor-pointer">🎯 مرشحو الفترة {c.start} ← {c.until || '—'} ({c.ids.length})</button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        {overtimeIds.length === 0 && prevOvertimeEligible.length > 0 && (
                            <Button variant="secondary" size="sm" onClick={copyPrevOvertime} title={`نسخ كشف ${prevOvertimeLabel} إلى كشف ${overtimeMonthLabel} (من هو مناوب لا يُنسخ)`}>
                                📋 نسخ كشف {prevOvertimeLabel} ({prevOvertimeEligible.length})
                            </Button>
                        )}
                        {overtimeIds.length > 0 && (<>
                        <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                                if (confirm(`❓ هل أنت متأكد من إفراغ كشف العمل الإضافي لشهر ${overtimeMonthLabel} وتصفير قائمته؟ (كشوف الأشهر الأخرى لا تتأثر)`)) {
                                    setOvertimeIds([]);
                                }
                            }}
                        >
                            🗑️ تصفير السلة
                        </Button>
                        </>)}
                    </div>
                </div>
            {searchActive ? (
                // نتائج البحث من كل الوحدات، بترتيب الوحدات ثم الهرمية كما في ملاك كل وحدة
                (() => {
                    const UNIT_ORDER = unitNames(org);
                    const units = [...UNIT_ORDER, ...[...new Set(staff.map(s => s.unit).filter(u => u && !UNIT_ORDER.includes(u)))]];
                    const results = units.flatMap(u => sortByJobTitleHierarchy(staff.filter(s => s.unit === u && matchesStaffSearch(s, periodSearchQuery)), u));
                    return (
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="px-6 pt-6">
                                <PageHeader accent="teal" icon="building-2" title="نتائج البحث في كل الوحدات"
                                    description={`${results.length} موظف يطابق «${periodSearchQuery.trim()}» — امسح البحث للعودة إلى الوحدات`} />
                            </div>
                            <div className="p-6">
                                {results.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">ت</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الرقم الوظيفي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الاسم</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">العنوان الوظيفي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الوحدة</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700 w-32 no-print">العمل الإضافي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-amber-800 w-32 no-print">ترشيح للمناوبة</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {results.map((s, i) => (
                                                    <tr key={s.id} data-search-hit="" className={`border-b hover:bg-gray-50 transition ${overtimeIds.includes(s.id) ? 'bg-emerald-100' : (s.workType === 'مناوب' ? 'bg-indigo-50' : '')}`}>
                                                        <td className="px-4 py-3 text-gray-600">{i + 1}</td>
                                                        <td className="px-4 py-3 font-mono text-blue-600 font-semibold">{s.jobNumber}</td>
                                                        <td className="px-4 py-3">
                                                            <button type="button" onClick={() => openEditModal(s)} className="font-bold text-[color:var(--action-ink)] hover:underline cursor-pointer text-right rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]">
                                                                {s.name}
                                                            </button>
                                                        </td>
                                                        <td className="px-4 py-3 text-gray-700">{s.jobTitle}</td>
                                                        <td className="px-4 py-3 text-gray-700 font-bold">{s.unit || '—'}</td>
                                                        <td className="px-4 py-3 no-print">{renderOvertimeControl(s)}</td>
                                                        <td className="px-4 py-3 no-print">{renderNominateControl(s)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="p-12 text-center text-gray-500">
                                        <div className="text-6xl mb-4">🔍</div>
                                        <p className="text-xl font-bold">لا يوجد موظف بهذا الاسم أو الرقم</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()
            ) : !selectedUnit ? (
                // عرض الملصقات
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                    <div className="px-6 pt-6">
                    <PageHeader accent="teal" icon="building-2" title="الوحدات الإدارية" description="اختر وحدة لعرض موظفيها" />
                    </div>

                    <div className="p-8">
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
                                            <div className="mt-1">صباحي: {unitStaff.filter(s => s.workType === 'صباحي').length} • مناوب: {unitStaff.filter(s => s.workType === 'مناوب').length}{unitStaff.filter(s => pendingNomPoint(s)).length > 0 && ` • مرشحون: ${unitStaff.filter(s => pendingNomPoint(s)).length}`}</div>
                                            {unitStaff.filter(s => overtimeIds.includes(s.id)).length > 0 && (
                                                <div className="mt-2 font-bold text-xs bg-[var(--surface-muted)] text-[color:var(--ink)] rounded px-2.5 py-1 inline-block">
                                                    🛒 مشمولو الإضافي: {unitStaff.filter(s => overtimeIds.includes(s.id)).length}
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
                </div>
            ) : (
                // عرض موظفي الوحدة المختارة
                (() => {
                    const unitStaff = staff.filter(s => s.unit === selectedUnit.name);
                    const sortedStaff = sortByJobTitleHierarchy(unitStaff, selectedUnit.name);
                    
                    return (
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="px-6 pt-6">
                            <PageHeader
                                accent="teal"
                                icon={<span className="text-4xl flex-shrink-0">{selectedUnit.icon}</span>}
                                title={`منتسبو ${selectedUnit.name}`}
                                meta={
                                    <>
                                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[color:var(--ink-2)]">{sortedStaff.length} موظف</span>
                                        {sortedStaff.filter(s => overtimeIds.includes(s.id)).length > 0 && (
                                            <span className="bg-emerald-500 text-white font-bold px-2.5 py-0.5 rounded text-xs shadow-sm inline-flex items-center gap-1">
                                                <span>🛒 مشمولو الإضافي بالوحدة:</span>
                                                <span>{sortedStaff.filter(s => overtimeIds.includes(s.id)).length}</span>
                                            </span>
                                        )}
                                        {/* تعداد المناوبين اليوم والمرشحين لفترة قادمة (طلب أسامة 2026-11-17)؛ المجدَّد له مسبقاً يُعدّ في الاثنين */}
                                        {sortedStaff.filter(s => s.workType === 'مناوب').length > 0 && (
                                            <span className="bg-indigo-100 text-indigo-800 font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                                <span>🔄 مناوبون حالياً:</span>
                                                <span>{sortedStaff.filter(s => s.workType === 'مناوب').length}</span>
                                            </span>
                                        )}
                                        {sortedStaff.filter(s => pendingNomPoint(s)).length > 0 && (
                                            <span className="bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                                <span>🎯 مرشحون:</span>
                                                <span>{sortedStaff.filter(s => pendingNomPoint(s)).length}</span>
                                            </span>
                                        )}
                                        {sortedStaff.filter(s => nominateBasket.includes(s.id)).length > 0 && (
                                            <span className="bg-[var(--danger-tint)] text-[color:var(--danger)] font-bold px-2.5 py-0.5 rounded text-xs inline-flex items-center gap-1">
                                                <span>⏳ مختارون لم يُحفظوا:</span>
                                                <span>{sortedStaff.filter(s => nominateBasket.includes(s.id)).length}</span>
                                            </span>
                                        )}
                                    </>
                                }
                                actions={
                                    <>
                                        <Button variant="secondary" onClick={() => setSelectedUnit(null)}>
                                            → عودة
                                        </Button>
                                        <Button
                                            variant="primary"
                                            onClick={() => {
                                                const exportData = sortedStaff.map((s, i) => ({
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
                                                }));
                                                setPreviewData(exportData);
                                                setVisiblePreviewColumns(['الرقم الوظيفي', 'العنوان الوظيفي', 'النقال']);
                                                setShowPreview(true);
                                            }}
                                        >
                                            👁️ معاينة وتصدير
                                        </Button>
                                    </>
                                }
                            />
                            </div>

                            <div className="p-6">
                                {sortedStaff.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">ت</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الرقم الوظيفي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الاسم</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">العنوان الوظيفي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700">الملاحظات</th>
                                                    <th className="px-4 py-3 text-right font-bold text-gray-700 w-32 no-print">العمل الإضافي</th>
                                                    <th className="px-4 py-3 text-right font-bold text-amber-800 w-32 no-print">ترشيح للمناوبة</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedStaff.map((s, i) => {
                                                    const missingFields = getMissingFields(s);
                                                    return (
        <tr key={s.id} className={`border-b hover:bg-gray-50 transition ${overtimeIds.includes(s.id) ? 'bg-emerald-100' : (s.workType === 'مناوب' ? 'bg-indigo-50' : '')}`}>
                                                        <td className="px-4 py-3 text-gray-600">{i + 1}</td>
                                                        <td className="px-4 py-3 font-mono text-blue-600 font-semibold">{s.jobNumber}</td>
                                                        <td className="px-4 py-3 font-bold text-gray-800">
                                                            <div className="flex flex-col gap-0.5">
                                                                <button type="button" onClick={() => openEditModal(s)} className="font-bold text-[color:var(--action-ink)] hover:underline cursor-pointer text-right rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]">
                                                                    {s.name}
                                                                </button>
                                                                {missingFields.length > 0 && (
                                                                    <span className="text-[10px] text-red-600 font-bold self-start bg-red-50 border border-red-100 px-1 py-0 rounded-md">
                                                                        ⚠️ نواقص: {missingFields.join('، ')}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 text-gray-700">{s.jobTitle}</td>
                                                        <td className="px-4 py-3 text-gray-400"></td>
                                                        <td className="px-4 py-3 no-print">{renderOvertimeControl(s)}</td>
                                                        <td className="px-4 py-3 no-print">{renderNominateControl(s)}</td>
                                                    </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="p-12 text-center text-gray-500">
                                        <div className="text-6xl mb-4">📭</div>
                                        <p className="text-xl font-bold">لا يوجد موظفون في هذه الوحدة</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()
            )}
        </div>
            )}
        </div>
    );
};
