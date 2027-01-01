import React from 'react';
import { Button } from '../../ui/Button';

// كتل الواجهة الخاصة بالنسخة الأوفلاين وحدها. نفس أسماء صادرات النسخة السحابية
// وبنفس اصطلاح ctx، حتى يستدعيها الجسم المشترك بلا شرط ولا فرق بين النسختين.
// ما لا تحتاجه هذه النسخة يُصدَّر فارغاً بدل أن يفحص الجسمُ النسخةَ.

export const HeaderExtras = () => null;   // لا مزامنة سحابية فلا شارة حالة
export const SyncModal = () => null;      // ولا نافذة مزامنة
export const PinScreen = () => null;      // الدخول هنا برمز مباشر بلا خطوة ثانية
export const SetPinOffer = () => null;    // ولا عرض لتفعيل رمز رباعي

// الوجهة من شاشة الترحيب: نافذة الدخول مباشرة، بلا شاشة رمز وسيطة.
export const makeWelcomeAction = (ctx) => () => ctx.setShowLoginModal(true);

// عناصر قائمة المستخدم: صلاحية المدير وحدها تفتح الحسابات. لا أرشيف ولا استعادة هنا: لقطاتهما
// تُحفظ في السحابة، والأوفلاين لا تتصل بها فكانت النافذة تُفتح فارغة دائماً.
export const UserMenuItems = ({ ctx }) => {
    const { currentUserRole, setShowUserMenu, handleOpenUserManagement } = ctx;
    return (
        <>
        {currentUserRole === 'admin' && (
            <>
                <button
                    onClick={() => { setShowUserMenu(false); handleOpenUserManagement(); }}
                    className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
                    title="إدارة الحسابات والمستخدمين والصلاحيات وكلمات المرور"
                >
                    <span>👥</span><span>الحسابات والصلاحيات</span>
                </button>
            </>
        )}
        </>
    );
};

// حقول نافذة الدخول: رمز واحد. الغلاف <form> مشترك ويبقى في الجسم.
export const LoginFields = ({ ctx }) => {
    const { loginInputPin, setLoginInputPin, loginError, isCheckingLogin, safeStorage } = ctx;
    return (
        <>
        <div className="space-y-1.5">
            <label htmlFor="loginPinInput" className="block text-xs font-black text-slate-700">🔑 أدخل كلمة المرور الخاصة بك:</label>
            <input
                id="loginPinInput"
                type="password"
                autoFocus
                placeholder="••••"
                value={loginInputPin}
                onChange={(e) => setLoginInputPin(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 text-center text-xl font-mono font-bold text-indigo-900 outline-none focus:border-indigo-600 transition shadow-inner"
            />
        </div>

        {loginError && (
            <div role="alert" className="p-3 bg-red-50 border-2 border-red-300 text-red-700 text-xs font-bold rounded-xl text-center whitespace-pre-line leading-relaxed shadow-sm">
                {loginError}
            </div>
        )}

        <Button
            type="submit"
            variant="primary"
            disabled={isCheckingLogin}
            className="w-full"
        >
            <span>{isCheckingLogin ? '⏳' : '🔓'}</span>
            <span>{isCheckingLogin ? 'جارٍ التحقق من الجلسة والصلاحية...' : 'دخول للنظام'}</span>
        </Button>

        <div className="pt-3 mt-1 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
            <span>الإصدار: <strong className="text-slate-600 font-mono">v11.2 Enterprise</strong></span>
            <button
                type="button"
                onClick={() => {
                    safeStorage.removeItem('systemUsersList');
                    safeStorage.removeItem('passwordsConfig');
                    window.location.href = window.location.pathname + '?v=' + Date.now();
                }}
                className="text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer flex items-center gap-1"
                title="تفريغ ذاكرة التخزين المؤقت وإعادة تحميل البرنامج"
            >
                <span>🔄</span>
                <span>تحديث الكاش والصفحة</span>
            </button>
        </div>
        </>
    );
};

// حقول اعتماد المستخدم في نموذج الحسابات: رمز دخول محلي واحد.
export const UserCredentialFields = ({ ctx }) => {
    const { userFormPin, setUserFormPin } = ctx;
    return (
        <>
        <div className="md:col-span-3 space-y-1">
            <label className="block text-[11px] font-black text-slate-700">🔑 كلمة المرور (PIN):</label>
            <input
                id="userFormPinInput"
                type="text"
                value={userFormPin}
                onChange={(e) => setUserFormPin(e.target.value)}
                placeholder="رمز الدخول..."
                className="w-full bg-white border border-amber-400 focus:border-indigo-600 rounded-xl px-3 py-2 text-xs font-mono font-black text-indigo-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-sm"
            />
        </div>
        </>
    );
};

// خانة الاعتماد في صف المستخدم: الرمز المحلي مع زر كشفه.
export const UserRowCredentialCell = ({ ctx }) => {
    const { u, showUserPins, revealedPinUsers, setRevealedPinUsers } = ctx;
    // كان يُحسَب في الجسم المشترك؛ نُقل إلى هنا لأن السحابية لا تعرف showUserPins.
    const isPinRevealed = showUserPins || !!revealedPinUsers[u.id];
    return (
        <>
        <div className="flex items-center justify-center gap-1">
            <span className={`px-2.5 py-1 rounded-lg border font-mono inline-block text-xs font-black transition ${
                isPinRevealed 
                    ? 'bg-amber-100 text-amber-950 border-amber-300 shadow-sm ring-1 ring-amber-400' 
                    : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}>
                {isPinRevealed ? u.pin : '••••'}
            </span>
            <button
                type="button"
                onClick={() => setRevealedPinUsers(prev => ({ ...prev, [u.id]: !prev[u.id] }))}
                // مع «إظهار الكل» الرمز ظاهر أصلاً: كان الزر يبقى «إظهار»، وضغطه يُبقي الصف مكشوفاً بعد إخفاء الكل
                disabled={showUserPins}
                aria-label="إظهار كلمة المرور لهذا المستخدم"
                aria-pressed={isPinRevealed}
                className={`p-1 rounded-lg transition cursor-pointer text-xs ${
                    isPinRevealed
                        ? 'bg-amber-200 text-amber-900 font-bold'
                        : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-100'
                }`}
                title={isPinRevealed ? "إخفاء كلمة المرور لهذا المستخدم" : "إظهار كلمة المرور لهذا المستخدم مباشرة هنا"}
            >
                {isPinRevealed ? '🙈' : '👁️'}
            </button>
        </div>
        </>
    );
};


// النصوص التي تختلف بالنسخة. تبقى هنا لا في الجسم المشترك: ثلاثة منها تذكر Firebase
// صراحةً، ولو وُضعت في شرط داخل الجسم لدخلت حزمة الأوفلاين ولأوقف فحصُ العزل البناء.
export const editionTexts = {
    loginSubtitle: 'يتعرف النظام آلياً على صفة المستخدم فور إدخال كلمة المرور الخاص به',
    userManagementSubtitle: 'إضافة وتعديل المستخدمين وتعيين الصلاحيات وكلمات المرور',
    credentialColumn: 'كلمة المرور',
    editionLabel: 'Enterprise Offline Edition',
    saveNote: '',   // الحفظ هنا محلي كله، فرسالة النجاح صادقة كما هي
    unsavedNote: 'تعذّر حفظ آخر تعديلاتك على هذا الجهاز، وتضيع إن أُغلقت الصفحة أو حُدّثت. صدّر نسخة احتياطية الآن.',
    // ما يخص النسخة من دليل النظام (features/help/helpTopics.js)
    help: {
        save: {
            label: 'الحفظ والدخول', icon: '💾',
            lead: 'هذه النسخة تعمل بلا إنترنت، وبياناتها على هذا الجهاز وحده.',
            tasks: [
                { q: 'هل أحتاج زر حفظ؟', a: 'ما تسجّله في صف المنتسب مباشرةً يُحفظ فوراً. أما النافذة التي فيها زر حفظ أو تثبيت، وترشيح المناوبين، فلا يُحفظ شيء منها قبل ضغطه.' },
                { q: 'كيف أحمي البيانات من الضياع؟', a: 'صدّر نسخة احتياطية كل أسبوع من «استيراد وتصدير» واحفظها خارج الجهاز. مسح بيانات المتصفح يمسح بيانات النظام معها.' },
                { q: 'ظهر شريط أحمر: تعذّر الحفظ على هذا الجهاز', steps: ['لا تغلق الصفحة ولا تحدّثها.', 'اضغط «تصدير نسخة احتياطية الآن» في الشريط نفسه.', 'افتح ملف النظام في متصفح آخر على الجهاز، واستورد النسخة فيه من «استيراد وتصدير»، وأكمل العمل هناك.', 'إن اختفى الشريط وحده فقد حُفظت تعديلاتك.'] },
                { q: 'كيف أنقل العمل إلى جهاز آخر؟', a: 'صدّر النسخة الاحتياطية هنا، ثم استوردها هناك واختر من الفروق ما تريد نقله.' },
                { q: 'الدخول والخروج', a: 'تكتب كلمة مرورك فيعرف النظام صلاحيتك. اخرج عند ترك الجهاز: «خروج» أسفل الشريط الجانبي، وعلى الهاتف داخل «حسابي».' }
            ]
        },
        accounts: {
            lead: 'العرض والبحث والطباعة لكل من يدخل. أما التسجيل والتعديل فبحسب الصلاحية.',
            tasks: [
                { q: 'أنواع الحسابات', list: ['👑 «مدير النظام»: كل شيء، ومنه الحسابات. وقسم «الدورات» يظهر له وحده.', '✍️ «إداري مُدخل»: يعدّل الأقسام التي يحددها المدير له.', '👁️ «مستعرض»: عرض وبحث وطباعة فقط.'] },
                { q: 'ماذا تفتح كل صلاحية؟', list: ['«الموقف اليومي»: مواقف اليوم وساعاتها، ودليل الرموز.', '«الملاك والمنتسبين»: بيانات المنتسبين، والإجازات بتاريخين والمباشرة، والترشيح، واستبعاد الماء.', '«تجهيزات السلامة»: التجهيز والمقاسات.', '«التقييم السنوي»: التقييم.'] },
                { q: 'إضافة حساب أو تغيير كلمة مرور', a: 'للمدير: «حسابي» ثم «الحسابات والصلاحيات».' }
            ]
        }
    },
};

// أنواع الصلاحية المتاحة هنا ثلاثة؛ لا دور «إداري» (manager) في هذه النسخة.
export const RoleOptions = () => (
    <>
    <option value="operator">✍️ إداري مُدخل (صلاحيات مخصصة حسب التبويبات)</option>
    <option value="admin">👑 مدير النظام (كامل الصلاحيات والحذف)</option>
    <option value="viewer">👁️ مستعرض (عرض وطباعة وبحث فقط)</option>
    </>
);

// لوحة رمز مدير هذا الجهاز: خاصة بالأوفلاين تماماً، لا مقابل لها سحابياً.
export const DeviceAdminPinPanel = ({ ctx }) => {
    const { currentUserRole, getLocalOfflineAdminPin, updateLocalOfflineAdminPin } = ctx;
    return (
        <>
        {currentUserRole === 'admin' && (
            <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="text-xs font-black text-amber-900">🔐 رمز مدير هذا الجهاز (النسخة الأوفلاين)</div>
                    <div className="text-[11px] text-amber-700 mt-0.5">رمز طوارئ محلي من 4 أرقام لهذا الجهاز فقط، مستقل عن حسابات المستخدمين أدناه. الحالي: <span className="font-mono font-black">{getLocalOfflineAdminPin()}</span></div>
                </div>
                <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => updateLocalOfflineAdminPin(prompt('أدخل رمزاً جديداً من 4 أرقام لمدير هذا الجهاز:'))}
                >
                    ✏️ تغيير الرمز
                </Button>
            </div>
        )}
        </>
    );
};

// زر كشف كلمات المرور في قائمة المستخدمين: الرموز محلية هنا فتُكشَف؛ سحابياً لا تُخزَّن.
export const RevealPinsToggle = ({ ctx }) => {
    const { showUserPins, setShowUserPins } = ctx;
    return (
        <>
        <button
            type="button"
            onClick={() => setShowUserPins(!showUserPins)}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
        >
            <span>{showUserPins ? '🙈 إخفاء كلمات المرور' : '👁️ إظهار كلمات المرور'}</span>
        </button>
        </>
    );
};
export const UpdateBanner = () => null;   // لا تحديث تلقائي في النسخة المحلية
export const OfflineBanner = () => null;  // النسخة المحلية لا تعتمد على الإنترنت أصلاً
