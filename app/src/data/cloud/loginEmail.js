// بريد الدخول التقني من «اسم الدخول» في نموذج الحسابات. يُقبل الاسم وحده أو البريد كاملاً بنطاق النظام.
// غير ذلك يُرفض ولا يُصحَّح بصمت: حذف «@» بلا تنبيه أنشأ في 2027-01-01 بريدين لا يعرفهما أحد
const DOMAIN = '@hr-cooling.local';

export const loginEmailOf = (text) => {
    const typed = String(text || '').trim().toLowerCase();
    const name = typed.endsWith(DOMAIN) ? typed.slice(0, -DOMAIN.length) : typed;
    return /^[a-z0-9]+([._-][a-z0-9]+)*$/.test(name) ? name + DOMAIN : '';
};
