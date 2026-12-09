// توقيت الإجازة الزمنية وورقة العمل، ونص عمود الملاحظات في كشف الموقف اليومي.
// التوقيت يُحفظ في سجل مستقل (hourlyLeaveTimings: تاريخ ← معرّف موظف ← توقيت) بجانب سجل الساعات،
// لا داخله: قيم سجل الساعات أرقام تُجمع في إحصائيات الشهر ويتحقق منها الدمج.
// السجل نفسه يحمل توقيت ورقة العمل: للموظف موقف واحد في اليوم، فلا يجتمع التوقيتان، والملاحظة
// لا تقرأ التوقيت إلا مع موقفه. الاسم باقٍ لأنه مفتاح مزامنة ونسخ احتياطية قائمة.

export const HOURLY_LEAVE_TIMINGS: string[] = ['بداية الدوام', 'أثناء الدوام', 'نهاية الدوام'];

// الموقفان اللذان يُسأل عن توقيتهما
export const TIMED_DAY_STATUSES: string[] = ['إجازة زمنية', 'ورقة عمل'];

// مكلف بواجب (طلب أسامة 2026-12-01): نوع الواجب نص يُكتب في السجل نفسه (موقف واحد في اليوم)، ويظهر في الملاحظات.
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

// إذن الخروج المبكر اليومي (2026-11-29): الصباحي الذي يعيل ذويه المرضى يظهر في كشف الموقف اليومي
// بموقف «دوام صباحي» وهذه الملاحظة، اعتباراً من تاريخ الإذن (YYYY-MM-DD تُقارن معجمياً).
export const CAREGIVER_EARLY_LEAVE_NOTE = 'إجازة ذوي الاحتياجات الخاصة';
export const hasCaregiverEarlyLeaveOn = (emp: { caregiverEarlyLeaveFrom?: string } | null | undefined, date: string): boolean =>
    !!emp?.caregiverEarlyLeaveFrom && date >= emp.caregiverEarlyLeaveFrom;

// إذن الخروج المبكر اليومي لأمهات أطفال الحضانة (طلب أسامة 2026-12-09): بالطريقة نفسها وحقل مستقل
// (nurseryEarlyLeaveFrom)، فلا يمسّ بيانات إذن ذوي الاحتياجات القائمة. الصباحي وحده يظهر به (الشرط في الكشف).
// ويُثبَّت من قائمة الموقف اليومي بخيار «إجازة حضانة» (قيمة واجهة فقط: الموقف المخزَّن يبقى «دوام صباحي»
// فلا يتغير عدّ ولا استمارة ولا ماء). من تاريخ التثبيت حتى nurseryEarlyLeaveTo إن وُجد (آخر يوم، شاملاً).
export const NURSERY_EARLY_LEAVE_NOTE = 'إجازة حضانة الأطفال';
export const NURSERY_STATUS_OPTION = 'إجازة حضانة';
export const hasNurseryEarlyLeaveOn = (emp: { nurseryEarlyLeaveFrom?: string; nurseryEarlyLeaveTo?: string } | null | undefined, date: string): boolean =>
    !!emp?.nurseryEarlyLeaveFrom && date >= emp.nurseryEarlyLeaveFrom && (!emp.nurseryEarlyLeaveTo || date <= emp.nurseryEarlyLeaveTo);

// ملاحظة الإذن السارية في التاريخ (فارغة = لا إذن). من له الإذنان تُكتب ملاحظتاهما معاً.
export const earlyLeaveNoteOn = (emp: { caregiverEarlyLeaveFrom?: string; nurseryEarlyLeaveFrom?: string; nurseryEarlyLeaveTo?: string } | null | undefined, date: string): string =>
    [
        hasCaregiverEarlyLeaveOn(emp, date) ? CAREGIVER_EARLY_LEAVE_NOTE : '',
        hasNurseryEarlyLeaveOn(emp, date) ? NURSERY_EARLY_LEAVE_NOTE : '',
    ].filter(Boolean).join(' + ');

// إضافي الصباحي في يوم دوام اعتيادي يُكتب في الكشف «دوام صباحي حضور فعلي» (بطلب المستخدم): حضر دوامه
// كاملاً وزاد عليه، وساعات الزيادة في الملاحظات. في الجمعة والسبت والعطلة الرسمية يبقى «دوام إضافي».
export const dailyReportStatusLabel = (status: string, workType?: string, isOffDay?: boolean): string =>
    status === LEGACY_COMMITTEE_STATUS ? DUTY_STATUS
    : workType === 'صباحي' && !isOffDay && String(status || '').includes('إضافي') ? 'دوام صباحي حضور فعلي' : status;
