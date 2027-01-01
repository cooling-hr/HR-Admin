import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { loginEmailOf } from '../../data/cloud/loginEmail';

// كتل الواجهة الخاصة بالنسخة السحابية وحدها. كل مكوّن يستقبل prop واحداً اسمه ctx
// يحوي ما تقرأه الكتلة من نطاق StaffSystem — اصطلاح موحَّد فلا قوائم props طويلة.
// وجودها هنا لا في الجسم المشترك هو ما يُبقي شيفرة المزامنة والدخول السحابي خارج
// حزمة الأوفلاين: شجرة الاستيراد وحدها تفصلهما، لا شرط وقت تشغيل.

// إضافات الشريط العلوي: شارة الحفظ السحابي. زر واحد بنقطة ونص قصير، وتفاصيله في التلميح ونافذة المزامنة.
export const HeaderExtras = ({ ctx }) => {
    const { cloudSyncStatus, syncStatus, setShowSyncModal, isOffline } = ctx;
    const error = cloudSyncStatus && cloudSyncStatus.error;
    const lastSaved = cloudSyncStatus && cloudSyncStatus.lastSaved;
    const cloud = cloudSyncStatus && cloudSyncStatus.connected;
    const connected = cloud || syncStatus.connected;
    // توقف الحفظ والانقطاع أحمر ممتلئ ونصه ظاهر حتى على الهاتف، كشريط الأسفل
    const slow = !error && !isOffline && !!(cloudSyncStatus && cloudSyncStatus.slowSave);
    const red = !!error || isOffline || slow;
    const label = error ? '⚠️ الحفظ متوقف' : isOffline ? 'لا اتصال' : slow ? '⏳ الحفظ يتأخر' : !connected ? 'غير متصل' : lastSaved ? `حُفظ ${lastSaved}` : 'متصل';
    const detail = error ? error
        : isOffline ? 'لا يوجد اتصال بالإنترنت'
        : slow ? 'الشبكة بطيئة ولم يكتمل حفظ آخر تعديل بعد. لا تغلق الصفحة حتى يظهر «حُفظ»'
        : cloud ? '☁️ متصل بالسحابة الحية (أونلاين 24/7)'
        : syncStatus.connected ? `🟢 السيرفر المحلي نشط (${syncStatus.ip || 'Local'})` : '🟡 أوفلاين محلي';
    // آخر حفظ نجح فعلاً يبقى معروفاً في التلميح حين يغطي النصَّ خطأ أو انقطاع أو سحابة غير متصلة
    const savedNote = lastSaved ? ` · آخر حفظ وصل السحابة من هذا الجهاز: ${lastSaved}` : '';
    return (
        <button
            type="button"
            onClick={() => setShowSyncModal(true)}
            className={`flex items-center justify-center gap-2 h-10 md:h-8 min-w-[2.5rem] px-2 md:px-3 rounded-lg border text-xs font-bold whitespace-nowrap flex-shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)] ${
                red
                    ? 'bg-red-600 border-red-600 text-white font-black'
                    : 'bg-[var(--surface)] border-[color:var(--border)] text-[color:var(--ink)]'
            }`}
            title={`${detail}${savedNote} — اضغط لعرض تفاصيل المزامنة ورابط أجهزة الشعبة`}
        >
            {/* على الهاتف النقطة وحدها: ممتلئة = متصل، وحلقة مفرغة = غير متصل، فلا يُعتمد على اللون */}
            {!red && <span aria-hidden="true" className={`w-3 h-3 rounded-full flex-shrink-0 ${connected ? 'bg-[#059669]' : 'border-[3px] border-[#D97706]'}`}></span>}
            <span className={red ? '' : 'sr-only md:not-sr-only'}>{label}</span>
        </button>
    );
};

// نافذة تفاصيل المزامنة وبثّ البيانات. تُستدعى في موضعها الأصلي من الشجرة تماماً:
// نقل نافذة منبثقة إلى موضع آخر يغيّر سياق تكديسها، وقد حبس ذلك النوافذ سابقاً في هذا المشروع.
export const SyncModal = ({ ctx }) => {
    const { showSyncModal, setShowSyncModal, cloudSyncStatus, syncStatus, pushDataToServer, isOffline } = ctx;
    return (
        <>
    {showSyncModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-fadeInUp">
                {/* رأس النافذة */}
                <ModalHeader
                    icon="📡"
                    title="سيرفر المزامنة الداخلي للشعبة"
                    subtitle="ربط ومزامنة البيانات حياً بين حواسب وموبايلات الشعبة"
                    onClose={() => setShowSyncModal(false)}
                />

                {/* محتوى النافذة */}
                <div className="p-6 space-y-5 overflow-y-auto min-h-0 flex-1">
                    {/* سبب توقف الحفظ نصاً ظاهراً: كان في تلميح الشارة الحمراء وحده، فبقي الحفظ مرفوضاً يوماً كاملاً بلا سبب مقروء (2026-12-06) */}
                    {cloudSyncStatus && cloudSyncStatus.error && (
                        <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-right space-y-1" role="alert">
                            <div className="font-bold text-red-800 text-sm">⚠️ الحفظ السحابي متوقف</div>
                            <div className="text-xs text-red-800 leading-relaxed">{cloudSyncStatus.error}</div>
                        </div>
                    )}
                    {/* الانقطاع يتقدم على «متصل»: كانت النافذة تعرض الأخضر والمؤشر في الترويسة أحمر (Antigravity) */}
                    {isOffline && (
                        <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-right space-y-1" role="alert">
                            <div className="font-bold text-red-800 text-sm">🔴 لا يوجد اتصال بالإنترنت</div>
                            <div className="text-xs text-red-800 leading-relaxed">تعديلاتك الآن على هذا الجهاز فقط ولا تصل السحابة. لا تغلق الصفحة ولا تحدّثها، وصدّر نسخة احتياطية (JSON) ثم استوردها بعد عودة الاتصال.</div>
                        </div>
                    )}
                    {/* حفظ لم يكتمل: يحل محل بطاقة «متصلة وشغالة بنجاح»، والتلميح لا يظهر على الهاتف (Antigravity) */}
                    {!isOffline && cloudSyncStatus && !cloudSyncStatus.error && cloudSyncStatus.slowSave ? (
                        <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-right space-y-1" role="alert">
                            <div className="font-bold text-red-800 text-sm">⏳ الحفظ يتأخر</div>
                            <div className="text-xs text-red-800 leading-relaxed">الشبكة بطيئة ولم يكتمل حفظ آخر تعديل بعد. لا تغلق الصفحة حتى يظهر «حُفظ» في الشريط العلوي. إن تعذّر الحفظ يُعاد تلقائياً.</div>
                        </div>
                    ) : !isOffline && cloudSyncStatus && cloudSyncStatus.connected ? (
                        <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-200 text-right space-y-2">
                            <div className="flex items-center gap-2 font-bold text-indigo-900 text-sm">
                                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
                                🟢 متصل بالسحابة الحية (أونلاين 24/7)
                            </div>
                            <div className="text-xs text-indigo-800 space-y-1 pt-1 border-t border-indigo-200/60">
                                <div>☁️ حالة السحابة: <span className="font-bold text-emerald-700">متصلة وشغالة بنجاح</span></div>
                                <div>🕒 آخر مزامنة سحابية: <span>{cloudSyncStatus.lastSync || 'الآن'}</span></div>
                                <div>💾 آخر حفظ من هذا الجهاز: <span className="font-bold">{cloudSyncStatus.lastSaved || 'لا حفظ بعد في هذه الجلسة'}</span></div>
                            </div>
                        </div>
                    ) : isOffline ? null : syncStatus.connected ? (
                        <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-right space-y-2">
                            <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
                                🟢 متصل بالسيرفر المحلي (شبكة الشركة)
                            </div>
                            <div className="text-xs text-emerald-700 space-y-1 pt-1 border-t border-emerald-200/60">
                                <div>📍 عنوان السيرفر: <span className="font-mono dir-ltr inline-block">{syncStatus.ip}:{syncStatus.port}</span></div>
                                <div>🔄 إصدار التحديث: <span className="font-bold">v{syncStatus.version}</span></div>
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-right space-y-2">
                            <div className="flex items-center gap-2 font-bold text-amber-800 text-sm">
                                <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                                ⚠️ متصل بالذاكرة المحلية (أوفلاين)
                            </div>
                            <p className="text-xs text-amber-700 leading-relaxed">
                                تأكد من الاتصال بالإنترنت للمزامنة السحابية الحية، أو تشغيل السيرفر المحلي في شبكة الشركة.
                            </p>
                        </div>
                    )}

                    {/* رابط أجهزة الشعبة */}
                    {syncStatus.connected && (
                        <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                            <label className="text-xs font-bold text-slate-700 block">
                                🔗 رابط النظام لأجهزة وموبايلات الشعبة الأخرى:
                            </label>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="text" 
                                    readOnly 
                                    value={`http://${syncStatus.ip}:${syncStatus.port}`}
                                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-blue-800 text-center select-all"
                                />
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                        navigator.clipboard.writeText(`http://${syncStatus.ip}:${syncStatus.port}`);
                                        alert('✅ تم نسخ رابط الشعبة بنجاح!');
                                    }}
                                    className="whitespace-nowrap"
                                >
                                    📋 نسخ الرابط
                                </Button>
                            </div>
                            <p className="text-[11px] text-slate-500 text-right">
                                * افتح هذا الرابط في أي مبايل أو حاسبة متصلة بنفس راوتر الشعبة لقراءة وتحديث البيانات حياً.
                            </p>
                        </div>
                    )}
                </div>

                {/* أزرار التحكم والإجراءات — تذييل ثابت لا يمرّ مع المحتوى */}
                <div className="flex items-center justify-between gap-3 p-6 pt-4 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button
                        variant="primary"
                        onClick={() => pushDataToServer()}
                        // لا رسالة نجاح: كانت تظهر قبل وصول الحفظ ولو فشل. النتيجة في «آخر حفظ» أو سطر الخطأ أعلاه
                        disabled={isOffline}
                        className="flex-1"
                    >
                        <span>🔄</span>
                        <span>مزامنة حية الآن (Force Sync)</span>
                    </Button>
                    <Button variant="secondary" onClick={() => setShowSyncModal(false)}>
                        إغلاق
                    </Button>
                </div>
            </div>
        </div>
    )}
        </>
    );
};

// شاشة الدخول السريع بالرمز الرباعي وصندوق تولّي الجلسة. تبقى في موضعها من الشجرة.
export const PinScreen = ({ ctx }) => {
    const { showPinScreen, getDevicePinLocks, selectedPinUid, setSelectedPinUid, pinInput, setPinInput,
        pinError, setPinError, setPinAttempts, isCheckingLogin, handlePinLogin, useAnotherAccount,
        pendingTakeover, confirmSessionTakeover, cancelSessionTakeover } = ctx;
    return (
        <>
    {/* شاشة الدخول السريع بالرمز الرباعي — الجهاز قد يحمل رموز عدة موظفين معاً */}
    {showPinScreen && (() => {
        const deviceLocks = getDevicePinLocks().filter(l => l.session && l.session.refreshToken);
        const activeLock = selectedPinUid ? deviceLocks.find(l => l.uid === selectedPinUid) : null;
        return (
        <div className="fixed inset-0 bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900 flex items-center justify-center z-50 p-4">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-sm w-full max-h-[92vh] flex flex-col overflow-hidden animate-fadeInUp">
                <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 p-6 text-white text-center flex-shrink-0">
                    <div className="text-4xl mb-2">🔒</div>
                    <h2 className="text-xl font-black">
                        {activeLock ? `مرحباً بعودتك، ${activeLock.name || ''}` : 'من أنت؟'}
                    </h2>
                    <p className="text-xs text-blue-200 mt-1">
                        {activeLock ? 'أدخل رمزك الرباعي على هذا الجهاز' : 'اختر حسابك من المسجَّلين على هذا الجهاز'}
                    </p>
                </div>

                {!activeLock ? (
                    /* خطوة الاختيار: تظهر فقط حين يتشارك الجهاز أكثر من موظف */
                    <div className="p-6 space-y-2 overflow-y-auto min-h-0 flex-1">
                        {deviceLocks.map(l => (
                            <button
                                key={l.uid}
                                type="button"
                                onClick={() => { if (pendingTakeover) cancelSessionTakeover(); setSelectedPinUid(l.uid); setPinInput(''); setPinError(''); setPinAttempts(0); }}
                                className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-[color:var(--border-strong)] hover:border-[color:var(--action)] hover:bg-[var(--action-tint)] transition text-right cursor-pointer"
                            >
                                <span className="w-9 h-9 rounded-full bg-[var(--action)] text-[color:var(--on-action)] flex items-center justify-center font-black">
                                    {(l.name || '؟').trim().charAt(0)}
                                </span>
                                <span className="font-bold text-sm text-[color:var(--ink)]">{l.name || 'حساب بلا اسم'}</span>
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={useAnotherAccount}
                            className="w-full text-center pt-2 text-xs text-slate-500 hover:text-[color:var(--action-ink)] hover:underline cursor-pointer"
                        >
                            + دخول بحساب آخر غير مسجَّل هنا
                        </button>
                    </div>
                ) : (
                    <form
                        onSubmit={(e) => { e.preventDefault(); if (pinInput.length === 4 && !pendingTakeover) handlePinLogin(activeLock.uid); }}
                        className="p-6 space-y-4 overflow-y-auto min-h-0 flex-1"
                    >
                        <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            autoFocus
                            placeholder="••••"
                            aria-label="الرمز الرباعي"
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 text-center text-3xl tracking-[0.5em] font-mono font-bold text-indigo-900 outline-none focus:border-indigo-600 transition shadow-inner"
                        />
                        {pinError && (
                            <div role="alert" className="p-2.5 bg-red-50 border-2 border-red-300 text-red-700 text-xs font-bold rounded-xl text-center">
                                {pinError}
                            </div>
                        )}
                        {/* سؤال الاستبدال كان يُرسَم في نافذة الدخول بالبريد وحدها: الدخول بالرمز يحجب الحساب
                            المفتوح في جلسة أخرى ثم لا يظهر أي سؤال، فيعود الزر كأن شيئاً لم يحدث */}
                        {pendingTakeover && (
                            <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl text-right shadow-sm space-y-3">
                                <div className="flex items-start gap-2">
                                    <span className="text-xl leading-none">⚠️</span>
                                    <div className="text-xs font-bold text-amber-900 leading-relaxed">
                                        <div className="font-black text-sm mb-1">هذا الحساب مفتوح على جهاز آخر</div>
                                        <div>آخر نشاط على ذلك الجهاز قبل {pendingTakeover.otherDeviceSeconds} ثانية.</div>
                                        <div className="mt-1">إن تابعت، سيُسجَّل خروج ذلك الجهاز تلقائياً وتظهر له رسالة توضّح السبب.</div>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="secondary" size="sm" className="flex-1" onClick={confirmSessionTakeover}>
                                        متابعة وإنهاء الجلسة الأخرى
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={cancelSessionTakeover}>
                                        إلغاء
                                    </Button>
                                </div>
                            </div>
                        )}
                        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pinInput.length !== 4 || isCheckingLogin || !!pendingTakeover}>
                            {isCheckingLogin ? '⏳ جارٍ الدخول...' : '🔓 دخول'}
                        </Button>
                        {deviceLocks.length > 1 && (
                            <button
                                type="button"
                                onClick={() => { if (pendingTakeover) cancelSessionTakeover(); setSelectedPinUid(null); setPinInput(''); setPinError(''); setPinAttempts(0); }}
                                className="w-full text-center text-xs text-[color:var(--action-ink)] hover:underline cursor-pointer"
                            >
                                ← لست {activeLock.name || ''}؟ اختر حساباً آخر
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={useAnotherAccount}
                            className="w-full text-center text-xs text-slate-500 hover:text-[color:var(--action-ink)] hover:underline cursor-pointer"
                        >
                            دخول بحساب آخر غير مسجَّل هنا
                        </button>
                    </form>
                )}
            </div>
        </div>
        );
    })()}
        </>
    );
};

// عرض تفعيل الرمز الرباعي لهذا الجهاز بعد أول دخول كامل ببريد وكلمة مرور.
export const SetPinOffer = ({ ctx }) => {
    const { showSetPinOffer, pendingPinOfferUser, setShowSetPinOffer, setPendingPinOfferUser, setDevicePinLock, safeStorage } = ctx;
    return (
        <>
    {/* عرض إتاحة رمز رباعي لهذا الجهاز بعد أول دخول كامل ببريد وكلمة مرور */}
    {showSetPinOffer && pendingPinOfferUser && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-sm w-full max-h-[92vh] overflow-y-auto animate-fadeInUp p-6 text-center space-y-4">
                <div className="text-4xl">🔢</div>
                <h2 className="text-lg font-black text-slate-800">دخول أسرع في المرات القادمة؟</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                    اختر رمزاً رباعياً لهذا الجهاز فقط، بدل كتابة البريد وكلمة المرور كل مرة.
                    <br />تنبيه: الرمز يسرّع الدخول ولا يضيف حماية إضافية — من يملك هذا الجهاز يستطيع فتحه بالرمز.
                </p>
                <div className="flex gap-2">
                    <Button
                        variant="primary"
                        onClick={async () => {
                            const pin = prompt('أدخل رمزاً رباعياً (أرقام فقط):');
                            if (!pin) return;
                            if (!/^\d{4}$/.test(pin)) { alert('⚠️ يجب أن يتكون الرمز من 4 أرقام بالضبط.'); return; }
                            const confirmPin = prompt('أعد كتابة الرمز للتأكيد:');
                            if (confirmPin !== pin) { alert('⚠️ الرمزان غير متطابقين. حاول من جديد لاحقاً.'); return; }
                            const enrolled = await setDevicePinLock(pendingPinOfferUser.id, pin, pendingPinOfferUser.name);
                            setShowSetPinOffer(false);
                            setPendingPinOfferUser(null);
                            alert(enrolled
                                ? '✅ تم ضبط رمزك الرباعي على هذا الجهاز. يمكن لزملائك ضبط رموزهم عليه أيضاً بلا تعارض.'
                                : '⚠️ تعذّر ضبط الرمز: جلستك غير مكتملة على هذا الجهاز. سجّل الدخول من جديد ثم أعد المحاولة.');
                        }}
                        className="flex-1"
                    >
                        نعم، رمز رباعي
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() => {
                            safeStorage.setItem('pinOfferDeclined_' + pendingPinOfferUser.id, '1');
                            setShowSetPinOffer(false);
                            setPendingPinOfferUser(null);
                        }}
                    >
                        لا، تجاهل
                    </Button>
                </div>
            </div>
        </div>
    )}
        </>
    );
};

// عناصر قائمة المستخدم في الشريط العلوي. الغلاف مشترك ويبقى في الجسم؛ المحتوى يختلف:
// السحابية تفصل صلاحية الأرشيف عن صلاحية الحسابات، وتضيف إلغاء الرمز الرباعي لهذا الجهاز.
export const UserMenuItems = ({ ctx }) => {
    const { currentUserRole, setShowUserMenu, handleOpenUserManagement, fetchAvailableSnapshots,
        setShowRestoreCenterModal, getDevicePinLockFor, currentUserIdRef, clearDevicePinLock } = ctx;
    return (
        <>
        {currentUserRole === 'admin' && (
            <button
                onClick={() => { setShowUserMenu(false); handleOpenUserManagement(); }}
                className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
                title="إدارة الحسابات والمستخدمين وربطها بحسابات Firebase وتعيين الصلاحيات"
            >
                <span>👥</span><span>الحسابات والصلاحيات</span>
            </button>
        )}
        {(currentUserRole === 'admin' || currentUserRole === 'manager') && (
            <button
                onClick={() => {
                    setShowUserMenu(false);
                    fetchAvailableSnapshots();
                    setShowRestoreCenterModal(true);
                }}
                className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
                title={currentUserRole === 'admin' ? "مركز الاستعادة والأرشيف الزمني للنسخ الاحتياطية اليومية" : "استعراض وتنزيل اللقطات اليومية (الاستعادة خاصة بمدير النظام)"}
            >
                <span>🛡️</span><span>{currentUserRole === 'admin' ? 'الأرشيف والاستعادة' : 'الأرشيف'}</span>
            </button>
        )}
        {getDevicePinLockFor(currentUserIdRef.current) && (
            <button
                onClick={() => {
                    setShowUserMenu(false);
                    if (!confirm('إلغاء رمزك الرباعي على هذا الجهاز؟\n\nستحتاج بريدك وكلمة مرورك عند دخولك القادم. رموز زملائك على هذا الجهاز لن تتأثر.')) return;
                    clearDevicePinLock(currentUserIdRef.current);
                    alert('✅ أُلغي رمزك الرباعي على هذا الجهاز.');
                }}
                className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
                title="إلغاء رمزك الرباعي على هذا الجهاز (لا يمسّ رموز الزملاء)"
            >
                <span>🔢</span><span>إلغاء رمزي على هذا الجهاز</span>
            </button>
        )}
        </>
    );
};

// وجهة المستخدم عند المضيّ من شاشة الترحيب. تختلف بالنسخة لا بالواجهة: السحابية
// تفتح شاشة الرمز الرباعي إن كان على الجهاز رمز محفوظ، وإلا نافذة الدخول.
// دالة مساعدة لا مكوّن (بحرف صغير) — تُرجع دالة لا عنصراً، فلا تُرسَم في الحارس.
export const makeWelcomeAction = (ctx) => () => {
    const { getDevicePinLocks, setShowLoginModal, setSelectedPinUid, setPinInput, setPinError,
        setPinAttempts, setShowPinScreen } = ctx;
    const locks = getDevicePinLocks().filter(l => l.session && l.session.refreshToken);
    if (locks.length === 0) {
        setShowLoginModal(true);
        return;
    }
    // حساب واحد على الجهاز: لا داعي لخطوة اختيار — تُفتح شاشة رمزه مباشرة
    setSelectedPinUid(locks.length === 1 ? locks[0].uid : null);
    setPinInput('');
    setPinError('');
    setPinAttempts(0);
    setShowPinScreen(true);
};

// حقول نافذة الدخول: بريد وكلمة مرور، وإظهار/إخفاء كلمة المرور، وصندوق تولّي الجلسة
// حين يفتح الحساب نفسه تبويباً ثانياً. الغلاف <form> مشترك ويبقى في الجسم.
export const LoginFields = ({ ctx }) => {
    const { loginEmail, setLoginEmail, loginPassword, setLoginPassword, showLoginPassword,
        setShowLoginPassword, loginError, isCheckingLogin, pendingTakeover, confirmSessionTakeover,
        cancelSessionTakeover, safeStorage } = ctx;
    return (
        <>
        <div className="space-y-1.5">
            <label htmlFor="loginEmailInput" className="block text-xs font-black text-slate-700">📧 البريد الإلكتروني:</label>
            <input
                type="email"
                id="loginEmailInput"
                name="username"
                autoComplete="username"
                autoFocus
                placeholder="name@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 text-center font-bold text-indigo-900 outline-none focus:border-indigo-600 transition shadow-inner"
            />
        </div>
        <div className="space-y-1.5">
            <label htmlFor="loginPasswordInput" className="block text-xs font-black text-slate-700">🔑 كلمة المرور:</label>
            <div className="relative">
                <input
                    type={showLoginPassword ? 'text' : 'password'}
                    id="loginPasswordInput"
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 pl-11 text-center font-bold text-indigo-900 outline-none focus:border-indigo-600 transition shadow-inner"
                />
                <button
                    type="button"
                    onClick={() => setShowLoginPassword(v => !v)}
                    tabIndex={-1}
                    title={showLoginPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    aria-label="إظهار كلمة المرور"
                    aria-pressed={showLoginPassword}
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-lg text-slate-400 hover:text-indigo-700 cursor-pointer px-1.5"
                >
                    {showLoginPassword ? '🙈' : '👁️'}
                </button>
            </div>
        </div>

        {pendingTakeover && (
            <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl text-right shadow-sm space-y-3">
                <div className="flex items-start gap-2">
                    <span className="text-xl leading-none">⚠️</span>
                    <div className="text-xs font-bold text-amber-900 leading-relaxed">
                        <div className="font-black text-sm mb-1">هذا الحساب مفتوح على جهاز آخر</div>
                        <div>آخر نشاط على ذلك الجهاز قبل {pendingTakeover.otherDeviceSeconds} ثانية.</div>
                        <div className="mt-1">إن تابعت، سيُسجَّل خروج ذلك الجهاز تلقائياً وتظهر له رسالة توضّح السبب.</div>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={confirmSessionTakeover} className="flex-1">
                        متابعة وإنهاء الجلسة الأخرى
                    </Button>
                    <Button variant="secondary" onClick={cancelSessionTakeover}>
                        إلغاء
                    </Button>
                </div>
            </div>
        )}

        {loginError && !pendingTakeover && (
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
                title="تفريغ ذاكرة التخزين المؤقت وتحميل أحدث كود برمجيات من السحابة"
            >
                <span>🔄</span>
                <span>تحديث الكاش والصفحة</span>
            </button>
        </div>
        </>
    );
};

// حقول اعتماد المستخدم في نموذج الحسابات: معرّف Firebase أو بريد وكلمة مرور جديدة،
// وأولوية الجلسة عند دخول الحساب نفسه من جهازين. لا مقابل لها في الأوفلاين.
export const UserCredentialFields = ({ ctx }) => {
    const { editingUserId, userFormManualUid, setUserFormManualUid, userFormUid, setUserFormUid, userFormLocalPart, setUserFormLocalPart, userFormPassword, setUserFormPassword, userFormPriority, setUserFormPriority } = ctx;
    const loginEmail = loginEmailOf(userFormLocalPart);
    const badLoginName = !loginEmail && !!userFormLocalPart.trim();
    return (
        <>
        <div className="md:col-span-3 space-y-1">
            {(editingUserId || userFormManualUid) ? (
                <>
                    <label className="block text-[11px] font-black text-slate-700">🆔 معرّف حساب Firebase (UID):</label>
                    <input
                        id="userFormUidInput"
                        type="text"
                        value={userFormUid}
                        onChange={(e) => setUserFormUid(e.target.value)}
                        placeholder="UID من Firebase"
                        className="w-full bg-white border border-amber-400 focus:border-indigo-600 rounded-xl px-3 py-2 text-[11px] font-mono font-bold text-indigo-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-sm"
                    />
                    {!editingUserId && (
                        <button type="button" onClick={() => { setUserFormManualUid(false); setUserFormUid(''); }} className="w-full text-center border-t border-dashed border-slate-300 pt-1 text-[10px] text-indigo-700 hover:underline cursor-pointer">
                            🔄 بدلاً من ذلك: إنشاء حساب جديد بكلمة مرور
                        </button>
                    )}
                </>
            ) : (
                <>
                    <label className="block text-[11px] font-black text-slate-700">🔤 اسم الدخول (أحرف إنجليزية):</label>
                    <input
                        type="text"
                        value={userFormLocalPart}
                        onChange={(e) => setUserFormLocalPart(e.target.value)}
                        placeholder="مثال: fatima"
                        dir="ltr"
                        aria-describedby="loginEmailPreview"
                        aria-invalid={badLoginName}
                        className="w-full bg-white border border-amber-400 focus:border-indigo-600 rounded-xl px-3 py-2 text-[11px] font-mono font-bold text-indigo-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-sm"
                    />
                    <p id="loginEmailPreview" className={`text-[11px] font-bold ${badLoginName ? 'text-[color:var(--danger)]' : 'text-[color:var(--ink-2)]'}`}>
                        {loginEmail ? <>بريد الدخول: <bdi className="text-[color:var(--ink)] break-all">{loginEmail}</bdi></>
                            : badLoginName ? 'اكتب الاسم وحده بأحرف إنجليزية، بلا مسافات ولا @' : 'اكتب الاسم وحده، والنظام يكمل البريد'}
                    </p>
                    <label className="block text-[11px] font-black text-slate-700">🔑 كلمة مرور الحساب الجديد:</label>
                    <input
                        type="text"
                        value={userFormPassword}
                        onChange={(e) => setUserFormPassword(e.target.value)}
                        placeholder="6 أحرف على الأقل"
                        className="w-full bg-white border border-amber-400 focus:border-indigo-600 rounded-xl px-3 py-2 text-[11px] font-mono font-bold text-indigo-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-sm"
                    />
                    <button type="button" onClick={() => setUserFormManualUid(true)} className="w-full text-center border-t border-dashed border-slate-300 pt-1 text-[10px] text-indigo-700 hover:underline cursor-pointer">
                        🔄 بدلاً من ذلك: ربط حساب Firebase موجود مسبقاً
                    </button>
                </>
            )}
        </div>
        <div className="md:col-span-2 space-y-1">
            <label className="block text-[11px] font-black text-slate-700">🥇 أولوية التحرير:</label>
            <input
                type="number"
                min="1"
                value={userFormPriority}
                onChange={(e) => setUserFormPriority(e.target.value)}
                title="الرقم الأصغر يفوز: عند دخول موظفَين بنفس الصلاحية معاً، يحتفظ صاحب الرقم الأصغر بالتعديل ويهبط الآخر للاطلاع. والرقم الافتراضي لأي حساب جديد هو 99."
                className="w-full bg-white border border-slate-300 focus:border-indigo-600 rounded-xl px-3 py-2 text-xs font-mono font-black text-indigo-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-sm"
            />
        </div>
        </>
    );
};

// خانة الاعتماد في صف المستخدم: مقطع من معرّف Firebase، أو تنبيه أن الحساب غير مربوط.
export const UserRowCredentialCell = ({ ctx }) => {
    const { u } = ctx;
    return (
        <>
        {u.uid ? (
            <span
                className="px-2.5 py-1 rounded-lg border bg-slate-100 text-slate-700 border-slate-200 font-mono inline-block text-[10px] font-black"
                title={u.uid}
            >
                {String(u.uid).slice(0, 10)}…
            </span>
        ) : (
            <span className="px-2.5 py-1 rounded-lg border bg-rose-50 text-rose-700 border-rose-200 inline-block text-[10px] font-black">
                ⚠️ غير مرتبط
            </span>
        )}
        </>
    );
};


// النصوص التي تختلف بالنسخة. تبقى هنا لا في الجسم المشترك: ثلاثة منها تذكر Firebase
// صراحةً، ولو وُضعت في شرط داخل الجسم لدخلت حزمة الأوفلاين ولأوقف فحصُ العزل البناء.
export const editionTexts = {
    loginSubtitle: 'الدخول بحساب موثّق عبر Firebase — تُحدَّد صلاحياتك آلياً حسب الدور المسند لحسابك',
    userManagementSubtitle: 'ربط المستخدمين بحسابات Firebase وتعيين أدوارهم وصلاحياتهم مع المزامنة السحابية الحية',
    credentialColumn: 'معرّف Firebase (UID)',
    editionLabel: 'Enterprise Cloud Edition',
    unsavedNote: '',   // التعديل يصل إلى السحابة ولو تعذّر حفظه على الجهاز
    // رفض قراءة قسم الدورات، فلا تُعرض قائمة فارغة
    coursesDeniedNote: 'لا يُسمح لهذا الحساب بقراءة بيانات الدورات',
    // خانة «الدورات» في نافذة الحسابات
    coursesAccess: true,
    // يُلحق برسالة حفظ الموظف: الرسالة تظهر قبل وصول الحفظ إلى السحابة، فلا تُفهم أنه وصل
    saveNote: '\n\nحُفظ على هذا الجهاز، والسحابة تُحدَّث الآن. يظهر وقت وصولها في الشريط العلوي «حُفظ» (على الهاتف: اضغط النقطة في الأعلى).',
    // ما يخص النسخة من دليل النظام (features/help/helpTopics.js)
    help: {
        save: {
            lead: 'ما تحفظه يصل إلى السحابة وإلى أجهزة زملائك تلقائياً. النافذة التي فيها زر حفظ أو تثبيت، وترشيح المناوبين، لا يُحفظ شيء منها قبل ضغطه.',
            tasks: [
                { q: 'كيف أعرف أن تسجيلي وصل؟', a: 'من الشارة في الشريط العلوي: «حُفظ» ومعها الوقت. وعلى الهاتف نقطة خضراء، واضغطها لترى الوقت.' },
                { q: 'ظهر شريط أحمر: انقطع الإنترنت', steps: ['لا تغلق الصفحة ولا تحدّثها.', 'اضغط «تصدير نسخة احتياطية الآن» في الشريط نفسه.', 'حين يعود الاتصال يُعاد الحفظ وحده. إن بقي شيء ناقصاً فاستورد الملف من «استيراد وتصدير».'] },
                { q: 'ظهر «⏳ الحفظ يتأخر»', a: 'الشبكة بطيئة وآخر تعديل في طريقه إلى السحابة. انتظر حتى يظهر «حُفظ»، ولا تغلق الصفحة. إن تعذّر يُعاد الحفظ وحده.' },
                { q: 'زميل يعمل على القسم نفسه', a: 'يعدّل واحد، ويبقى الآخر على العرض والطباعة. تعود صلاحيتك خلال 15 ثانية من خروجه.' },
                { q: 'ظهر «يتوفر تحديث جديد للنظام»', a: 'اضغط «تحديث الآن» وادخل بحسابك. بعد نشر التحديث لا تحفظ الصفحة القديمة، فإن ظهر «الحفظ متوقف» فتعديلك باقٍ ويُحفظ تلقائياً بعد التحديث والدخول، ما لم تغلق الصفحة.' },
                { q: 'الدخول والخروج', a: 'بالبريد وكلمة المرور، ثم يمكنك تفعيل رمز من 4 أرقام لهذا الجهاز. الحساب الواحد لا يعمل على جهازين معاً. اخرج عند ترك جهاز مشترك: «خروج» أسفل الشريط الجانبي، وعلى الهاتف داخل «حسابي».' }
            ]
        },
        accounts: {
            lead: 'العرض والبحث والطباعة لكل من يدخل. أما التسجيل والتعديل فبحسب الصلاحية.',
            tasks: [
                { q: 'أنواع الحسابات', list: ['👑 «مدير النظام»: كل شيء، ومنه الحسابات واستعادة النسخ. وقسم «الدورات» يظهر له ولمن منحه خانة «🎓 الدورات» من المستعرضين ومُدخلي البيانات، ويعدّل فيه واحد في كل مرة.', '🛡️ «إداري»: يعدّل كل الأقسام، بلا حسابات ولا استعادة.', '✍️ «مُدخل بيانات»: يعدّل الأقسام التي يحددها المدير له.', '👁️ «مستعرض»: عرض وبحث وطباعة فقط.'] },
                { q: 'ماذا تفتح كل صلاحية؟', list: ['«الموقف اليومي»: مواقف اليوم وساعاتها، ودليل الرموز.', '«الملاك والمنتسبين»: بيانات المنتسبين، والإجازات بتاريخين والمباشرة، والترشيح، واستبعاد الماء.', '«تجهيزات السلامة»: التجهيز والمقاسات.', '«التقييم السنوي»: التقييم.'] },
                { q: 'إضافة حساب أو تغيير صلاحية', a: 'للمدير: «حسابي» ثم «الحسابات والصلاحيات».' },
                { q: 'الرجوع إلى بيانات يوم سابق', a: 'للمدير: «حسابي» ثم «الأرشيف والاستعادة». فيه نسخة عن كل يوم، تُعاين ثم تُستعاد.' }
            ]
        }
    },
};

// أنواع الصلاحية أربعة هنا: يُضاف دور «إداري» (manager) الذي لا وجود له أوفلاين.
export const RoleOptions = () => (
    <>
    <option value="operator">✍️ مُدخل بيانات (صلاحيات مخصصة حسب التبويبات)</option>
    <option value="manager">🛡️ إداري (تعديل كل الأقسام بلا إدارة حسابات ولا استعادة)</option>
    <option value="admin">👑 مدير النظام (كامل الصلاحيات والحذف)</option>
    <option value="viewer">👁️ مستعرض (عرض وطباعة وبحث فقط)</option>
    </>
);

export const DeviceAdminPinPanel = () => null;   // لا رمز مدير محلي: الدخول بحساب موثّق
export const RevealPinsToggle = () => null;      // كلمات المرور لا تُخزَّن هنا فلا تُكشَف

// شريط انقطاع الإنترنت (طلب أسامة 2026-12-09): موظفون يواصلون العمل بلا علم بأن تعديلاتهم لا تصل السحابة.
// ثابت أسفل الشاشة بعرضها كلها: الشارة في الأعلى صغيرة لا تشرح المطلوب، وشريط الأعلى يحجب التنقل اللاصق.
// يعرض الخطوة المطلوبة: تصدير نسخة احتياطية الآن، ثم استيرادها بعد عودة الاتصال (الدمج يحفظ ما لم يصل). لا يُطبع.
// z-40 فوق التنقل (z-30) وتحت النوافذ (z-50). ألوان bg-red-600 وbg-emerald-700 لا تتحول ليلاً فيتشوه الزر
export const OfflineBanner = ({ ctx }) => {
    const { isOffline, justReconnected, exportBackupJSON } = ctx;
    if (isOffline) {
        return (
            <div role="alert" className="no-print fixed bottom-[var(--tabbar-h)] start-[var(--rail-w)] end-0 z-40 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 bg-red-600 text-white shadow-2xl text-sm font-bold text-center">
                <span className="leading-relaxed">
                    ⚠️ انقطع الاتصال بالإنترنت: تعديلاتك الآن لا تصل السحابة. لا تغلق الصفحة ولا تحدّثها، وصدّر نسخة احتياطية الآن، ثم استوردها بعد عودة الاتصال.
                </span>
                <button
                    type="button"
                    onClick={exportBackupJSON}
                    className="px-5 py-3 min-h-[44px] rounded-full bg-red-900 hover:bg-red-950 text-white border border-white/70 font-black cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                    💾 تصدير نسخة احتياطية الآن
                </button>
            </div>
        );
    }
    if (justReconnected) {
        return (
            <div role="status" aria-live="polite" className="no-print fixed bottom-[var(--tabbar-h)] start-[var(--rail-w)] end-0 z-40 px-4 py-3 bg-emerald-700 text-white shadow-2xl text-sm font-bold text-center leading-relaxed">
                ✅ عاد الاتصال بالإنترنت. ما لم يُحفظ من تعديلاتك يُرسل إلى السحابة تلقائياً، وتأكد من ظهور «حُفظ» في الشريط العلوي (على الهاتف: اضغط النقطة في الأعلى).
            </div>
        );
    }
    return null;
};

// شريط «يتوفر تحديث»: ثابت أعلى الشاشة، لا يُطبع
export const UpdateBanner = ({ ctx }) => {
    const { updateAvailable, reloadForUpdate, isOffline, justReconnected } = ctx;
    // يُخفى أثناء شريط الانقطاع والعودة: يتراكب عليه في الزاوية، وزرّه يدعو إلى تحديث الصفحة والشريط الأحمر يقول لا تحدّثها
    if (!updateAvailable || isOffline || justReconnected) return null;
    // أسفل الشاشة في الزاوية لا أعلاها: الأعلى يحجب العنوان وشريط التنقل اللاصق وشريط طلب الحذف.
    // z-40 فوق التنقل (z-30) وتحت النوافذ (z-50). ألوان لا تعيد طبقة الوضع الليلي تعريفها
    // (bg-white وtext-red-700 وborder-red-300 تتحول ليلاً فيتشوه الزر)
    return (
        <div role="status" aria-live="polite" className="no-print fixed bottom-[calc(1rem+var(--tabbar-h))] left-4 z-40 max-w-[calc(100vw-2rem)] flex flex-wrap items-center gap-2 px-4 py-2 rounded-2xl bg-red-600 text-white shadow-lg text-xs font-bold">
            <span>🔄 يتوفر تحديث جديد للنظام</span>
            <button
                type="button"
                onClick={reloadForUpdate}
                className="px-3 py-1 min-h-[44px] rounded-full bg-red-900 hover:bg-red-950 text-white border border-white/70 font-black cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
                تحديث الآن
            </button>
        </div>
    );
};
