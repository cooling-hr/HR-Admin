# الواجهة الرئيسية وتبويبات الأقسام — خطة التنفيذ

> **للمنفّذ:** نفّذ المهام بالترتيب، والتزام مستقل بعد كل مهمة. الخطوات بمربعات (`- [ ]`). المهام 1–4 لوكيل `implementation`، والمهمة 5 (الحركة) للجلسة الرئيسية بعدها.

**الهدف:** واجهة رئيسية بخمسة أقسام تُفتح منها كل وظيفة بنقرة، وداخل القسم تبويباته وحده.

**البنية:** حالة تنقل واحدة `navTab` مصدرها `location.hash`، ومنها يُشتق `view` و`unitsSubView` (لا `setView` ولا `setUnitsSubView` بعد اليوم). الأقسام والتبويبات قائمة واحدة في `navSections.js` تقرؤها الرئيسية والشريط. الشاشات المكدّسة تُفصل إلى مكوّنات بلا تغيير في حساباتها.

**التقنيات:** React 18، Vite، Tailwind 3.4.17. لا مكتبة جديدة.

**المواصفة:** `docs/superpowers/specs/2026-12-24-home-navigation-design.md` (اقرأها أولاً، §9 للمهمة 5).

## قيود عامة

- لا تغيير في البيانات أو الحسابات أو الصلاحيات أو المزامنة أو قوالب الطباعة أو ملفات Excel.
- قيم `view` القائمة تبقى حرفياً (`all`, `morning`, `shift`, `contract`, `evaluation`, `maa`, `safety`, `units`, `dashboard`)، والتصدير والمعاينة يعتمدان عليها. الجديد: `home` و`files`.
- كل مكوّن بصيغة `({ ctx }) => { const {...} = ctx; ... }`. اسم جديد يُضاف إلى التفكيك وإلى `ctx` عند موضع الاستدعاء معاً. الحالة تبقى في `StaffSystem.jsx`.
- الألوان من رموز التصميم (`var(--surface)`, `var(--ink)`, `var(--border)`, `var(--action)`, `var(--action-tint)`, `var(--action-ink)`, `var(--surface-muted)`) لأنها تتبدل ليلاً وحدها. لون آخر يُكتب معه `dark:`. أسماء أصناف Tailwind كاملة.
- لا اسم شعبة أو وحدة حرفياً؛ من `org`.
- الأوفلاين بلا أي ذكر لـ Firebase في الملفات المشتركة.
- لا اختبارات آلية (قرار أسامة). التحقق في نهاية كل مهمة:
  1. `cd app && npm run typecheck`
  2. فحص الأسماء الساقطة: `npx tsc --noEmit --allowJs --checkJs --jsx react-jsx --moduleResolution bundler --module esnext --target es2022 --skipLibCheck src/app/StaffSystem.jsx src/features/*/*.jsx src/ui/*.jsx 2>&1 | grep -E "TS2304|TS2552|TS18004"`؛ المقبول وحده `XLSX` و`saveAs` و`__BUILD_ID__`.
  3. `npm run build`
- الالتزام بلا سطر Co-Authored-By. **ممنوع `git push`.** لا يُضاف إلى الالتزام أي ملف غير متتبَّع قديم (`.ai-hub.json*`، ملف `.docx`): أضف الملفات بأسمائها، لا `git add -A`.
- التعليقات بالعربية، قصيرة، تقول السبب. التعليق الذي يصف الشكل القديم يُحدَّث أو يُحذف.

## محل الانتباه في المراجعة

1. رمز غير معروف في العنوان (`#/xyz`) أو تحديث الصفحة داخل تبويب ← الرئيسية بعد الدخول، لا شاشة فارغة.
2. الرجوع ونافذة تعديل مفتوحة ← النافذة تبقى بما كُتب فيها.
3. مختارون للترشيح لم يُحفظوا ثم خروج من التبويب ← يبقون، و«⏳ العدد» ظاهر على التبويب وفي الرئيسية.
4. نص بحث أو تصفية متروكة في «قائمة التجهيز» ← لا تُنقص أعداد «إحصاء المقاسات».
5. قاعدة بيانات فارغة ← لا شاشة بيضاء في «الاستعلام والإحصاءات»، بل سطر يدل على «استيراد وتصدير».

---

### المهمة 1: التنقل والواجهة الرئيسية والشريط

**الملفات:**
- إنشاء: `app/src/features/shell/navSections.js`، `app/src/features/shell/NavBadge.jsx`، `app/src/features/home/HomeScreen.jsx`، `app/src/ui/FilterPills.jsx`
- إعادة كتابة: `app/src/features/shell/AppNav.jsx`
- تعديل: `app/src/app/StaffSystem.jsx`، `app/src/features/shell/AppHeader.jsx`، `app/src/features/units/UnitsScreen.jsx` (السطر 348 وحده)، `app/src/ui/SearchBox.jsx:189`، `app/src/features/dashboard/DashboardScreen.jsx` (حذف التنبيهات)

**ينتج:**
- `navSections.js`:
  - `NAV_SECTIONS: { id, icon, label, tabs: { id, icon, label, title?, view, sub?, search? }[] }[]`، و`search` إحدى `'table' | 'units' | undefined`.
  - `findTab(id) → { section, tab, index } | null`
  - `tabHref(id) → '#/' + id`، و`tabHref('home') → '#/'`
  - `tabFromHash(hash) → string` (رمز تبويب معروف، وإلا `'home'`)
- في `StaffSystem`: `navTab`، `staffFilter`/`setStaffFilter`، `openTab(id)`، `goHome()`، `navBadges`.
- `NavBadge({ tabId, count, onDark })`، `FilterPills({ ariaLabel, options: {value,label,title?}[], value, onChange })`.

**القائمة (بهذا الترتيب وهذه النصوص):**

| القسم `id` | الأيقونة والاسم | التبويبات: `id` · أيقونة · اسم · `view`/`sub` · `search` |
|---|---|---|
| `people` | 👥 المنتسبون | `staff` 🗂️ الملاك `all` table · `unit-roster` 🏢 ملاك الوحدات `units`/`roster` units · `evaluation` ⭐ التقييم `evaluation` table |
| `attendance` | 🕒 الدوام | `daily` 📋 الموقف اليومي `units`/`dailyStatus` units · `time` 📊 ضبط الوقت `units`/`periodReport` units · `overtime` ⏱️ العمل الإضافي `units`/`overtime` units · `nominate` 🎯 ترشيح المناوبين `units`/`nominate` units · `meals` 🍽️ إطعام المناوبين `units`/`dutyMeals` بلا بحث |
| `water` | 💧 الماء | `water` 📃 قائمة الشهر `maa` table · `water-excluded` 🚫 المستبعَدون `maa`/`excluded` · `water-memo` 🖨️ استمارة التجهيز والمذكرة `maa`/`memo` |
| `safety` | 🦺 تجهيزات السلامة | `safety` 📃 قائمة التجهيز `safety` table · `safety-sizes` 📏 إحصاء المقاسات `safety`/`sizes` |
| `data` | 💾 البيانات | `query` 🔎 الاستعلام والإحصاءات `dashboard` · `files` 📁 استيراد وتصدير `files` |

انقل إلى أعلى `navSections.js` سبب فصل الماء عن السلامة والتقييم عن الملاك من تعليقات `AppNav.jsx` الحالية (حدّ مسؤولية وصلاحية).

- [ ] **1.1 الحالة في `StaffSystem.jsx`:** بدل `useState('dashboard')`:

```js
const [navTab, setNavTab] = useState('home');
const [staffFilter, setStaffFilter] = useState('all'); // all | morning | shift | contract، تبقى عند العودة إلى الملاك
const activeNav = findTab(navTab); // null في الرئيسية
const view = !activeNav ? 'home' : navTab === 'staff' ? staffFilter : activeNav.tab.view;
```

  و`unitsSubView` في موضعه (قرب 242) قيمة مشتقة: `sub` التبويب إن كان `view === 'units'` وإلا `'roster'`. احذف `setView` و`setUnitsSubView` و`sectionMemory`.
  - `openTab(id)`: يكتب `window.location.hash = tabHref(id)` فقط. الحالة تتبدل من مستمع `hashchange` وحده.
  - `goHome()`: `history.replaceState(null, '', location.pathname + location.search)` داخل `try/catch`، ثم `setNavTab('home')`.
  - تأثير بعد تعريف `showWelcome`: حين يصير `false` (دخول ناجح) يُستدعى `goHome()`. فتحديث الصفحة وتبديل المستخدم يبدآن من الرئيسية.
  - مسح القاعدة (قرب 4494): `goHome()` بدل `setView('dashboard')`.
- [ ] **1.2 التأثيرات:** تأثير التمرير إلى أعلى (170) وتأثير الحركة (191) يعتمدان على `[navTab, view]`. تأثير 643 يبقى فيه تصفير `selectedSafetyIds` و`bulkSafetyDate` باعتماد `[navTab]`، ويُحذف منه سطر `setUnitsSubView`.
- [ ] **1.3 التركيز:** تأثير على `[navTab]` يحفظ التبويب السابق في مرجع. إن كان `document.activeElement` هو `body` أو فارغاً: في الرئيسية يركّز على `[data-nav-tab="<السابق>"]`، وفي القسم على `nav [aria-current="page"]`، بـ`preventScroll`. (بالفأرة يعيد `SearchBox` المؤشر إلى البحث بعد 60ms، وهذا مقصود.)
- [ ] **1.4 `navBadges`:** `{ staff: stats.total, evaluation: stats.evaluation, water: stats.maaMorning + stats.maaShift, safety: stats.safety, overtime, nominate: nominateBasket.length, 'water-excluded' }`. حين تكون `stats.total === 0` كلها `null`. الأربعة الأولى تظهر دائماً، والثلاثة الباقية `null` إن كانت صفراً. `overtime` = معرّفات `overtimeIds` عدا من هو مناوب في `staffToday` (الشاشة تُخرجهم تلقائياً حين تُفتح، فلا يختلف العددان). `water-excluded` = عدد `staffWater` الموجودين في `excludedWaterIds`.
- [ ] **1.5 `NavBadge`:** `nominate` يُكتب «⏳ العدد» بلون كهرماني (`bg-amber-100 text-amber-900`، وليله `dark:!bg-amber-900/40 dark:!text-amber-200`) و`title="مختارون لم يُحفظوا"`. غيره حبّة `bg-[var(--action-tint)] text-[color:var(--action-ink)]`. `count == null` لا يُرسم.
- [ ] **1.6 `HomeScreen`** (`ctx`: `confirmHijriHolidayStart, navBadges, pendingHijri, showBackupWarning, stats, upcomingHolidays`). من أعلى: تنبيه النسخة الاحتياطية «⚠️ لم تُؤخذ نسخة احتياطية منذ أكثر من 7 أيام.» ومعه رابط «افتح استيراد وتصدير»؛ ثم `HolidayAlerts` كما هو؛ ثم إن كانت `stats.total === 0` سطر «لا بيانات منتسبين بعد. ابدأ من «استيراد وتصدير»» برابطه؛ ثم الصناديق.
  - الشبكة: `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 max-w-7xl mx-auto`.
  - الصندوق `<section class="home-card" data-section={id}>`: سطح أبيض وحدّ و`rounded-2xl`. رأسه `<h2>` فيه رابط أول تبويب، `bg-[#4338ca] hover:bg-[#3730a3] text-white text-center py-4`، والأيقونة `<span aria-hidden class="home-card-icon block text-4xl">` فوق الاسم `text-lg font-black`.
  - تحته `<ul>` من روابط `<a href={tabHref(id)} data-nav-tab={id} class="home-card-row ...">`: أيقونة، ثم الاسم `text-sm font-bold`، ثم `NavBadge` في آخر السطر (`ms-auto`)، ارتفاع لا يقل عن 44px، وخلفية `var(--action-tint)` عند المرور.
  - المرجع البصري: `C:\Users\asalz\OneDrive\Desktop\واجهة_رئيسية_تجريبية.html`.
- [ ] **1.7 `AppNav`** (`ctx`: `navBadges, navTab, observeNavHeight, openNewEmployee, periodSearchQuery, search, setPeriodSearchQuery, setSearch, setStaffFilter, staffFilter, stats`). في الرئيسية يعيد `null`. وإلا `<nav ref={observeNavHeight} aria-label="تبويبات القسم">` ملتصق (`sticky top-0 z-30`)، وفي سطر واحد بـ`flex flex-wrap items-center gap-x-3 gap-y-2 max-w-7xl mx-auto`:
  - رابط «🏠 الرئيسية» إلى `#/`.
  - اسم القسم: `<span id="nav-section-label">` بخلفية `bg-indigo-600 text-white`، وليس زراً.
  - التبويبات: حاوية `nav-tabs w-full sm:w-auto min-w-0 overflow-x-auto` بـ`role="group" aria-labelledby="nav-section-label"`، وداخلها صف `relative flex min-w-max gap-1` من روابط `<a class="nav-tab ..." href aria-current title>` فيها أيقونة واسم `text-sm font-bold whitespace-nowrap px-2.5 py-2 rounded-lg` و`NavBadge`. النشط خلفيته `var(--action-tint)` ولونه `var(--action-ink)`. لا يُخفى شريط التمرير: إخفاؤه كان يُخفي أواخر التبويبات بلا دليل.
  - التبويب النشط يُمرَّر إلى الظهور عند تغيّر `navTab` (`scrollIntoView({ block: 'nearest', inline: 'center' })`).
  - `SearchBox primary` إن كان للتبويب `search`: `table` ← `search/setSearch`، و`units` ← `periodSearchQuery/setPeriodSearchQuery`. نص `aria-label`: «بحث بالاسم أو الرقم الوظيفي في {اسم التبويب}».
  - في `staff` وحده سطر ثانٍ بفاصل علوي: `FilterPills` بخيارات `الكل (n) / صباحي (n) / مناوب (n) / عقود (n)` من `stats`، وزر «+ إضافة موظف» (`Button`، ومعه `openNewEmployee`).
- [ ] **1.8 `FilterPills`:** `role="group"`، وقبل الحبّات كلمة «تصفية:»، والحبّات أزرار `rounded-full border px-3 py-1 text-xs font-bold` بـ`aria-pressed`. النشطة `bg-[var(--ink)] text-[color:var(--surface)] border-[color:var(--ink)]`.
- [ ] **1.9 `SearchBox.jsx:189`:** العرض غير الـ`block` يصير `w-full sm:w-auto sm:flex-1 sm:min-w-[11rem] sm:max-w-xs ms-auto`، ليتسع سطر «الدوام» لتبويباته الخمسة والبحث عند 1366px. حدّث التعليق فوقه.
- [ ] **1.10 الرسم في `StaffSystem.jsx`:** فرع `view === 'home'` يرسم `HomeScreen`. ومؤقتاً حتى المهام التالية: `files` يرسم `DashboardScreen`، وتبويبات `sub` الجديدة ترسم شاشتها الحالية كاملة. من `DashboardScreen` احذف التنبيهين الأوليين (النسخة الاحتياطية و`HolidayAlerts`) وما بقي من أسمائهما بلا استعمال، واجعل العنوان «الاستعلام والإحصاءات». زر `UnitsScreen.jsx:348` يستدعي `openTab('time')`، ويُمرَّر `openTab` بدل `setUnitsSubView`.
- [ ] **1.11 `AppHeader`:** عنوان النظام داخل `<h1>` يصير رابطاً إلى `#/` بلا تغيير في شكله.
- [ ] **1.12** نفّذ التحقق الثلاثي، ثم `git commit -m "Navigation: home screen with five sections; inside a section only its own tabs; the browser Back button moves between screens"`.

### المهمة 2: فصل العمل الإضافي وترشيح المناوبين

**الملفات:** تعديل `app/src/features/units/UnitsScreen.jsx` (الفرع الأخير، من 1090) و`app/src/app/StaffSystem.jsx:1439`.

**يستهلك:** `unitsSubView` بقيمه `roster | overtime | nominate`.

- [ ] **2.1** عرّف في أعلى المكوّن `const overtimeTab = unitsSubView === 'overtime'` و`const nominateTab = unitsSubView === 'nominate'`.
- [ ] **2.2** بطاقة «⏱️ كشف العمل الإضافي» تُرسم في `overtimeTab` وحده، وبطاقة «🎯 ترشيح المناوبين» في `nominateTab` وحده، وكل منهما بعرض السطر (لا شبكة بعمودين). محتواهما بلا تغيير.
- [ ] **2.3** الشريط السفلي الثابت للترشيح وحاشية `pb-56 sm:pb-44` يشترطان `nominateTab && nominatePeriod`.
- [ ] **2.4** في جدولي نتائج البحث والوحدة: عمود «العمل الإضافي» في `overtimeTab` وحده، وعمود «ترشيح للمناوبة» في `nominateTab` وحده. الخلفية الخضراء للمشمولين (`bg-emerald-100`) في `overtimeTab` وحده؛ وفي غيره المناوب `bg-indigo-50` كما هو.
- [ ] **2.5** الأعداد: «🛒 مشمولو الإضافي» (بطاقة الوحدة ورأسها) في `overtimeTab` وحده. «🔄 مناوبون حالياً» و«🎯 مرشحون» في `roster` و`nominate`. «⏳ مختارون لم يُحفظوا» في `nominate` وحده.
- [ ] **2.6** «👁️ معاينة وتصدير» في رأس الوحدة يُرسم في `roster` وحده. وصف `PageHeader` لقائمة الوحدات: `roster` «اختر وحدة لعرض موظفيها»، و`overtime` «اختر وحدة لإضافة منتسبيها إلى الكشف»، و`nominate` «اختر وحدة لاختيار المرشحين منها».
- [ ] **2.7** حساب `shiftInOvertime` والتأثير الذي يُخرج المناوبين من الكشف يبقيان في أعلى المكوّن بلا شرط تبويب.
- [ ] **2.8** تنبيه 1439: «أدرجه أولاً من «العمل الإضافي» في قسم «الدوام» (زر ➕ إضافة)، ثم أعد المحاولة.»
- [ ] **2.9** تحقق ثم `git commit -m "Units: overtime sheet and shift nomination are tabs of their own, each with its card and its column"`.

### المهمة 3: فصل الماء والسلامة

**الملفات:**
- إنشاء: `app/src/features/water/WaterMonthBar.jsx`، `app/src/features/water/WaterExcludedScreen.jsx`، `app/src/features/water/WaterMemoScreen.jsx`، `app/src/features/safety/SafetySizesScreen.jsx`
- تعديل: `app/src/features/staffList/StaffListScreen.jsx`، `app/src/features/staffList/WaterAdjustPanel.jsx`، `app/src/app/StaffSystem.jsx`

**ينتج:**
- `WaterMonthBar({ waterMonth, setWaterMonth, note })`: صندوق منتقي الشهر الحالي (StaffListScreen 94–106) بمعرّفه ونصوصه.
- `WaterExcludedScreen({ ctx })`: `waterMonth, setWaterMonth, staffWater, excludedWaterIds, setWaterAdjust, autoWaterExclusionReason, canAdjust`.
- `WaterMemoScreen({ ctx })`: `waterMonth, setWaterMonth, getWaterGroupSummary, setWaterGroupDays, resetWaterGroupDaysToAuto, setWaterMemoGroup`.
- `SafetySizesScreen({ ctx })`: `roster` (= `staffToday.filter(isInSafetyRoster)`، يُحسب عند موضع الاستدعاء بلا بحث ولا تصفية).

- [ ] **3.1** كل شاشة جديدة: إطار الشاشات نفسه (`bg-[var(--surface)] border rounded-xl shadow-sm`) و`PageHeader` باسم التبويب ولون قسمه (`sky` و`droplet` للماء، `orange` و`shield-check` للسلامة).
- [ ] **3.2** `WaterExcludedScreen`: شريط الشهر، ثم قائمة المستبعَدين مفتوحة دائماً بصفوف `ExcludedRow` نفسها (تُصدَّر من `WaterAdjustPanel.jsx`)، ومعها السطر التوضيحي وعدد المستبعَدين و«منهم يدوياً». إن لم يكن أحد: «لا مستبعَدون في هذا الشهر.» احذف مكوّن `WaterAdjustPanel` المطوي ومنطق فتحه التلقائي؛ يبقى الملف بـ`WaterRowAdjust` و`ExcludedRow`.
- [ ] **3.3** `WaterMemoScreen`: شريط الشهر، ثم البطاقات الثلاث والنص التوضيحي من `StaffListScreen` (110–155) بلا تغيير في الحساب. صحّح في النص والتلميح `تبويب "الموقف والمناوبة"` إلى «الموقف اليومي».
- [ ] **3.4** في `StaffListScreen` يبقى للماء: شريط الشهر والجدول. احذف لوحة الاستمارة ولوحة المستبعَدين وما بقي من أسمائهما بلا استعمال (في التفكيك وفي `ctx`).
- [ ] **3.5** انقل كتلة إحصاء القياسات (159–405) كاملة إلى `SafetySizesScreen` بحساباتها، و`roster` بدل `current`، والتفصيل ظاهر دائماً بلا زر توسيع. احذف حالة `showSizeDetails` من `StaffSystem`.
- [ ] **3.6** تصفية التجهيز: `FilterPills` داخل الشاشة تحت `PageHeader` بالخيارات والأعداد نفسها، بدل `Segmented` في أزرار الرأس. احذف التمرير إلى الجدول عند تغييرها، فالجدول صار قريباً منها.
- [ ] **3.7** في `StaffSystem` فروع الرسم: `maa` مع `sub` ‏`excluded`/`memo`، و`safety` مع `sizes`، قبل `StaffListScreen`.
- [ ] **3.8** تحقق ثم `git commit -m "Water and safety: excluded list, supply form and size statistics are tabs of their own; sizes are counted from the whole safety roster"`.

### المهمة 4: الاستيراد والتصدير، والنصوص، والإصدار، والدليلان

**الملفات:**
- إنشاء: `app/src/features/dataFiles/DataFilesScreen.jsx`
- تعديل: `DashboardScreen.jsx`، `StaffSystem.jsx`، `WelcomeSplash.jsx`، ملفا `AuthViews.jsx`، `hr-offline.html`، `hr-cloud.html`، والدليلان في جذر المستودع

- [ ] **4.1** `DataFilesScreen` (`ctx`: `exportBackupJSON, fileInputRef, loadFile, showBackupWarning, staff`): `PageHeader` بعنوان «استيراد وتصدير» ثم بطاقة الاستيراد والتصدير منقولة من `DashboardScreen` (666–722) بلا تغيير. احذفها من `DashboardScreen` مع أسمائها.
- [ ] **4.2** `DashboardScreen` والقاعدة فارغة: سطر «لا بيانات منتسبين بعد. ابدأ من «استيراد وتصدير»» برابطه، بدل شاشة بيضاء.
- [ ] **4.3** الإصدار `v9.9.7` ← `v10.0` في المواضع السبعة: `StaffSystem.jsx` (اثنان)، `WelcomeSplash.jsx`، `AuthViews.jsx` (اثنان)، وعنوانا القالبين. تحقق: `grep -rn "v9\.9\.7" app/src app/hr-*.html` بلا نتيجة.
- [ ] **4.4** ابحث في `app/src` عن «الوحدات والموقف» و«ملاك الوحدات والعمل الإضافي» و«لوحة التحكم» و«الموقف والمناوبة»: كل نص يراه المستخدم أو تعليق يدل على مكان قديم يُصحَّح بالأسماء الجديدة.
- [ ] **4.5** الدليل الشامل: قسم جديد قصير «التنقل في النظام (v10.0)» فيه الأقسام الخمسة وتبويباتها، والرجوع، و«⏳»، ومكان البحث والتصفية. وصحّح المواضع التي تذكر الأماكن القديمة (الأسطر 157، 198، 354، 473، 479، 484، 487، وقسم السلامة). دليل الصلاحيات: ما يذكر مكاناً قديماً وحده. الأسلوب عربي مباشر بجمل قصيرة.
- [ ] **4.6** تحقق ثم `git commit -m "Import and export has its own tab; old place names corrected in screens and guides; version v10.0"`.

### المهمة 5: الحركة وواجهة الدخول (الجلسة الرئيسية)

**الملفات:** إنشاء `app/src/styles/motion.css` (يستورده ملفا `main.jsx` بعد `tailwind.css`)؛ تعديل `StaffSystem.jsx`، `HomeScreen.jsx`، `AppNav.jsx`، `NavBadge.jsx`، `WelcomeSplash.jsx`، `Button.jsx`، و`tabEnter` في القالبين.

كل القواعد داخل `@media screen and (prefers-reduced-motion: no-preference)`، بـ`transform` و`opacity` وحدهما، و`animation-fill-mode: backwards` لا `both` كي لا يبقى العنصر سياق تكديس.

- [ ] **5.1** موجة الرئيسية: `homeWave` في `StaffSystem` تصير `true` حين ينتهي `showWelcome` و`false` بعد 1.6 ثانية. الصندوق: 520ms وتأخيره `120 + 90×ترتيبه`، والسطر 300ms وتأخيره `340 + 90×الصندوق + 40×السطر`.
- [ ] **5.2** أيقونة كل قسم: حركة بمعناها 600ms عند المرور على الصندوق أو التركيز فيه.
- [ ] **5.3** الشريط: انبساط التبويبات عند فتح القسم (260ms، وبين كل تبويبين 35ms)، وخلفية النشط عنصر واحد ينزلق بينها (260ms).
- [ ] **5.4** المحتوى يدخل من جهة التبويب الجديد (12px)، ومن أسفل عند فتح قسم.
- [ ] **5.5** الشارة تقفز عند تغيّر عددها لا عند أول رسم. وصندوق القسم الذي خرج منه المستخدم ينبض مرة عند العودة.
- [ ] **5.6** `Button` ينضغط عند النقر. وشاشة الترحيب: الشعار بلا نبض دائم، وخروجها تلاشٍ 380ms بلا اعتراض للنقر.
- [ ] **5.7** تحقق، ثم لقطات متصفح (1366×768، وهاتف، ونهاري وليلي)، ثم `git commit -m "Motion: home wave after sign-in, sliding tab marker, content enters from the tab's side; the welcome screen settles instead of pulsing"`.
- [ ] **5.8** نسختا سطح المكتب: `python scripts/publish-desktop.py offline && python scripts/publish-desktop.py cloud`، ثم مراجعة Antigravity للواجهة. لا رفع إلا بكلمة أسامة.
