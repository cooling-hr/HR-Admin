// قائمة الأقسام وتبويباتها، تقرؤها الواجهة الرئيسية وشريط القسم معاً: وظيفة جديدة = سطر واحد هنا.
// view هي قيمة العرض التي تعتمد عليها المعاينة والتصدير، وsub الشاشة الفرعية، وsearch نوع بحث الشريط.
//
// الماء والسلامة قسمان منفصلان عمداً، ولا يُجمعان مهما بدا أنهما «صرف مستحقات»: الحدّ بينهما حدّ
// مسؤولية لا حدّ نشاط — الماء من اختصاص الكادر الإداري، والسلامة من اختصاص الكادر الفني، ومن يدخل
// أحدهما ليس بالضرورة صاحب صلاحية في الآخر (safety مفتاح صلاحية مستقل في canEdit، والماء ليس له
// مفتاح أصلاً). جمعُهما مرة واحدة وضع منطقة محكومة بصلاحية بجانب منطقة ليست كذلك — لا تُعِده.
// والدورات، حين تُضاف، قسم فنّي ثالث لا تبويب تحت أيٍّ منهما.
// والتقييم تبويب مستقل لا تصفية داخل «الملاك»: evaluation مفتاح صلاحية قائم بذاته في canEdit.
export const NAV_SECTIONS = [
    { id: 'people', icon: '🧑‍💼', label: 'المنتسبون', tabs: [
        { id: 'staff', icon: '🗂️', label: 'الملاك', view: 'all', search: 'table' },
        { id: 'unit-roster', icon: '🏢', label: 'ملاك الوحدات', view: 'units', sub: 'roster', search: 'units' },
        { id: 'evaluation', icon: '⭐', label: 'التقييم', view: 'evaluation', search: 'table' }
    ] },
    { id: 'attendance', icon: '🕒', label: 'الدوام', tabs: [
        { id: 'daily', icon: '📋', label: 'الموقف اليومي', title: 'موقف وحضور اليوم', view: 'units', sub: 'dailyStatus', search: 'units' },
        { id: 'time', icon: '📊', label: 'ضبط الوقت', title: 'موقف الحضور والدوام لفترة، واستمارة ضبط الوقت الشهرية', view: 'units', sub: 'periodReport', search: 'units' },
        { id: 'overtime', icon: '⏱️', label: 'العمل الإضافي', title: 'أسماء كشف العمل الإضافي الشهري الموحد', view: 'units', sub: 'overtime', search: 'units' },
        { id: 'nominate', icon: '🎯', label: 'ترشيح المناوبين', view: 'units', sub: 'nominate', search: 'units' },
        { id: 'meals', icon: '🍽️', label: 'إطعام المناوبين', title: 'جدول وجبات المناوبين الشهري بمخولي كل موقع — Excel بهيكل استمارة القسم', view: 'units', sub: 'dutyMeals' }
    ] },
    { id: 'water', icon: '💧', label: 'الماء', tabs: [
        { id: 'water', icon: '📃', label: 'قائمة الشهر', view: 'maa', search: 'table' },
        { id: 'water-excluded', icon: '🚫', label: 'المستبعَدون', view: 'maa', sub: 'excluded' },
        { id: 'water-memo', icon: '🖨️', label: 'استمارة التجهيز والمذكرة', view: 'maa', sub: 'memo' }
    ] },
    { id: 'safety', icon: '🦺', label: 'تجهيزات السلامة', tabs: [
        { id: 'safety', icon: '📃', label: 'قائمة التجهيز', view: 'safety', search: 'table' },
        { id: 'safety-sizes', icon: '📏', label: 'إحصاء المقاسات', view: 'safety', sub: 'sizes' }
    ] },
    { id: 'data', icon: '💾', label: 'البيانات', tabs: [
        { id: 'query', icon: '🔎', label: 'الاستعلام والإحصاءات', view: 'dashboard' },
        { id: 'files', icon: '📁', label: 'استيراد وتصدير', view: 'files' }
    ] }
];

export const findTab = (id) => {
    for (const section of NAV_SECTIONS) {
        const index = section.tabs.findIndex(t => t.id === id);
        if (index >= 0) return { section, tab: section.tabs[index], index };
    }
    return null;
};

export const tabHref = (id) => (id === 'home' ? '#/' : '#/' + id);

// رمز غير معروف في العنوان يفتح الرئيسية لا شاشة فارغة
export const tabFromHash = (hash) => {
    const id = String(hash || '').replace(/^#\/?/, '');
    return findTab(id) ? id : 'home';
};
