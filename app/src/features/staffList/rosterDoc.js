// ورقة ملاك وحدة (مرتَّبة مسبقاً)، تقرؤها «الملاك» و«ملاك الوحدات». عنوانها فارغ عمداً، به تُعرف أعمدة التخصيص
export const rosterDoc = (list) => ({
    rows: list.map((s, i) => ({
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
