# قسم الدورات (v11.1) — خطة التنفيذ

> **للمنفّذ:** خمس مهام بوكيل `implementation`، واحدة بعد أخرى وبلا التزام منه، والسادسة للجلسة الرئيسية. بعد كل مهمة تراجع الجلسة الرئيسية الفرق وتشغّل القبول وتلتزم. الخطوات بمربعات `- [ ]`.

**الهدف:** قسم «🎓 الدورات» لمدير النظام وحده: يقترح مرشحي الشهر من الملاك الحي مع سبب كل اسم، ويُخرج الكتاب الرسمي، ويتتبع دورات كل منتسب نحو ترقيته.

**البنية:** القواعد دوال صافية في `domain/courses.ts`. الحالة والحفظ في خطّاف واحد `useCourses` فوق واجهة صغيرة `coursesIO` تنفّذها كل طبقة بيانات بطريقتها. ثلاث شاشات رسم تأخذ `ctx`.

**التقنية:** React 18 وTypeScript وTailwind 3.4.17 القائمة. لا مكتبة جديدة.

**المواصفة:** `docs/superpowers/specs/2026-12-27-courses-section-design.md`. تُقرأ مع الخطة.

## قيود عامة

- **لا يبدأ البناء قبل رفع v11.0.** الفرع `courses` من `main` بعد الرفع. ولا `git push` إلا بكلمة أسامة.
- القسم **لا يكتب على `staff` ولا على `system_bundle`**، ولا يضيف مفتاحاً إلى `CLOUD_MERGE_KEYS` ولا `CLOUD_SIGNATURE_KEYS`.
- لا اختبارات آلية في المستودع (قرار أسامة 2026-09-16). القبول بسكربتات `scratch/v11/` خارج Git وببيانات مصطنعة، ولا اسم ولا رقم وظيفي حقيقي في كود أو وثيقة.
- أسماء الجهة من `org`. لا نص يذكر Firebase في الجسم المشترك ولا في `features/`.
- `StaffSystem.jsx` لا يستورد طبقة بيانات. كل اسم جديد في `ctx` يُضاف عند التفكيك وعند الاستدعاء معاً، ثم فحص TS2304 وTS2552 وTS18004.
- **ترتيب التصريح:** `navTab` في السطر 157 و`currentUserRole` يأتي من `useDataLayer` في السطر 844. لا يُقرأ الدور قبل ذلك السطر، وإلا شاشة بيضاء.
- التواريخ `YYYY-MM-DD` و`localDateStr()`. كل لون من متغيرات v11 (`--surface`، `--ink`، `--action`، `brand-*`) أو معه `dark:`، والأصناف كاملة حرفياً.
- الشاشة المرجعية 1280×552، والهاتف 390 بلا تمرير أفقي.

## محل الانتباه في المراجعة

1. **استيراد ملاك يغيّر معرّفات الموظفين** (`StaffSystem.jsx:3951` يولّد `emp_…` جديداً): سجل الدورات يلحق صاحبه برقمه الوظيفي ولا يضيع. (المهمة 1، `relinkPeople`)
2. **ما ترجعه Firebase ناقص:** تحذف الكائنات والمصفوفات الفارغة، وقد تعيد المفاتيح الرقمية مصفوفة. الشاشة تفتح ولا تنهار. (المهمة 1، `sanitizeCoursesData`)
3. **تغيّر الملاك بعد طباعة الكتاب** (ترقية أو نقل أو إجازة): القائمة المعتمدة لا تتبدل أسماؤها. (المهمة 5)
4. **انقطاع الإنترنت أثناء العمل:** ما أُدخل يبقى على الجهاز ويُحفظ عند العودة، والشارة تقول الحقيقة. (المهمة 2)
5. **غير المدير يفتح الرابط `#/courses`، أو يسجّل المدير خروجه على جهاز مشترك:** لا يظهر القسم ولا بياناته. (المهمتان 2 و3)

---

### المهمة 1: القواعد في `domain/courses.ts`

**الملفات:** جديد `app/src/domain/courses.ts`. القبول `scratch/v11/courses-domain.mjs` بأسلوب `counts.mjs`.

**تنتج:**
```ts
export type CourseCat = 'تخصصية' | 'إدارية' | 'إدارية متقدمة' | 'حاسبة' | 'لغة' | 'HSE';
export type EntryStatus = 'nominated' | 'attended' | 'absent';
export interface CourseEntry { id: string; courseId?: string; month?: string; name: string; cat: CourseCat; from: string; to: string; grade: number; status: EntryStatus }
export interface PersonRecord { jobNumber: string; name: string; gradeDate: string; gradeOfDate: number; gradeOverride?: { title: string; grade: number }; courses: CourseEntry[] }
export interface MonthCourse { id: string; name: string; cat: CourseCat; from: string; to: string; place: string; online: boolean; seats: number }
export interface MonthRecord { courses: MonthCourse[]; picks: Record<string, { added: string[]; removed: string[] }>; minPct: number; approvedAt: string }
export interface CoursesData { rev: number; people: Record<string, PersonRecord>; months: Record<string, MonthRecord> }
export interface CoursePerson { emp: Employee; record: PersonRecord | null; grade: number; gradeDate: string; promoted: boolean; pct: number | null; due: string; slots: Slot[] }
export interface Slot { label: string; cats: CourseCat[]; state: 'done' | 'nominated' | 'missing'; entry?: CourseEntry }

export const EMPTY_COURSES: CoursesData;
export const YEARS_REQUIRED: Record<number, number>;               // {7:4, 6:4, 5:5, 4:5, 3:5, 2:5}
export const gradeOfTitle: (title?: string) => number;             // 0 = عقد أو حرفي
export const courseCategory: (name: string) => CourseCat;
export const specialtyMatches: (courseName: string, emp: Employee) => boolean;
export const requiredSlots: (grade: number) => Array<{ label: string; cats: CourseCat[] }>;
export const coursePeople: (staff: Employee[], data: CoursesData, today: string) => CoursePerson[];
export const nominationReason: (p: CoursePerson, c: MonthCourse, seatedElsewhere: boolean) => { ok: boolean; text: string };
export const proposeMonth: (month: MonthRecord, people: CoursePerson[]) => Record<string, { seated: Nominee[]; waiting: Nominee[]; conflicts: Nominee[] }>;
export interface Nominee { person: CoursePerson; manual: boolean; reason: string }
export const relinkPeople: (data: CoursesData, staff: Employee[]) => CoursesData;   // الكائن نفسه إن لم يتغير شيء
export const sanitizeCoursesData: (raw: unknown) => CoursesData;
```

- [ ] **1.1 الدرجة:** قاعدة `titleToGrade` القديمة بترتيبها. قبلها تُوحَّد «رئيس » إلى `ر. ` و«معاون » إلى `م. ` في أول العنوان، لأن القديمة تعدّ «رئيس مهندسين» من السادسة. من هو `isContractEmployee` درجته 0. و`gradeOverride` يسري ما دام العنوان هو نفسه.
- [ ] **1.2 الفئة والاختصاص:** `courseCategory` و`isSpecialtyCourseMatch` بأنماطهما القديمة، و`it` في الاثنتين تصير `\bit\b`. الاختصاص من `emp.specialization`، وإلا فالعنوان الوظيفي.
- [ ] **1.3 المتطلبات (`requiredSlots`) من جدول الترقية حرفياً:**
  - 7: تخصصية، إدارية، حاسبة، HSE
  - 6 و5: تخصصية، (إدارية أو لغة أو حاسبة)، HSE
  - 4: تخصصية، حاسبة، (لغة أو إدارية)
  - 3: تخصصية، (إدارية متقدمة أو لغة)
  - 2: تخصصية، إدارية متقدمة
  - 1 و0: لا شيء. وتُعرض تذكيرات الدرجتين 3 و2 (بحث، تقرير فني، اجتماع) في الشاشة بلا أثر.
- [ ] **1.4 `coursePeople`:** يُسقط درجة 0. تُحسب للخانات القيود التي `grade` فيها يساوي درجته الحالية وحالتها ليست `absent`. `promoted` حين يوجد `gradeDate` و`gradeOfDate` لا يساوي الدرجة الحالية، وعندها `gradeDate` المعروض فارغ والنسبة `null`. بلا سجل أو بلا تاريخ: إن كانت الدرجة أكبر من 1 وخدمته منذ `hireDate` أقل من مدتها فتاريخ التعيين هو تاريخ التغيير، إلا من `promoted`. `due` = التاريخ + السنوات (`addMonthsClamped`). النسبة = الأيام المنقضية ÷ أيام المدة، بين 0 و100، مقرّبة.
- [ ] **1.5 أسباب `nominationReason`،** يُعاد أول ما ينطبق بهذا الترتيب والنص:
  1. «الدرجة الأولى، لا ترقية بعدها»
  2. «ترقية جديدة: أدخل تاريخها»
  3. «بلا تاريخ آخر تغيير»
  4. «درجته لا تتطلب هذه الفئة»
  5. «أكمل هذه الفئة» أو «مرشح لها سابقاً، بانتظار تأكيد المشاركة»
  6. «اختصاصه لا يطابق» (للتخصصية وحدها)
  7. «مرشح لدورة أخرى هذا الشهر»
  8. التعارض: «إجازة اعتيادية 2027-01-12 – 2027-01-18» (نوع الفترة وتاريخاها، والمفتوحة «منذ …»)
  9. مقبول: «تنقصه التخصصية، واختصاصه تبريد» (الاختصاص للتخصصية وحدها)، وللمناوب يُضاف «، مناوب»
- [ ] **1.6 التعارض:** `periodsOf(emp)` المتقاطعة مع `[from, to]` (بـ`periodEndOf`)، وكذلك `getActivePeriod(emp, from)` لأصحاب الحالة القديمة. دورة بلا تاريخين لا تعارض فيها.
- [ ] **1.7 `proposeMonth`:** المضافون يدوياً أولاً في مقاعدهم ولو تجاوزوا العدد. ثم المنتسبون بالترتيب: النسبة تنازلياً، ثم `gradeDate` الأقدم، ثم `sortByJobNumber`. لكل واحد تُفحص دورات الشهر بترتيب إضافتها: أول دورة مقبولة فيها مقعد تأخذه؛ والممتلئة يُنتظر فيها. من جلس لا يبقى في انتظار أي دورة. `removed` لا يُقترح لتلك الدورة. دون `minPct` لا يُقترح. `conflicts` من سببه 8 وحده.
- [ ] **1.8 `relinkPeople`:** سجل معرّفه غير موجود في الملاك ورقمه الوظيفي (`normalizeJobNumber`) لموظف بلا سجل يُنقل إلى معرّفه. غير المطابق يبقى كما هو (منقول). تُحدَّث كذلك `added` و`removed`. ولا يُنقل برقم فارغ أو مكرر.
- [ ] **1.9 القبول** (`node scratch/v11/courses-domain.mjs`، المتوقع «0 خلل»):

```js
// درجات
[['ر.مهندسين أقدم أول',1],['ر.مهندسين أقدم',2],['ر.مهندسين',3],['رئيس مهندسين',3],['م.ر.مهندسين',4],['مهندس أقدم',5],['مهندس',6],['م.مهندس',7],['عقد',0],['حرفي أول',0]]
// فئات
[['السلامة والإطفاء','HSE'],['لغة إنكليزية','لغة'],['Excel متقدم','إدارية متقدمة'],['شبكات الحاسوب','تخصصية'],['Word','حاسبة'],['إدارة الوقت','إدارية'],['Facilities','تخصصية']]
// الدرجة 5، التاريخ 2022-08-01، اليوم 2026-12-27 → النسبة 88 والموعد 2027-08-01
// الدرجة 7 تنقصه الحاسبة، ودورة لغة → «درجته لا تتطلب هذه الفئة»
// gradeOfDate 6 والعنوان «مهندس أقدم» → promoted، ولا يُقترح
// قيد absent → الخانة missing؛ nominated → nominated؛ attended بدرجة 6 لمن صار 5 → missing
// مقعدان وثلاثة مؤهلين 95 و90 و80 → يجلس الأولان وينتظر الثالث؛ رفع الأول يُجلس الثالث
// إجازة 12–18/1 ودورة 10–21/1 → conflicts ومعها تاريخا الإجازة
// sanitize(null) و{people:[null,{jobNumber:'1'}]} و{months:{'2027-01':{}}} → لا استثناء، والحقول الناقصة بقيمها الفارغة
// relink: السجل 'a' برقم '111'، والملاك فيه 'b' برقم '111' → people.b؛ والرقم المكرر لا يُنقل
```
«Excel متقدم» يقع في «إدارية متقدمة» كما في القديم، ولهذا تُغيَّر الفئة من القائمة.

- [ ] **1.10** `npm run typecheck` نظيف. الالتزام: `Courses: promotion, matching and proposal rules`.

---

### المهمة 2: الحفظ `useCourses` و`coursesIO`

**الملفات:** جديد `app/src/features/courses/useCourses.js`، و`app/src/data/cloud/coursesIO.js`، و`app/src/data/offline/coursesIO.js`. يُعدَّل `useCloudDataLayer.js` و`useOfflineDataLayer.js` (إرجاع `coursesIO` وحده)، و`StaffSystem.jsx` (الاستدعاء، والتصدير، والاستيراد). القبول `scratch/v11/courses-cloud.cjs` فوق الخادم الوهمي في `cloud.cjs`.

**يستهلك:** `sanitizeCoursesData` و`relinkPeople` و`EMPTY_COURSES`.
**تنتج:**
```js
coursesIO.load()            // Promise<{ ok: true, data } | { ok: false, reason: 'denied' | 'network' }>
coursesIO.save(data, base)  // Promise<{ ok: true, data } | { ok: false, reason: 'conflict' | 'denied' | 'network' }>؛ base = rev الذي بُني عليه
useCourses({ coursesIO, enabled, staff })
  // → { data, status: 'off'|'loading'|'ready'|'denied'|'error', saveState: 'saved'|'saving'|'pending'|'conflict', savedAt, update(fn), replaceAll(data), reload() }
```

- [ ] **2.1 السحابية:** `courses_data/current` عبر `cloudFetch`. الحفظ: قراءة مع `X-Firebase-ETag`، فإن خالف `rev` الأساس فـ`conflict`، وإلا `PUT` بـ`if-match` و`rev + 1`، والرد 412 `conflict`. والعقدة الفارغة `rev` فيها 0. الرد 401 أو 403 `denied`.
- [ ] **2.2 النسخة اليومية:** بعد أول حفظ ناجح في اليوم `PUT` إلى `courses_data/history/<localDateStr()>`، ثم `?shallow=true` وحذف ما زاد على آخر 30. فشلها لا يُفشل الحفظ.
- [ ] **2.3 الأوفلاين:** المفتاح `coursesData` في `safeStorage` بالعقد نفسه.
- [ ] **2.4 `useCourses`:** `enabled` = `currentUserRole === 'admin'`. يحمّل مرة بعد الدخول (ليظهر تنبيه المشاركة قبل فتح القسم)، ثم `relinkPeople` كلما تغيّر الملاك. `update` ينسخ ولا يعدّل في المكان، والحفظ بعد 800ms في طابور واحد: لا حفظان معاً.
- [ ] **2.5 غير المحفوظ:** قبل كل إرسال تُكتب نسخة في `coursesPending` (ومعها `rev` الأساس) وتُمسح بعد النجاح. عند `network` يُعاد مع حدث `online` وعند التحميل التالي. عند `conflict` لا يُكتب شيء: شريط «تغيّرت بيانات الدورات من جهاز آخر» بزرين: «اعرض الأحدث» و«احتفظ بنسختي» (يحفظ فوق الأحدث بعد تأكيد).
- [ ] **2.6 الخروج:** حين يصير `enabled` خطأً تُمحى الحالة من الذاكرة، ويبقى `coursesPending` وحده إن وُجد ولا يُعرض لغير المدير.
- [ ] **2.7 النسخة الاحتياطية:** `exportBackupJSON` تضيف `coursesData` إن كان `status === 'ready'`. وعند استيراد ملف فيه المفتاح والمستخدم مدير: سؤال مستقل «في الملف بيانات دورات لـN منتسب. هل تستبدل الحالية؟» ثم `replaceAll`. الملف بلا المفتاح لا يمسّها، و«مسح قاعدة البيانات» لا يمسّها.
- [ ] **2.8 قاعدة Firebase** لأسامة، تُلصق بجانب `audit_log` قبل أول استعمال، وتُحفظ في الذاكرة `firebase-rules-live` بعد لصقها:

```json
"courses_data": {
  ".read": "auth != null && root.child('roles').child(auth.uid).child('role').val() === 'admin'",
  ".write": "auth != null && root.child('roles').child(auth.uid).child('role').val() === 'admin'"
}
```
قبل لصقها تعرض الشاشة «قاعدة الدورات لم تُضف إلى السحابة بعد» (نصها في `editionTexts` السحابية)، ولا تعرض قائمة فارغة.

- [ ] **2.9 القبول:** (أ) حفظ ثم إعادة تحميل يعيد البيانات نفسها. (ب) قطع الشبكة، تعديل، تحديث الصفحة، عودة الشبكة: التعديل محفوظ. (ج) `rev` تغيّر في الخادم: `conflict` ولا كتابة. (د) الإداري والمنظم والمستعرض: صفر طلبات إلى `courses_data`. (هـ) سيناريوهات `cloud.cjs` القائمة كلها ناجحة، وطلبات `system_bundle` بلا تغيير. (و) `grep -c "firebaseio\|identitytoolkit\|AIza" dist/offline/hr-offline.html` يساوي 0.
- [ ] **2.10** الالتزام: `Courses: separate store with conditional save, daily copy and backup`.

---

### المهمة 3: القسم في التنقل، و«مسار الترقية»، والنقل من القديم

**الملفات:** جديد `features/courses/PathScreen.jsx`، و`features/courses/PersonPath.jsx`، و`features/courses/oldImport.js`، و`styles/courses.css` (يُستورد في `editions/*/main.jsx` بعد `people.css`). يُعدَّل `navSections.js` و`SideRail.jsx` و`GlobalSearch.jsx` و`StaffSystem.jsx`. القبول `scratch/v11/courses-path.cjs`.

**تنتج:** `sectionsFor(role)` في `navSections.js`؛ و`readOldBackup(json, staff, data, today) → { data, matched, unmatched: [{ name, jobNumber }], skippedDates: string[], review: string[] }`.

- [ ] **3.1 التنقل:** قسم `{ id: 'courses', icon: '🎓', label: 'الدورات', adminOnly: true }` بعد «السلامة»، بتبويبين: `courses` «ترشيح الشهر» و`courses-path` «مسار الترقية» (`view: 'courses'`، و`sub: 'path'` للثاني). `sectionsFor(role)` تُسقط `adminOnly` لغير `admin`، ويقرؤها الشريط والبحث. يُحدَّث تعليق رأس الملف عن الدورات.
- [ ] **3.2 الرابط المباشر:** بعد `useDataLayer` أثر يعيد غير المدير من تبويب `adminOnly` إلى الرئيسية بـ`goHome`، والرسم نفسه مشروط بـ`currentUserRole === 'admin'`. سبعة بنود في شريط الهاتف 390 تظهر بأسمائها بلا تمرير.
- [ ] **3.3 القائمة:** شريط ثابت بلا صندوق بحث ثانٍ (في v11 بحث واحد في الشريط العلوي: التبويب `search: 'table'` فيصفّي القائمة، واختيار اسم وأنت في القسم يفتح مساره)، وفلاتر الحالة: «الكل»، «ترقية جديدة بلا تاريخ»، «بلا تاريخ آخر تغيير»، «تنقصه دورات»، «مكتمل»، بأعدادها. الترتيب: «ترقية جديدة» ثم «بلا تاريخ» ثم النسبة تنازلياً، والدرجة الأولى آخراً (لا ترقية بعدها، ولا تُعدّ «بلا تاريخ»). الصف كما في §4.2 من المواصفة: الاسم، والعنوان، والدرجة ← التالية، والموعد، وشريط المدة، والخانات (✔ ◐ ○ ومعها نص).
- [ ] **3.4 تفاصيل الصف (`PersonPath`):** «تاريخ آخر تغيير» بـ`DateField` (لا يقبل المستقبل ولا ما قبل التعيين) ويكتب `gradeOfDate` = الدرجة الحالية. تصحيح الدرجة بقائمة، ومعها «حسب العنوان»؛ والتصحيح ليس ترقية، فيتبعه `gradeOfDate` وقيود الدرجة نفسها. الدورات السابقة: إضافة (اسم، وفئة مستنتجة قابلة للتغيير، وتاريخان اختياريان) بحالة `attended`، وحذف بتأكيد. دورات الدرجات السابقة مطوية تحتها. تذكيرات الدرجتين 3 و2.
- [ ] **3.5 النقل:** «⋯» ثم «نقل من النظام القديم»، يقرأ ملف `{ version: 2, emps }`. المطابقة بـ`normalizeJobNumber(empNo)`. تنتقل `date` مع `grade` القديمة في `gradeOfDate`، و`completedCourses` بحالة `attended`، و`nominatedCourses` بحالة `nominated` بلا تاريخين. لا يُستبدل تاريخ موجود، ولا يتكرر قيد (الاسم والدرجة) عند إعادة النقل. صاحب الدرجة الخامسة الذي تاريخه يساوي تعيينه وخدمته 4 سنوات فأكثر لا يُنقل تاريخه (القديم يملؤه آلياً، والمواصفة 5.4 تطلب إدخاله). ومن بلغ 100% بلا دورات يُعرض في «راجع تاريخه»، لأن مزامنة القديم تُبقي للمترقّي تاريخ درجته السابقة وتصفّر دوراته. ومن عنوانه لم يتغيّر ودرجته في القديم تخالف عنوانه تُنقل درجته تصحيحاً يدوياً، إلا «رئيس…» و«معاون…» المكتوبتين كاملتين (خطأ القاعدة القديمة). قبل الحفظ نافذة: «طوبق N، ولم يُطابَق M» وأسماؤهم.
- [ ] **3.6 القبول:** مدير يرى القسم، والأدوار الثلاثة الأخرى لا تراه ولا تجده في البحث، و`#/courses` يعيدهم إلى الرئيسية. منتسب تغيّر عنوانه من «مهندس» إلى «مهندس أقدم» في الملاك يظهر فوراً في «ترقية جديدة بلا تاريخ». نقل ملف مصطنع مرتين يعطي النتيجة نفسها. لقطات 1280×552 و390 نهاراً وليلاً.
- [ ] **3.7** الالتزام: `Courses: admin-only section, promotion path and one-time import from the old tool`.

---

### المهمة 4: «ترشيح الشهر»

**الملفات:** جديد `features/courses/MonthScreen.jsx`، و`features/courses/CourseForm.jsx`، و`features/courses/CourseCard.jsx`، و`features/courses/pasteCourses.js`. يُعدَّل `StaffSystem.jsx`. القبول `scratch/v11/courses-month.cjs`.

**يستهلك:** `proposeMonth` و`nominationReason` و`coursePeople`. **تنتج:** `parsePastedCourses(text, month) → { rows: MonthCourse[], errors: [{ line, text }] }`.

- [ ] **4.1 الشريط:** `MonthStepper`، و«➕ دورة»، و«الحد الأدنى للنسبة» (يُحفظ مع الشهر)، وشارة الحفظ. زر «الكتاب الرسمي» يأتي مع المهمة 5 ولا يظهر قبلها. الشهر الافتراضي الحالي، ويبقى الشهر المختار عند التنقل بين التبويبات. الحد الأدنى قائمة: بلا حد، ثم 50 إلى 90%.
- [ ] **4.2 إضافة دورة:** الاسم، ومن، وإلى، والمكان، وحضورية أو عن بعد، والمقاعد (الافتراضي 1)، والفئة. النهاية لا تسبق البداية. وتبويب «لصق من Excel»: كل سطر `الاسم ⇥ من ⇥ إلى ⇥ المكان ⇥ المقاعد`؛ التاريخ بـ`parseExcelDate` بعد فحص الصيغة (سنة/شهر/يوم أو يوم/شهر/سنة أو بشرطات، وبالأرقام العربية أيضاً)، لأنها تقرأ «10» تشرين الأول 2001 وتقبل 31/2؛ ورقم يوم وحده يُقرأ من الشهر المعروض، واليوم غير الموجود في التقويم خطأ. دورة تبدأ في شهر غير المعروض تُقبل مع تنبيه. تُعرض الأسطر للمراجعة قبل الحفظ، والسطر الخطأ يُسمّى سببه ولا يُسقط بصمت.
- [ ] **4.3 البطاقة:** كما في رسم §4.1: الرأس والمقاعد «3 من 4»، ثم الجالسون (رقم، واسم ثلاثي، وعنوان، ونسبة أو «يدوي»، والسبب، و«رفع»)، ثم «الانتظار» بأول ثلاثة و«عرض الكل»، ثم «مستبعد للتعارض» ومعه «رشّحه رغم ذلك». الاقتراح يُحسب بـ`useMemo` ولا زر توليد.
- [ ] **4.4 التعديل اليدوي:** «رفع» يضيف إلى `removed` ويظهر «تراجع». الإضافة ببحث داخل البطاقة: كل نتيجة معها سببها من `nominationReason`، وغير المؤهل يُضاف بعد تأكيد يذكر السبب. ومن أُضيف يدوياً إلى دورة أخرى تتقاطع تواريخها لا يُضاف، ويُسمّى له اسمها؛ أما المقترح فيها فينتقل منها بعد تأكيد. و«تراجع» عن الرفع لا يمنعه إلا المقعد اليدوي المتقاطع. ومن هو مقترح في دورة لا تتقاطع يُثبَّت فيها أيضاً بعد التأكيد، وإلا سقط منها بصمت لأن اليدوي يسبق الاقتراح. وتعديل تاريخ دورة بعد الإضافة قد يُحدث التقاطع، فيظهر تنبيه في صف الاسم. والعقد والحرفي يُعرض سببهما بلا زر إضافة. والمضاف رغم سبب يبقى سببه ظاهراً في صفه. إضافة من سبق رفعه تلغي الرفع. ومن لا سجل له يُنشأ له سجل برقمه واسمه عند إضافته أو رفعه، وإلا لا يلحقه `relinkPeople` بعد استيراد يغيّر المعرّفات.
- [ ] **4.5 «لماذا لم يُرشَّح؟»:** البحث العلوي نفسه لا صندوق ثانٍ (كقرار 3.3): اختيار اسم وأنت في «ترشيح الشهر» يعرض له فوق البطاقات سطراً لكل دورة في الشهر: مقعده، أو ترتيبه في الانتظار، أو «رفعته أنت»، أو سببه من `nominationReason`، أو نسبته دون الحد الأدنى إن كان مؤهلاً، ومعه رابط «مساره».
- [ ] **4.6 القبول:** إضافة دورة تُظهر الأسماء فوراً. رفع الأول يُصعد أول المنتظرين. حذف منتسب من الملاك يُخفيه، ومنتسب جديد مؤهل يظهر. لصق ثلاثة أسطر أحدها بتاريخ خطأ: اثنان يُقبلان والثالث يُسمّى. اللقطات كما في 3.6.
- [ ] **4.7** الالتزام: `Courses: monthly nominations with a reason for every name`.

---

### المهمة 5: الكتاب، والاعتماد، وتأكيد المشاركة

**الملفات:** جديد `features/courses/CourseLetterModal.jsx`، و`features/courses/letterWord.js`، و`features/courses/ConfirmAttendance.jsx`. يُعدَّل `domain/courses.ts` و`MonthScreen.jsx` و`StaffSystem.jsx` (`navAlerts`). القبول `scratch/v11/courses-letter.cjs`.

**تنتج في `domain/courses.ts`:**
```ts
// CourseEntry يزيد: title?: string; gradeDate?: string; seat?: number  (لقطة الاعتماد؛ تبقيها sanitizeCoursesData)
export interface ApprovedRow { empId: string; name: string; jobNumber: string; emp: Employee | null; entry: CourseEntry; vacated: boolean }
export const approveMonth: (data: CoursesData, monthKey: string, people: CoursePerson[], now: string) => CoursesData;
export const unapproveMonth: (data: CoursesData, monthKey: string) => CoursesData | null;   // null إن تأكدت مشاركة أي اسم أو غيابه
export const approvedNominees: (data: CoursesData, monthKey: string, staff: Employee[], today: string) => Record<string, ApprovedRow[]>;   // بترتيب seat
export const approvedProposal: (data: CoursesData, monthKey: string, people: CoursePerson[], staff: Employee[], today: string) => Proposal;
export const addApproved: (data: CoursesData, monthKey: string, courseId: string, persons: CoursePerson[], replaceId?: string) => CoursesData;
export const removeApproved: (data: CoursesData, monthKey: string, courseId: string, empId: string) => CoursesData;
export const pendingAttendance: (data: CoursesData, today: string, staff: Employee[]) => Array<{ empId: string; name: string; entry: CourseEntry }>;
export const setAttendance: (data: CoursesData, items: Array<{ empId: string; entryId: string }>, status: EntryStatus) => CoursesData;   // nominated = تراجع
export const courseDateLabel: (from: string, to: string) => string;   // '10 - 21 / 1 / 2027' أو '28 / 1 - 8 / 2 / 2027' أو '10 / 1 / 2027' أو '28 / 12 / 2026 - 8 / 1 / 2027'
```

- [ ] **5.1 الاعتماد يجمّد القائمة:** `approveMonth` يكتب لكل جالس قيداً `nominated` فيه `courseId` و`month` ودرجته، ولقطة عنوانه وتاريخ آخر تغييره، و`seat` (ترتيبه في دورته، لأن Firebase تعيد المفاتيح بترتيبها هي)، ويحدّث في سجله اسمه ورقمه من الملاك، ثم `approvedAt` = يوم الاعتماد. شهر معتمد لا يُعتمد ثانية. بعده تعرض الشاشة والكتاب القيود لا الاقتراح، بالعنوان المجمّد. رقم الهاتف والبريد وحدهما من الملاك الحي.
- [ ] **5.2 التعديل بعد الاعتماد:**
  - «رفع» يحذف القيد ويضيف إلى `removed`، و«تراجع» يعيده آخر القائمة. الإضافة تكتب القيد وتضيف إلى `added` أيضاً، فيبقى الاسم بعد «إلغاء الاعتماد». لا يصعد أحد تلقائياً: القائمة لا تتغير إلا بيده.
  - `approvedProposal` بشكل `proposeMonth` نفسه، فتعمل به البطاقة و«لماذا؟»: الجالسون من القيود بسبب «مرشح معتمد»، والانتظار والتعارض ممن لا قيد لهم في هذا الشهر بأي حالة.
  - مقعد شاغر في دورة لم تبدأ (`from >= today`) وفيها منتظرون: سطر «مقعد شاغر: (اسم) 88%» و«أضفه من الانتظار»، وعند تعدد المقاعد بعددها دفعة واحدة. بهذا تُملأ أيضاً دورة تصل بعد الاعتماد، فلا يُلغى اعتماد الشهر لأجلها.
  - المقعد في دورة أخرى متقاطعة يمنع الإضافة كاليدوي («ارفعه منها أولاً»)؛ فلا انتقال بين دورتين معتمدتين بتأكيد.
  - تعديل الدورة يحدّث الاسم والفئة والتاريخين في قيودها كلها. حذفها ممنوع ما دام لها قيد، والرسالة تسمّي المخرج («ارفع أسماءها» أو «ألغِ الاعتماد»).
  - إجازة سُجّلت بعد الاعتماد وتتقاطع مع الدورة، أو درجة تغيّرت: تنبيه في صف الاسم ولا يخرج من القائمة.
  - من تأكدت مشاركته أو غيابه تظهر حالته في صفه ومعها «تراجع» بدل «رفع».
  - «إلغاء الاعتماد» في «⋯» الشريط بتأكيد يذكر أن الاقتراح يُحسب من الملاك الحالي؛ وإن تأكدت مشاركة أحد فرسالة تقول ذلك. والحد الأدنى للنسبة يختفي بعد الاعتماد.
- [ ] **5.2ب المنقول بعد الاعتماد** (`emp` = `null`): إن لم تبدأ الدورة فـ`vacated`: «نُقل، مقعده شاغر» مع «أحلّ (أول المنتظرين) محله» (يأخذ `seat` نفسه) و«أزله»، ولا يدخل الكتاب، ويذكر رأس النافذة اسمه. وإن بدأت فهو «نُقل» ويبقى في الكتاب.
- [ ] **5.3 نافذة الكتاب** بنمط `WaterMemoModal` (`preview-overlay` و`paper-sheet` و`window.print()`)، وبنص الكتاب القديم:
  - الرأس: الشعار، وجمهورية العراق، و`org.ministry`، و`org.companyLegal`، و`org.section`، والأسطر الإنجليزية كما في القديم؛ و«رمز التشكيل: BOC-ED-07-01» والعدد والتاريخ منقّطين.
  - «إلى/ » + `org.department`، ثم «م/ دورات شهر كانون الثاني / 2027».
  - «ندرج لكم في الجدول أدناه أسماء مرشحي » + `org.section` + « للدورات شهر … .»
  - الأعمدة: ت، الاسم، الرقم الوظيفي، العنوان الوظيفي، اسم الدورة، تاريخ الدورة، المكان، (رقم الهاتف إن كانت بينها دورة عن بعد، ويُملأ لأصحابها، من `mobile` بصفره وبلا فراغات)، (البريد الإلكتروني باختيار)، آخر تغيير. الناقص «—». الترتيب: دورات الشهر بترتيبها ثم `seat`.
  - «مع التقدير»، «مسؤول الشعبة» من `org.terms`، «نسخة منه إلى: الإضبارة الداخلية للحفظ»، واسم المُعِدّ وتاريخه: حقل في رأس النافذة، أوله اسم المستخدم ثم آخر ما كُتب على هذا الجهاز، والفارغ لا يُطبع.
  - الخلايا تُعدَّل قبل الطباعة ولا تغيّر السجل، ويبقى تعديلها عند الاعتماد وعند تبديل البريد أو الدورة، ويدخل Word. لا توقيع للنظام في الورقة.
  - بعد الاعتماد وفي الشهر أكثر من دورة: قائمة «الدورات: الكل» أو دورة واحدة، لكتاب تكميلي بدورة وصلت لاحقاً.
- [ ] **5.4 الأزرار:** «📄 الكتاب الرسمي» في الشريط يظهر حين يكون في الشهر جالس. في النافذة قبل الاعتماد «اعتماد وطباعة» و«اعتماد وتنزيل Word»، وبعده «طباعة» و«Word». المعتمَد هو المعروض في النافذة حرفياً (لقطة المنتسبين لحظة فتحها). لا طباعة إن رفض `update` الحفظ أو كانت الحالة `conflict`. إلغاء نافذة الطابعة لا يلغي الاعتماد. `letterWord.js` يبني HTML بامتداد `.doc` من الخلايا المعروضة وكل نص فيه مُهرَّب، بلا مكتبة. إن لم يعرض Word الشعار من data URI فملف MHTML بالامتداد نفسه. الاسم `ترشيح_الدورات_2027-01.doc`.
- [ ] **5.5 تأكيد المشاركة:** `pendingAttendance` قيود `nominated` التي مضى `to` فيها (`to < today`) أو بلا تاريخ (المنقولة من القديم)، ولمن هم في الملاك وحدهم (المنقول يختفي، المواصفة 5.9). شريط أعلى «ترشيح الشهر» لكل الشهور: مجموعة لكل دورة (الأقدم أولاً وبلا تاريخ آخراً)، «شارك الكل»، ولكل اسم «لم يشارك»؛ أول ثلاث مجموعات ثم «عرض الكل». بعد كل تسجيل سطر بما سُجّل ومعه «تراجع». العدد في `navAlerts.courses` بعنوان «N مرشحاً ينتظرون تأكيد المشاركة» بصيغة العدد الصحيحة، ونقره يفتح التبويب.
- [ ] **5.6 القبول:** اعتماد ثم ترقية أحد الأسماء وإجازة آخر: القائمة والكتاب لا يتغيران، والترتيب نفسه بعد إعادة التحميل. منقول قبل البدء: مقعده شاغر وخارج الكتاب، والإحلال يأخذ مكانه. دورة تُضاف بعد الاعتماد تُملأ من الانتظار. الطباعة قبل تأكيد المشاركة لا تُكمل خانة. «لم يشارك» يعيده إلى اقتراح الشهر التالي. «إلغاء الاعتماد» يعيد الاقتراح، ويُرفض بعد تأكيد. PDF للكتاب بورقة A4 طولية يُقارَن بكتاب النظام القديم على البيانات نفسها: الأعمدة والنصوص متطابقة. الورقة بيضاء في الوضع الليلي. و`.doc` يُفتح في Word ومعه الشعار. الملاك لا يتغير، وسيناريوهات المهام 1 إلى 4 تبقى ناجحة.
- [ ] **5.7** الالتزام: `Courses: official letter, frozen approved list and attendance confirmation`.

---

### المهمة 6: الدليل والتحقق والتسليم (الجلسة الرئيسية)

- [ ] **6.1** موضوع «🎓 الدورات» في `helpTopics.js` للمدير وحده (`helpGroups` تأخذ الدور)، وبند في `نظام_ادارة_الملاك_الدليل_الشامل_للقواعد.md` ودليل الصلاحيات، والإصدار `v11.1` في مواضعه السبعة (`grep -rn "v11.0" app/src app/hr-*.html`).
- [ ] **6.2** `npm run typecheck`، وفحص الأسماء الساقطة على `StaffSystem.jsx` و`features/*/*.jsx`، و`compare-ui-strings` للنسختين: لا نقص. ثم `npm run build`.
- [ ] **6.3** إعادة سكربتات القبول الخمسة كلها، و`cloud.cjs` بثلاث مجموعات، و`help.cjs`، و`contrast.cjs`.
- [ ] **6.4** مراجعة Codex للالتزامات (خاصة 1 و2 و5)، وAntigravity للشاشات، وKimi لسيناريوهات الشهر. تُراجع النتائج وتُسجَّل ويُصلح المقبول.
- [ ] **6.5** نسختا سطح المكتب. ثم تجربة أسامة: لصق القاعدة، ونقل نسخته القديمة، وشهر كامل بجانب النظام القديم. والرفع بكلمته.

## ما تغطيه الخطة من المواصفة
§4.1 المهمتان 4 و5 · §4.2 المهمة 3 · §4.3 المهمة 5 · §5 المهمة 1 (والبند 9 في 1.8 و5.2) · §6 المهمة 2 · §7 المهمة 3.5 · §8 المهمة 6.1.
