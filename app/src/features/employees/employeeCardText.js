import { fixPhoneNumber } from '../../core/arabic';

// نص بطاقة المنتسب للواتساب: الاسم والعنوان والوحدة كما في رأس البطاقة، ثم الحقول الظاهرة فيها وحدها.
// والحقل الفارغ لا يُرسل. رقم الهاتف بلا فراغات ليُنقر عليه في واتساب فيتصل
export const employeeCardText = (emp, visible, org) => {
    const line = '━━━━━━━━━━━━━━━━━━━━';
    const has = (value) => value !== undefined && value !== null && String(value).trim() !== '' && value !== 'غير مسجل' && value !== 'غير محدد';
    const fields = [
        [true, 'العنوان الوظيفي', emp.jobTitle],
        [true, 'الوحدة', emp.unit || emp.location],
        [visible.mobile, 'رقم الهاتف', fixPhoneNumber(String(emp.mobile || emp.phone || '').replace(/[\s-]/g, ''))],
        [visible.jobNumber, 'الرقم الوظيفي', emp.jobNumber],
        [visible.workType, 'طبيعة العمل', emp.workType || 'صباحي'],
        [visible.education, 'التحصيل الدراسي', emp.education],
        [visible.bloodType, 'فصيلة الدم', emp.bloodType],
        [visible.safetySizes, 'قياس البدلة', emp.uniformSize],
        [visible.safetySizes, 'قياس حذاء السلامة', emp.shoeSafetySize || emp.shoeSize]
    ];
    return [
        '📋 *بطاقة منتسب*',
        `🏢 ${org.section}`,
        line,
        `👤 *${emp.name}*`,
        ...fields.filter(([shown, , value]) => shown && has(value)).map(([, label, value]) => `▫️ ${label}: *${value}*`)
    ].join('\n');
};
