// قائمة الأقسام وتبويباتها، تقرؤها الرئيسية والشريط الجانبي والشريط العلوي معاً: وظيفة جديدة = سطر واحد هنا.
// view هي قيمة العرض التي تعتمد عليها المعاينة والتصدير، وsub الشاشة الفرعية، وsearch نوع بحث الشريط،
// وkeys (اختياري) كلمات يُعثر بها على التبويب.
//
// الماء والسلامة قسمان منفصلان عمداً، ولا يُجمعان مهما بدا أنهما «صرف مستحقات»: الحدّ بينهما حدّ
// مسؤولية لا حدّ نشاط — الماء من اختصاص الكادر الإداري، والسلامة من اختصاص الكادر الفني، ومن يدخل
// أحدهما ليس بالضرورة صاحب صلاحية في الآخر (safety مفتاح صلاحية مستقل في canEdit، والاستبعاد من الماء
// بصلاحية staffMaster). جمعُهما مرة واحدة وضع منطقة محكومة بصلاحية بجانب منطقة ليست كذلك — لا تُعِده.
// والدورات قسم فنّي ثالث لا تبويب تحت أيٍّ منهما، وهو للمدير ولمن مُنح خانته (coursesOnly): يقرؤه غيره من sectionsFor فلا يراه.
// والتقييم تبويب مستقل لا تصفية داخل «الملاك»: evaluation مفتاح صلاحية قائم بذاته في canEdit.
// الرئيسية في الشريط الجانبي وحده: بلا تبويبات فليست من NAV_SECTIONS
// keys: ليجدها من يكتب اسم التبويب المحذوف «الاستعلام والإحصاءات»
export const HOME = { id: 'home', icon: '🏠', label: 'الرئيسية', keys: 'استعلام إحصاء إحصاءات بحث عدد' };
// عناصر الرئيسية التي تكبر، بترتيب السهمين: أيقونتها واسمها. يقرؤها المكبَّر والبحث
export const HOME_ELEMENTS = {
    unit: ['🏢', 'الوحدات'], work: ['⏰', 'طبيعة العمل'], gender: ['👫', 'الجنس'], missing: ['🧾', 'اكتمال البيانات'],
    title: ['🎖️', 'العناوين الوظيفية'], edu: ['🎓', 'التحصيل الدراسي'], service: ['📅', 'سنوات الخدمة'], site: ['📍', 'المواقع']
};

export const NAV_SECTIONS = [
    { id: 'people', icon: '🧑‍💼', label: 'المنتسبون', tabs: [
        { id: 'staff', icon: '🗂️', label: 'الملاك', view: 'all', search: 'table', keys: 'منتسب موظف إضافة استمارة وحدة الوحدات' },
        { id: 'evaluation', icon: '⭐', label: 'التقييم', view: 'evaluation', search: 'table', keys: 'تقدير' }
    ] },
    { id: 'attendance', icon: '🕒', label: 'الدوام', tabs: [
        { id: 'daily', icon: '📋', label: 'الموقف اليومي', title: 'موقف وحضور اليوم', view: 'units', sub: 'dailyStatus', search: 'units', keys: 'حضور غياب إجازة مباشرة' },
        { id: 'time', icon: '📊', label: 'ضبط الوقت', title: 'موقف الحضور والدوام لفترة، واستمارة ضبط الوقت الشهرية', view: 'units', sub: 'periodReport', search: 'units', keys: 'دوام استمارة فترة' },
        { id: 'overtime', icon: '⏱️', label: 'كشف الإضافي', title: 'أسماء كشف الإضافي الشهري الموحد', view: 'units', sub: 'overtime', search: 'units', keys: 'عمل إضافي ساعات' },
        { id: 'nominate', icon: '🎯', label: 'ترشيح المناوبين', view: 'units', sub: 'nominate', search: 'units', keys: 'مناوبة وجبة' },
        { id: 'meals', icon: '🍽️', label: 'إطعام المناوبين', title: 'جدول وجبات المناوبين الشهري بمخولي كل موقع — Excel بهيكل استمارة القسم', view: 'units', sub: 'dutyMeals', keys: 'إطعام وجبات طعام' }
    ] },
    { id: 'water', icon: '💧', label: 'الماء', tabs: [
        { id: 'water', icon: '📃', label: 'قائمة الشهر', view: 'maa', search: 'table', keys: 'ماء' },
        { id: 'water-excluded', icon: '🚫', label: 'المستبعَدون', view: 'maa', sub: 'excluded', keys: 'ماء استبعاد' },
        { id: 'water-memo', icon: '🖨️', label: 'استمارة التجهيز والمذكرة', view: 'maa', sub: 'memo', keys: 'ماء تجهيز مذكرة' }
    ] },
    { id: 'safety', icon: '🦺', label: 'السلامة', tabs: [
        { id: 'safety', icon: '📃', label: 'قائمة التجهيز', view: 'safety', search: 'table', keys: 'تجهيزات السلامة بدلة حذاء' },
        { id: 'safety-sizes', icon: '📏', label: 'إحصاء المقاسات', view: 'safety', sub: 'sizes', keys: 'سلامة مقاسات' }
    ] },
    { id: 'courses', icon: '🎓', label: 'الدورات', coursesOnly: true, tabs: [
        { id: 'courses', icon: '🗓️', label: 'ترشيح الشهر', view: 'courses', search: 'table', keys: 'دورات دورة ترشيح تدريب' },
        { id: 'courses-path', icon: '📈', label: 'مسار الترقية', view: 'courses', sub: 'path', search: 'table', keys: 'دورات دورة ترقية درجة' }
    ] },
    { id: 'data', icon: '💾', label: 'البيانات', tabs: [
        { id: 'files', icon: '📁', label: 'استيراد وتصدير', view: 'files', keys: 'نسخة احتياطية استيراد تصدير' }
    ] }
];

export const sectionsFor = (canCourses) => NAV_SECTIONS.filter(s => !s.coursesOnly || canCourses);

export const findTab = (id) => {
    for (const section of NAV_SECTIONS) {
        const index = section.tabs.findIndex(t => t.id === id);
        if (index >= 0) return { section, tab: section.tabs[index], index };
    }
    return null;
};

export const tabHref = (id) => (id === 'home' ? '#/' : '#/' + id);

// تبويب حُذف وحلّ محله غيره: رابطه القديم يفتح البديل
const MOVED_TABS = { 'unit-roster': 'staff' };
const hashId = (hash) => String(hash || '').replace(/^#\/?/, '');
export const movedHref = (hash) => (MOVED_TABS[hashId(hash)] ? tabHref(MOVED_TABS[hashId(hash)]) : null);

// رمز غير معروف في العنوان يفتح الرئيسية لا شاشة فارغة
export const tabFromHash = (hash) => {
    const id = hashId(hash);
    return findTab(id) ? id : 'home';
};
