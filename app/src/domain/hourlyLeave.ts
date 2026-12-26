// توقيت الإجازة الزمنية وورقة العمل، ونص عمود الملاحظات في كشف الموقف اليومي.
// التوقيت يُحفظ في سجل مستقل (hourlyLeaveTimings: تاريخ ← معرّف موظف ← توقيت) بجانب سجل الساعات،
// لا داخله: قيم سجل الساعات أرقام تُجمع في إحصائيات الشهر ويتحقق منها الدمج.
// السجل نفسه يحمل توقيت ورقة العمل ونوع الواجب، والملاحظة لا تقرأه إلا مع موقفه. وحين يجتمع موقفان
// في اليوم يُكتب توقيت الثاني في نص الموقف (domain/dayParts.ts). الاسم باقٍ لأنه مفتاح مزامنة ونسخ احتياطية قائمة.

export const HOURLY_LEAVE_TIMINGS: string[] = ['بداية الدوام', 'أثناء الدوام', 'نهاية الدوام'];

// الموقفان اللذان يُسأل عن توقيتهما
export const TIMED_DAY_STATUSES: string[] = ['إجازة زمنية', 'ورقة عمل'];

// مكلف بواجب (طلب أسامة 2026-12-01): نوع الواجب نص يُكتب في السجل نفسه، ويظهر في الملاحظات.
// «أعمال لجنة» كانت موقفاً مستقلاً يوماً واحداً؛ ما حُفظ بها يُكتب في الكشف «مكلف بواجب» وملاحظته «أعمال لجنة».
export const DUTY_STATUS = 'مكلف بواجب';
export const LEGACY_COMMITTEE_STATUS = 'أعمال لجنة';
export const DUTY_KIND_PRESETS: string[] = ['أعمال لجنة'];
export const DUTY_KIND_MAX = 60; // حد الدمج للنص في السجل (merge.ts)

// الزمنية وورقة العمل: التوقيت وحده (السجل القديم بلا توقيت يبقى فارغاً)؛ مكلف بواجب: نوع الواجب؛ الإضافي: «2 ساعات عمل إضافي»
export const dailyStatusNote = (status: string, timing?: string | null, overtimeHours?: number | null): string => {
    if (status === LEGACY_COMMITTEE_STATUS) return LEGACY_COMMITTEE_STATUS;
    if (status === DUTY_STATUS) return timing || ''; // يُقرأ بالموقف لا بمحتواه (ملاحظة Codex على f2dac9e)
    if (TIMED_DAY_STATUSES.includes(status)) return timing && HOURLY_LEAVE_TIMINGS.includes(timing) ? timing : '';
    if (String(status || '').includes('إضافي') && Number(overtimeHours) > 0) {
        const h = Number(overtimeHours);
        return `${h} ${h === 1 ? 'ساعة' : 'ساعات'} عمل إضافي`;
    }
    return '';
};

// ملاحظة الكشف ليوم فيه موقفان (2026-12-26): ملاحظة الرئيسي ثم الثاني باسمه
export const dailyDayNote = (status: string, timing?: string | null, overtimeHours?: number | null, extra?: { kind: string; timing: string } | null): string => {
    const second = !extra ? ''
        : extra.kind === DUTY_STATUS ? (extra.timing ? `${extra.kind}: ${extra.timing}` : extra.kind)
            : [extra.kind, extra.timing].filter(Boolean).join(' ');
    return [dailyStatusNote(status, timing, overtimeHours), second].filter(Boolean).join(' + ');
};

// إذنا الخروج المبكر اليومي: رعاية ذوي الاحتياجات (2026-11-29) وأمهات أطفال الحضانة (2026-12-09). الصباحي وحده يظهر بهما
// في كشف الموقف اليومي بموقف «دوام صباحي» وملاحظة الإذن (الشرط في الكشف). تُثبَّت وتُلغى من قائمة الموقف اليومي
// (طلب أسامة 2026-12-09: كل ما يخص الدوام والمواقف في مكان واحد، لا في بطاقة الموظف): الخيار قيمة واجهة فقط،
// والموقف المخزَّن يبقى «دوام صباحي» فلا يتغير عدّ ولا استمارة ولا ماء. الإذن من تاريخ التثبيت (YYYY-MM-DD تُقارن
// معجمياً) حتى حقل النهاية إن وُجد (آخر يوم، شاملاً، يُكتب عند الإلغاء)؛ فارغ = ساري.
// نص الملاحظة في الكشف المطبوع «إجازة رعاية…» (طلب أسامة 2026-12-13؛ كان «إجازة ذوي الاحتياجات الخاصة»). يُحسب عند العرض ولا يُخزَّن
export const CAREGIVER_EARLY_LEAVE_NOTE = 'إجازة رعاية ذوي الاحتياجات الخاصة';
export const CAREGIVER_STATUS_OPTION = 'إجازة رعاية ذوي الاحتياجات';
export const NURSERY_EARLY_LEAVE_NOTE = 'إجازة حضانة الأطفال';
export const NURSERY_STATUS_OPTION = 'إجازة حضانة';

type EarlyLeaveFields = {
    caregiverEarlyLeaveFrom?: string; caregiverEarlyLeaveTo?: string;
    nurseryEarlyLeaveFrom?: string; nurseryEarlyLeaveTo?: string;
};
type EarlyLeaveEmp = EarlyLeaveFields | null | undefined;

export const hasCaregiverEarlyLeaveOn = (emp: EarlyLeaveEmp, date: string): boolean =>
    !!emp?.caregiverEarlyLeaveFrom && date >= emp.caregiverEarlyLeaveFrom && (!emp.caregiverEarlyLeaveTo || date <= emp.caregiverEarlyLeaveTo);
export const hasNurseryEarlyLeaveOn = (emp: EarlyLeaveEmp, date: string): boolean =>
    !!emp?.nurseryEarlyLeaveFrom && date >= emp.nurseryEarlyLeaveFrom && (!emp.nurseryEarlyLeaveTo || date <= emp.nurseryEarlyLeaveTo);

// وصف كل إذن لمن يثبّته ويلغيه من القائمة: ترتيب القائمة هو ترتيب العرض عند وجود الإذنين معاً
export const EARLY_LEAVE_KINDS = [
    { option: NURSERY_STATUS_OPTION, name: 'إجازة الحضانة', note: NURSERY_EARLY_LEAVE_NOTE, from: 'nurseryEarlyLeaveFrom', to: 'nurseryEarlyLeaveTo', audit: 'nursery_leave', isOn: hasNurseryEarlyLeaveOn },
    { option: CAREGIVER_STATUS_OPTION, name: 'إجازة رعاية ذوي الاحتياجات', note: CAREGIVER_EARLY_LEAVE_NOTE, from: 'caregiverEarlyLeaveFrom', to: 'caregiverEarlyLeaveTo', audit: 'caregiver_leave', isOn: hasCaregiverEarlyLeaveOn },
] as const;

// ملاحظة الإذن السارية في التاريخ (فارغة = لا إذن). من له الإذنان تُكتب ملاحظتاهما معاً.
export const earlyLeaveNoteOn = (emp: EarlyLeaveEmp, date: string): string =>
    [
        hasCaregiverEarlyLeaveOn(emp, date) ? CAREGIVER_EARLY_LEAVE_NOTE : '',
        hasNurseryEarlyLeaveOn(emp, date) ? NURSERY_EARLY_LEAVE_NOTE : '',
    ].filter(Boolean).join(' + ');

// إضافي الصباحي في يوم دوام اعتيادي يُكتب في الكشف «دوام صباحي حضور فعلي» (بطلب المستخدم): حضر دوامه
// كاملاً وزاد عليه، وساعات الزيادة في الملاحظات. في الجمعة والسبت والعطلة الرسمية يبقى «دوام إضافي».
export const dailyReportStatusLabel = (status: string, workType?: string, isOffDay?: boolean): string =>
    status === LEGACY_COMMITTEE_STATUS ? DUTY_STATUS
    : workType === 'صباحي' && !isOffDay && String(status || '').includes('إضافي') ? 'دوام صباحي حضور فعلي' : status;
