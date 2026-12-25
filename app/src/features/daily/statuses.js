import { isHourlyLeaveStatus, isOvertimeStatus, isWorkSheetStatus, dailyStatusCategory, SEMINAR_STATUS } from '../../domain/dailyCounts';
import { CAREGIVER_STATUS_OPTION, NURSERY_STATUS_OPTION } from '../../domain/hourlyLeave';
import { SPECIAL_NEEDS_REST } from '../../domain/specialNeedsRest';
import { resolveCodeTable } from '../../domain/timeForm';
import { getDaysBetweenDates } from '../../core/dates';

// خيارات «موقف آخر» مرتّبة بتكرارها كما ذكرها أسامة (2026-10-20). كل الحالات المؤرَّخة (الدورة
// والإيفادان والإجازة خارج العراق وبدون راتب والغياب وسحب اليد، والأمومة والطويلة) ليست هنا عمداً:
// تُسجَّل فترة من زر الحالة في تبويب الملاك (قرار أسامة 2026-10-30). الاعتيادية والمرضية تبقيان يوميتين برمز L
export const DAILY_STATUS_GROUPS = [
    { label: 'الأكثر تكراراً', options: [
        { value: 'إجازة اعتيادية', label: '🏖️ إجازة اعتيادية' },
        { value: 'إجازة زمنية', label: '⏰ إجازة زمنية' },
        { value: 'ورقة عمل', label: '📝 ورقة عمل' },
        { value: 'إجازة مرضية', label: '🩺 إجازة مرضية' },
    ] },
    { label: 'باقي الحالات', options: [
        { value: 'دوام صباحي', label: '🟢 دوام صباحي (حضور فعلي)' },
        { value: 'دوام إضافي', label: '⚡ دوام إضافي' },
        { value: 'مكلف بواجب', label: '🛠️ مكلف بواجب' },
        // يوم يحضر فيه صاحب دورة إلكترونية امتحانها حضورياً (طلب أسامة 2026-12-13): كلمة «دورة» في اسمه تضعه في فئة الدورة
        // في العدّ وتقرير الفترة وألوان الشارة والصف، ورمزه في الاستمارة G (STATUS_TO_CODE_ID)
        { value: 'امتحان دورة', label: '🎓 امتحان دورة' },
        // ندوة أو ورشة عمل يُرشَّح لها الموظف (طلب أسامة 2026-12-16): كامتحان الدورة تماماً (isCourseLikeStatus في domain/dailyCounts)
        { value: SEMINAR_STATUS, label: '🎤 ندوة أو ورشة عمل' },
        // «أعمال لجنة» صارت نوع واجب داخل «مكلف بواجب» (2026-12-01)؛ ما حُفظ بها يبقى بشارته ويُحسب حاضراً
        { value: 'تعذر حضور', label: '🚧 تعذر حضور' },
        { value: 'استراحة ذوي الاحتياجات الخاصة', label: '♿ استراحة ذوي الاحتياجات الخاصة' },
        // قيمة واجهة فقط (طلب أسامة 2026-12-09): الموقف المخزَّن يبقى «دوام صباحي»، والتثبيت في سجل الموظف (domain/hourlyLeave.ts)
        { value: NURSERY_STATUS_OPTION, label: '👶 إجازة حضانة (خروج مبكر يومي)' },
        { value: CAREGIVER_STATUS_OPTION, label: '♿ إجازة رعاية ذوي الاحتياجات (خروج مبكر يومي)' },
    ] },
];

// مجموعات القائمة ومعها الرموز المضافة من دليل الرموز (والرسمية المفعَّلة)
export const dailyStatusGroups = (timeFormCodeEdits) => {
    const extra = Object.values(resolveCodeTable(timeFormCodeEdits).extraByMeaning)
        .map(c => ({ value: c.meaning, label: '🔤 ' + c.meaning + ' (' + c.letter + ')' }));
    return extra.length ? [...DAILY_STATUS_GROUPS, { label: 'رموز أخرى', options: extra }] : DAILY_STATUS_GROUPS;
};

// أزرار الصف السريعة للحالات اليومية الأكثر تكراراً (الإضافي بطلب أسامة 2026-10-30)
export const QUICK_DAILY_STATUSES = [
    { value: 'إجازة اعتيادية', icon: '🏖️', label: 'اعتيادية' },
    { value: 'إجازة زمنية', icon: '⏰', label: 'زمنية' },
    { value: 'ورقة عمل', icon: '📝', label: 'ورقة عمل' },
    { value: 'إجازة مرضية', icon: '🩺', label: 'مرضية' },
    { value: 'دوام إضافي', icon: '⚡', label: 'إضافي' },
];

// حضور لا يحتاج شارة: يُكتب «في الدوام» وحدها
const PLAIN_DUTY = ['دوام صباحي', 'حضور فعلي', 'دوام صباحي (12 ساعة)', 'دوام مسائي (12 ساعة)', 'دوام 24 ساعة'];
export const isPlainDuty = (status) => PLAIN_DUTY.includes(status);

// شارة الموقف في الصف: أيقونة واسم مختصر ولون (styles/daily.css: dy-t-*)
export const statusChip = (status) => {
    if (isHourlyLeaveStatus(status)) return { icon: '⏰', text: 'زمنية', tone: 'blue' };
    if (isWorkSheetStatus(status)) return { icon: '📝', text: 'ورقة عمل', tone: 'orange' };
    if (isOvertimeStatus(status)) return { icon: '⚡', text: 'إضافي', tone: 'green' };
    if (status === SPECIAL_NEEDS_REST) return { icon: '♿', text: 'استراحة ذوي الاحتياجات', tone: 'rest' };
    const category = dailyStatusCategory(status);
    if (category === 'rest') {
        return String(status).includes('عطلة') && !String(status).includes('استراحة')
            ? { icon: '🎉', text: 'عطلة', tone: 'rest' } : { icon: '🌙', text: 'استراحة', tone: 'rest' };
    }
    if (status === 'إجازة اعتيادية') return { icon: '🏖️', text: 'اعتيادية', tone: 'rose' };
    if (String(status).includes('مرضية')) return { icon: '🩺', text: 'مرضية', tone: 'rose' };
    if (category === 'leave') return { icon: '🏖️', text: status, tone: 'rose' };
    if (category === 'course') return { icon: '🎓', text: status === 'في دورة' ? 'دورة' : status, tone: 'amber' };
    if (category === 'excused') return { icon: '🚧', text: 'تعذر حضور', tone: 'amber' };
    if (category === 'absent') return { icon: '❌', text: status, tone: 'red' };
    if (category === 'suspended') return { icon: '✋', text: status, tone: 'red' };
    if (category === 'mission') return { icon: '✈️', text: status, tone: 'rest' };
    if (category === 'detached') return { icon: '🏢', text: status, tone: 'rest' };
    if (category === 'present') return { icon: status === 'مكلف بواجب' ? '🛠️' : '✅', text: status, tone: 'blue' };
    return { icon: '❔', text: status, tone: 'rest' };
};

// الوجبات العاملة في تاريخ ما، دالة صافية: s24 الوجبة المستلمة للثلاثية (24 ساعة)، وday12/night12 الصباحية
// والمسائية للثنائية (12 ساعة)
export const computeDailyShifts = (dateStr, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad) => {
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
