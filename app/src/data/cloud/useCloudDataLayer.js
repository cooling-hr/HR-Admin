// نُقل حرفياً من editions/cloud/App.jsx بأداة extract-hook.mjs — راجع ذلك الملف قبل
// أي تعديل يدوي هنا لاحقاً؛ لا منطق جديد أُضيف أثناء النقل.
// .jsx عمداً لا .ts: هذا الكود لم يكن مفحوصاً بصرامة من قبل (checkJs: false في تصريحه
// الأصلي داخل App.jsx)، وإخضاعه لفحص tsc الآن يحتاج كتابة عشرات الأنواع على منطق مزامنة
// حسّاس أثبتته التجربة الفعلية لا الأنواع — تقويته بأنواع حقيقية عمل منفصل لاحق مقصود.
import React from 'react';
import { mergeBundles } from '../../domain/threeWayMerge';
import { localDateStr } from '../../core/dates';
import { saveDailySnapshot } from '../../core/safeStorage';
import { sanitizeOvertimeByMonth, withOvertimeMonth } from '../../domain/overtimeMonths';
import { withFixedHolidays } from '../../domain/holidays';
import { createCoursesIO } from './coursesIO';
import { loginEmailOf } from './loginEmail';

export function useCloudDataLayer(deps) {
  const {
    anchorDate,
    dailyStatusOverrides,
    dataEntryOperator,
    hourlyLeaveRecords,
    hourlyLeaveTimings,
    timeFormCodeEdits,
    mealAuthorizations,
    officialHolidays,
    overtimeHoursRecords,
    overtimeIds,
    overtimeByMonth,
    pinAttempts,
    pinInput,
    safeStorage,
    setAnchorDate,
    setDailyStatusOverrides,
    setDataEntryOperator,
    setHourlyLeaveRecords,
    setHourlyLeaveTimings,
    setTimeFormCodeEdits,
    setMealAuthorizations,
    setOfficialHolidays,
    setOvertimeHoursRecords,
    setOvertimeByMonth,
    setPendingPinOfferUser,
    setPinAttempts,
    setPinError,
    setPinInput,
    setSelectedPinUid,
    setShowLoginModal,
    setShowPinScreen,
    setShowSetPinOffer,
    setShowWelcome,
    setStaff,
    setThreeShiftAnchorSquad,
    setTwoShiftAnchorSquad,
    showCustomAlert,
    staff,
    threeShiftAnchorSquad,
    twoShiftAnchorSquad,
    useState,
  } = deps;

            // ===== نظام إدارة المستخدمين والصلاحيات الديناميكي المخصص للتبويبات (Dynamic Users & Granular RBAC) =====
const defaultSystemUsers = [
    { 
        id: 'usr_1', 
        name: 'أسامة خليل (مدير النظام)', 
        role: 'admin', 
        active: true, 
        createdAt: '2026-01-01',
        permissions: { dailyReport: true, staffMaster: true, safety: true, evaluation: true }
    },
    { 
        id: 'usr_2', 
        name: 'المنظم 1', 
        role: 'operator', 
        active: true, 
        createdAt: '2026-01-01',
        permissions: { dailyReport: true, staffMaster: false, safety: false, evaluation: false }
    },
    { 
        id: 'usr_3', 
        name: 'المنظم 2', 
        role: 'operator', 
        active: true, 
        createdAt: '2026-01-01',
        permissions: { dailyReport: true, staffMaster: false, safety: false, evaluation: false }
    },
    { 
        id: 'usr_4', 
        name: 'مستعرض عام', 
        role: 'viewer', 
        active: true, 
        createdAt: '2026-01-01',
        permissions: { dailyReport: false, staffMaster: false, safety: false, evaluation: false }
    }
];

const [systemUsers, setSystemUsers] = useState(() => {
    const saved = safeStorage.getItem('systemUsersList');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.map(u => {
                    const basePerms = u.permissions || (
                        u.role === 'admin' 
                            ? { dailyReport: true, staffMaster: true, safety: true, evaluation: true }
                            : u.role === 'operator'
                                ? { dailyReport: true, staffMaster: false, safety: false, evaluation: false }
                                : { dailyReport: false, staffMaster: false, safety: false, evaluation: false }
                    );
                    // إسقاط أي كلمة مرور مخزّنة محلياً من الإصدارات السابقة
                    return { ...u, pin: undefined, permissions: basePerms };
                });
            }
        } catch (e) {}
    }
    return defaultSystemUsers;
});

React.useEffect(() => {
    safeStorage.setItem('systemUsersList', JSON.stringify(systemUsers));
}, [systemUsers]);

const [currentUserName, setCurrentUserName] = useState(() => safeStorage.getItem('currentUserName') || '');
React.useEffect(() => {
    if (currentUserName) {
        safeStorage.setItem('currentUserName', currentUserName);
    } else {
        safeStorage.removeItem('currentUserName');
    }
}, [currentUserName]);

const [showUserManagementModal, setShowUserManagementModal] = useState(false);
const [editingUserId, setEditingUserId] = useState(null);
const [userFormName, setUserFormName] = useState('');
const [userFormRole, setUserFormRole] = useState('operator');
const [userFormUid, setUserFormUid] = useState('');
const [userFormPassword, setUserFormPassword] = useState('');
const [userFormLocalPart, setUserFormLocalPart] = useState('');
const [userFormManualUid, setUserFormManualUid] = useState(false);
const [userFormPriority, setUserFormPriority] = useState('99');
const [userFormPerms, setUserFormPerms] = useState({
    dailyReport: true,
    staffMaster: false,
    safety: false,
    evaluation: false
});

// دالة التحقق من صلاحية التعديل والمزامنة لتبويب معين (Can Edit & Sync Guard)
// نبضة داخلية: تُبقي فحص قِدَم الجلسات حياً حتى لو تعثّر الاستطلاع، فلا يعلق القفل
const [peerLockTick, setPeerLockTick] = useState(0);
React.useEffect(() => {
    const t = setInterval(() => setPeerLockTick(v => v + 1), 5000);
    return () => clearInterval(t);
}, []);

const currentSessionIdRef = React.useRef(null);
const currentUserIdRef = React.useRef(null);
const currentUserPriorityRef = React.useRef(99);

// تُعلن قبل أي Hook يقرأها (مصفوفة اعتماديات useMemo تُقيَّم فوراً عند الاستدعاء)
const [currentUserRole, setCurrentUserRole] = useState(null);
const [currentUserPermissions, setCurrentUserPermissions] = useState({});
const [activeSessions, setActiveSessions] = useState({});

// قفل التحرير بين الأقران: من يحمل نفس الصلاحية وأولوية أصغر يحتفظ بالتعديل
// المشرفون (admin/manager) خارج المزاحمة — لا يُخفَّضون ولا يُخفِّضون غيرهم،
// وإلا لأقفل تبويبٌ مفتوح على مكتب المدير طوال اليوم عمل المُدخلين بلا سبب.
const lockedSections = React.useMemo(() => {
    const locked = {};
    if (currentUserRole !== 'operator') return locked;
    const myUid = currentUserIdRef.current;
    const myPriority = currentUserPriorityRef.current;
    Object.keys(activeSessions || {}).forEach(uid => {
        const sess = activeSessions[uid];
        if (!sess || uid === myUid) return;
        if (sess.role !== 'operator') return;
        if (!sess.lastSeen || (Date.now() - sess.lastSeen) >= 15000) return;
        const theirPriority = sess.editPriority || 99;
        if (theirPriority >= myPriority) return;
        // نفس احتياطي canEdit: حساب قديم بلا صلاحيات مخزّنة يملك الموقف اليومي ضمناً
        const theirPerms = (sess.permissions && Object.keys(sess.permissions).length > 0) ? sess.permissions : { dailyReport: true };
        const myPerms = (currentUserPermissions && Object.keys(currentUserPermissions).length > 0) ? currentUserPermissions : { dailyReport: true };
        Object.keys(theirPerms).forEach(section => {
            if (theirPerms[section] && myPerms[section]) {
                locked[section] = sess.name || 'زميل';
            }
        });
    });
    return locked;
}, [activeSessions, currentUserRole, currentUserPermissions, peerLockTick]);

const canEdit = (section) => {
    // الأدمن والإداري يملكان كل الأقسام؛ الفرق بينهما في الهوية والتعافي والتدمير لا في البيانات
    if (currentUserRole === 'admin' || currentUserRole === 'manager') return true;
    if (currentUserRole !== 'operator') return false;
    if (lockedSections[section]) return false;
    // الصلاحيات تأتي من عقدة roles/{uid} السحابية عند تسجيل الدخول (لا من قائمة PIN محلية)
    if (!currentUserPermissions || Object.keys(currentUserPermissions).length === 0) {
        return section === 'dailyReport';
    }
    return !!currentUserPermissions[section];
};

const handleOpenUserManagement = () => {
    if (currentUserRole === 'admin') {
        setShowUserManagementModal(true);
    } else {
        alert('❌ هذه النافذة متاحة فقط لمن سجّل دخوله كمدير للنظام.');
    }
};

const [pendingDeletionRequest, setPendingDeletionRequest] = useState(() => {
    const saved = safeStorage.getItem('pendingDeletionRequest');
    return saved ? JSON.parse(saved) : null;
});
React.useEffect(() => {
    if (pendingDeletionRequest) {
        safeStorage.setItem('pendingDeletionRequest', JSON.stringify(pendingDeletionRequest));
    } else {
        safeStorage.removeItem('pendingDeletionRequest');
    }
}, [pendingDeletionRequest]);

const FIREBASE_DB_URL = "https://hr-cooling-default-rtdb.firebaseio.com/system_bundle.json";
const FIREBASE_STAMP_URL = "https://hr-cooling-default-rtdb.firebaseio.com/system_bundle/lastCloudUpdate.json";
const FIREBASE_BACKUPS_URL = "https://hr-cooling-default-rtdb.firebaseio.com/backups_history";
const FIREBASE_SESSIONS_URL = "https://hr-cooling-default-rtdb.firebaseio.com/active_sessions";

const FIREBASE_ROLES_URL = "https://hr-cooling-default-rtdb.firebaseio.com/roles";
const FIREBASE_AUDIT_LOG_URL = "https://hr-cooling-default-rtdb.firebaseio.com/audit_log";
const FIREBASE_WEB_API_KEY = "AIzaSyAUWG-kTjtwd9VyG6H9s4HueA3Xf1KQdu8";
const FIREBASE_AUTH_BASE = "https://identitytoolkit.googleapis.com/v1";
const FIREBASE_TOKEN_URL = "https://securetoken.googleapis.com/v1/token";

const getStoredAuth = () => {
    try {
        const raw = safeStorage.getItem('firebaseAuthSession');
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
};

const setStoredAuth = (session) => {
    if (session) {
        safeStorage.setItem('firebaseAuthSession', JSON.stringify(session));
    } else {
        safeStorage.removeItem('firebaseAuthSession');
    }
};

// رمز الدخول الرباعي: يفتح جلسة هذا الجهاز فقط — لا يُنشئ صلاحية جديدة ولا يتجاوز
// Firebase، بل يستبدل كتابة البريد وكلمة المرور بتجديد التوكن المخزَّن أصلاً (refreshToken).
// يُخزَّن تجزئة الرمز (SHA-256) لا الرمز نفسه، ومربوطاً بمعرّف الحساب الذي أنشأه — فرمز
// مضبوط لحساب لا يُقبل لحساب آخر يسجّل دخوله لاحقاً على الجهاز نفسه.
const hashDevicePin = async (pin) => {
    const bytes = new TextEncoder().encode('hr-cooling-device-pin:' + pin);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
};

// الجهاز يحمل قائمة حسابات مسجَّلة لا حساباً واحداً: في شعبة تُستعمل فيها أجهزة مشتركة،
// خانة رمز واحدة تعني عملياً أن أول من يضبط رمزه يمنع بقية زملائه من الميزة كلياً.
// كل حساب يحمل تجزئة رمزه وجلسته المحفوظة معه، فلا يتداخل مع غيره ولا يمحوه.
const getDevicePinLocks = () => {
    try {
        const raw = safeStorage.getItem('devicePinLocks');
        if (raw) {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.filter(l => l && l.uid && l.hash) : [];
        }
        // ترحيل الصيغة القديمة (حساب واحد) تلقائياً حتى لا يفقد من ضبط رمزه سابقاً رمزه.
        // لا يُرحَّل إلا إن وُجدت جلسته فعلاً: تسجيل بلا جلسة لا يفتح شيئاً، ووجوده
        // يجعل عرض التفعيل بعد الدخول الكامل يظنّه مسجَّلاً فلا يعرضه — فيعلق بلا مخرج
        const legacyRaw = safeStorage.getItem('devicePinLock');
        if (legacyRaw) {
            const legacy = JSON.parse(legacyRaw);
            const session = getStoredAuth();
            const usable = session && session.refreshToken && legacy && session.uid === legacy.uid;
            safeStorage.removeItem('devicePinLock');
            if (usable && legacy.hash) {
                const migrated = [{ uid: legacy.uid, hash: legacy.hash, name: legacy.name || '', session }];
                safeStorage.setItem('devicePinLocks', JSON.stringify(migrated));
                return migrated;
            }
        }
        return [];
    } catch (e) { return []; }
};

const getDevicePinLockFor = (uid) => getDevicePinLocks().find(l => l.uid === uid) || null;
// تسجيل صالح فعلاً = يحمل جلسة قابلة للتجديد؛ ما دونه لا يفتح شيئاً
const hasUsableDevicePinLock = (uid) => {
    const l = getDevicePinLockFor(uid);
    return !!(l && l.session && l.session.refreshToken);
};

// تعديل تسجيل واحد بعينه دون المساس ببقية الحسابات على الجهاز
const updateDevicePinLock = (uid, patch) => {
    const locks = getDevicePinLocks().map(l => l.uid === uid ? { ...l, ...patch } : l);
    safeStorage.setItem('devicePinLocks', JSON.stringify(locks));
};

const setDevicePinLock = async (uid, pin, name) => {
    const session = getStoredAuth();
    // الجلسة تُلتقط مرة واحدة ويُتحقق أنها لصاحب الرمز نفسه: لو التقطنا جلسة حساب آخر
    // (سباق مصادقة أو خطأ استدعاء) لارتبط رمز فلان بجلسة فلان، ولفشل فتحه دائماً
    if (!session || !session.refreshToken || session.uid !== uid) return false;
    const hash = await hashDevicePin(pin);
    const locks = getDevicePinLocks().filter(l => l.uid !== uid);
    locks.push({ uid, hash, name: name || '', session, lockedUntil: 0 });
    safeStorage.setItem('devicePinLocks', JSON.stringify(locks));
    return true;
};

// بلا uid تمسح الجهاز كله؛ مع uid تمسح صاحبه وحده وتترك بقية الزملاء كما هم
const clearDevicePinLock = (uid) => {
    if (!uid) {
        safeStorage.removeItem('devicePinLocks');
        safeStorage.removeItem('devicePinLock');
        return;
    }
    const remaining = getDevicePinLocks().filter(l => l.uid !== uid);
    if (remaining.length > 0) {
        safeStorage.setItem('devicePinLocks', JSON.stringify(remaining));
    } else {
        safeStorage.removeItem('devicePinLocks');
    }
    safeStorage.removeItem('devicePinLock');
};

// مؤهَّل للدخول السريع إن كان على الجهاز حساب واحد على الأقل يحمل رمزاً وجلسة محفوظة
const isPinEligibleNow = () => getDevicePinLocks().some(l => l.session && l.session.refreshToken);

const signInWithEmail = async (email, password) => {
    const res = await fetch(`${FIREBASE_AUTH_BASE}/accounts:signInWithPassword?key=${FIREBASE_WEB_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (!res.ok) {
        const msg = (data.error && data.error.message) || 'AUTH_FAILED';
        throw new Error(msg);
    }
    const session = {
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        uid: data.localId,
        expiresAt: Date.now() + (parseInt(data.expiresIn, 10) * 1000)
    };
    setStoredAuth(session);
    return session;
};

// إنشاء حساب Firebase حقيقي مباشرة (بلا خادم خلفي — نفس مفتاح الويب المستخدم للدخول
// يكفي لهذا الاستدعاء، فهو إنشاء حساب جديد لا وصولاً لحساب طرف آخر). يعيد الـUID فوراً
// فلا حاجة لنسخه يدوياً من Firebase Console بعد الآن.
const signUpWithEmail = async (email, password) => {
    const res = await fetch(`${FIREBASE_AUTH_BASE}/accounts:signUp?key=${FIREBASE_WEB_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (!res.ok) {
        const msg = (data.error && data.error.message) || 'SIGNUP_FAILED';
        throw new Error(msg);
    }
    return data.localId;
};

// عدّاد حقب المصادقة: كل خروج يبدأ حقبة جديدة، فتُهمَل نتيجة أي تجديد كان في الطريق
const authEpochRef = React.useRef(0);
// بوابة الرمز الرباعي: تبقى مغلقة طوال عرض شاشة الرمز فتمنع cloudFetch من استخدام
// الجلسة المخزَّنة قبل التحقق منه — دون هذا الحاجز، أي طلب مستقبلي يستدعي cloudFetch
// (حتى لو أُضيف لاحقاً بلا علاقة بتسجيل الدخول) يمرّ موثَّقاً بصمت بمجرد وجود جلسة
// محفوظة، بصرف النظر عن دخول الرمز نفسه. تُفتح فوراً بعد التحقق من الرمز داخل
// handlePinLogin نفسها (فهي بحاجة لـ cloudFetch لإكمال الدخول)، أو حين لا تُعرض
// شاشة الرمز أصلاً.
// القيمة الابتدائية تُحسب هنا مباشرة أثناء الرسم الأول، لا داخل useEffect — تأثيرات
// أخرى مسجَّلة قبل تأثير استعادة الجلسة يمكن أن تستدعي cloudFetch في اللحظة نفسها
// التي يُثبَّت فيها الرسم الأول، فلو انتظرت التأثير لإغلاق البوابة لوُجدت نافذة زمنية
// تمرّ خلالها طلبات موثَّقة قبل التحقق من الرمز.
const pinGateOpenRef = React.useRef(!isPinEligibleNow());

// مهلة لكل طلب سحابي: على شبكة ضعيفة قد لا يرد الطلب ولا يفشل، فكان حفظٌ معلّق واحد يوقف كل حفظ بعده، وجلبٌ معلّق
// يوقف وصول تعديلات الزملاء، والشارة «متصل» (2026-12-27). تشمل المهلة قراءة الرد، والكتابة أطول لأن الرفع أبطأ
const READ_TIMEOUT_MS = 45000;
const WRITE_TIMEOUT_MS = 90000;
const fetchWithTimeout = (url, options = {}) => {
    const controller = new AbortController();
    const isRead = !options.method || options.method === 'GET';
    setTimeout(() => controller.abort(), isRead ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);
    return fetch(url, { ...options, signal: controller.signal });
};

const refreshIdTokenIfNeeded = async () => {
    const session = getStoredAuth();
    if (!session) return null;
    if (Date.now() < session.expiresAt - 5 * 60 * 1000) {
        return session;
    }
    const epoch = authEpochRef.current;
    try {
        const res = await fetchWithTimeout(`${FIREBASE_TOKEN_URL}?key=${FIREBASE_WEB_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${session.refreshToken}`
        });
        const data = await res.json();
        if (epoch !== authEpochRef.current) return null;
        if (!res.ok) {
            setStoredAuth(null);
            return null;
        }
        const refreshed = {
            idToken: data.id_token,
            refreshToken: data.refresh_token,
            uid: data.user_id,
            expiresAt: Date.now() + (parseInt(data.expires_in, 10) * 1000)
        };
        setStoredAuth(refreshed);
        return refreshed;
    } catch (e) {
        if (epoch !== authEpochRef.current) return null;
        return session;
    }
};

const signOutFirebase = () => {
    authEpochRef.current += 1;
    setStoredAuth(null);
};

const cloudFetch = async (url, options = {}) => {
    if (!pinGateOpenRef.current) {
        return new Response(null, { status: 401, statusText: 'device pin not yet verified' });
    }
    const session = await refreshIdTokenIfNeeded();
    const separator = url.includes('?') ? '&' : '?';
    const authedUrl = session ? `${url}${separator}auth=${session.idToken}` : url;
    return fetchWithTimeout(authedUrl, options);
};

const logAuditEvent = async (action, displayName) => {
    try {
        const session = getStoredAuth();
        if (!session) return;
        // المستعرض لا يكتب شيئاً، ومحاولة التسجيل ترتد بخطأ صلاحيات فيظهر إنذار كاذب دائم
        if (currentUserRole === 'viewer') return;
        const res = await cloudFetch(`${FIREBASE_AUDIT_LOG_URL}.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                uid: session.uid,
                displayName: displayName || '',
                // الحقول الأربعة وأنواعها مقيّدة بشرط .validate على الخادم:
                // uid يجب أن يساوي auth.uid، والطابع الزمني رقم قريب من وقت الخادم
                action: String(action).slice(0, 200),
                timestamp: Date.now()
            })
        });
        // قيدٌ مرفوض بلا إشعار يعني سجل تدقيق يبدو سليماً وهو فارغ. الرسالة تسمّي
        // التدقيق صراحةً كي لا تُقرأ على أنها فشل حفظ بيانات، وتذكر ساعة الجهاز لأن
        // شرط الخادم يقارن الطابع الزمني بوقته.
        if (!res.ok) {
            setCloudSyncStatus(prev => ({ ...prev, error: `تعذّر تسجيل قيد التدقيق (رمز ${res.status}). بياناتك تُحفظ، لكن سجل التدقيق لا يستقبل القيود — تحقّق من ساعة الجهاز ومن صلاحية حسابك.` }));
        }
    } catch (e) {
        setCloudSyncStatus(prev => ({ ...prev, error: 'تعذّر تسجيل قيد التدقيق: لم يصل الطلب إلى السحابة. بياناتك تُحفظ، لكن سجل التدقيق ناقص.' }));
    }
};

const [isCheckingLogin, setIsCheckingLogin] = useState(false);

// حالات مركز الاستعادة والأرشيف الزمني السحابي (Time-Machine Restore Center)
const [showRestoreCenterModal, setShowRestoreCenterModal] = useState(false);
// الوضع الليلي محفوظ على <html> ويُطبَّق قبل تحميل React؛ هذه الحالة لأيقونة الزر فقط
const [isDarkTheme, setIsDarkTheme] = useState(() => {
    try { return document.documentElement.getAttribute('data-theme') === 'dark'; } catch (e) { return false; }
});
const [availableSnapshots, setAvailableSnapshots] = useState([]);
const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
const [snapshotsError, setSnapshotsError] = useState(null);
const [selectedSnapshotPreview, setSelectedSnapshotPreview] = useState(null);
const [isRestoringSnapshot, setIsRestoringSnapshot] = useState(false);

const [loginInputRole, setLoginInputRole] = useState('operator');
// حين يكون الحساب مفتوحاً على جهاز آخر، نعرض الخيار بدل رسالة مسدودة
const [pendingTakeover, setPendingTakeover] = useState(null);
const [loginEmail, setLoginEmail] = useState('');
const [loginPassword, setLoginPassword] = useState('');
const [showLoginPassword, setShowLoginPassword] = useState(false);
const [loginError, setLoginError] = useState('');

// كل فشل كان يظهر «كلمة المرور غير صحيحة»، حتى انقطاع الإنترنت وإيقاف المحاولات مؤقتاً،
// فيعيد المستخدم كتابة كلمة صحيحة مراراً ويطول الإيقاف
const loginFailureMessage = (err) => {
    // TypeError: الطلب لم يصل. SyntaxError: رد ليس من الخادم (صفحة دخول شبكة عامة)
    if (err instanceof TypeError || err instanceof SyntaxError) return '⚠️ تعذّر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.';
    const code = String((err && err.message) || '');
    if (code.startsWith('TOO_MANY_ATTEMPTS')) return '⏳ أوقف الخادم الدخول مؤقتاً لكثرة المحاولات. انتظر ربع ساعة ثم أعد المحاولة.';
    if (code.startsWith('USER_DISABLED')) return '⛔ هذا الحساب معطَّل. راجع مدير النظام.';
    // الرموز بأسمائها: أعطال إعداد الخدمة تحمل INVALID وMISSING أيضاً وليست كلمة مرور خاطئة
    if (/^(INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|INVALID_EMAIL|EMAIL_NOT_FOUND|MISSING_PASSWORD|MISSING_EMAIL)/.test(code)) return '❌ البريد الإلكتروني أو كلمة المرور غير صحيحة!';
    return `❌ تعذّر الدخول. أبلغ مدير النظام بهذا الرمز: ${code}`;
};

const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setLoginError('');
    // التعبئة التلقائية من المتصفح قد لا تُطلق onChange، فنقرأ الحقل مباشرة عند الحاجة
    const emailEl = document.getElementById('loginEmailInput');
    const passwordEl = document.getElementById('loginPasswordInput');
    const email = (loginEmail || (emailEl && emailEl.value) || '').trim();
    const password = loginPassword || (passwordEl && passwordEl.value) || '';
    if (!email || !password) {
        setLoginError('⚠️ يرجى إدخال البريد الإلكتروني وكلمة المرور.');
        return;
    }

    setIsCheckingLogin(true);

    let session;
    try {
        session = await signInWithEmail(email, password);
    } catch (err) {
        setIsCheckingLogin(false);
        setLoginError(loginFailureMessage(err));
        return;
    }

    let roleData = null;
    let roleFetchFailed = false;
    try {
        const roleRes = await cloudFetch(`${FIREBASE_ROLES_URL}/${session.uid}.json`);
        if (roleRes.ok) {
            roleData = await roleRes.json();
        } else {
            roleFetchFailed = true;
        }
    } catch (err) {
        console.warn("Role fetch error during login:", err);
        roleFetchFailed = true;
    }

    // تعذّر القراءة غير غياب الدور: كانا يظهران معاً «غير مخوّل» والسبب انقطاع عابر
    if (roleFetchFailed) {
        setIsCheckingLogin(false);
        signOutFirebase();
        setLoginError('⚠️ كلمة المرور صحيحة، لكن تعذّرت قراءة صلاحية حسابك. تحقق من الإنترنت ثم أعد المحاولة.');
        return;
    }

    if (!roleData || !roleData.role) {
        setIsCheckingLogin(false);
        signOutFirebase();
        setLoginError('❌ هذا الحساب غير مخوّل للدخول (لا يوجد دور مسند له). راجع مدير النظام.');
        return;
    }

    const targetUser = { id: session.uid, name: roleData.name || email, role: roleData.role, permissions: roleData.permissions || {} };
    const loggedIn = await proceedAfterAuth(targetUser, roleData);

    // بعد نجاح دخول كامل ببريد وكلمة مرور فعلياً (لا حين توقّف الأمر عند مطالبة
    // بإنهاء جلسة جهاز آخر) اعرض إتاحة رمز رباعي لهذا الجهاز — لا يُعرض بعد دخول
    // بالرمز نفسه (يملكه أصلاً)، ولا لحساب الاطلاع (بلا فائدة تُذكر) إلا من يعمل على الدورات
    if (loggedIn && (targetUser.role !== 'viewer' || targetUser.permissions.courses === true) && !hasUsableDevicePinLock(targetUser.id) && !safeStorage.getItem('pinOfferDeclined_' + targetUser.id)) {
        setPendingPinOfferUser(targetUser);
        setShowSetPinOffer(true);
    }
};

// فحص هل الحساب مستخدم حالياً من جهاز آخر (قفل الجلسة الفردية)، ثم إتمام الدخول.
// مشتركة بين الدخول الكامل (بريد وكلمة مرور) والدخول السريع (الرمز الرباعي).
// تُعيد true إن أتمّت الدخول فعلياً، و false إن توقّفت عند مطالبة تولّي الجلسة —
// فارق يحتاجه استدعاء handleLogin ليعرف هل يعرض إتاحة الرمز الرباعي أم لا.
const proceedAfterAuth = async (targetUser, roleData) => {
    // لا يُطبَّق على حسابات الاطلاع: لا تكتب شيئاً، ويجوز استعمالها من عدة أجهزة معاً
    const enforcesSessionLock = targetUser.role !== 'viewer';
    if (enforcesSessionLock) try {
        const sessRes = await cloudFetch(`${FIREBASE_SESSIONS_URL}/${targetUser.id}.json?t=${Date.now()}`);
        if (sessRes.ok) {
            const sessData = await sessRes.json();
            if (sessData && sessData.sessionId && sessData.lastSeen) {
                const elapsed = Date.now() - sessData.lastSeen;
                if (elapsed < 15000 && sessData.sessionId !== currentSessionIdRef.current) {
                    // لا نسدّ الطريق: من وصل هو من يقرّر. القرار يُستأنف في completeLogin.
                    setIsCheckingLogin(false);
                    setPendingTakeover({
                        targetUser: targetUser,
                        roleData: roleData,
                        otherDeviceSeconds: Math.max(1, Math.round(elapsed / 1000))
                    });
                    return false;
                }
            }
        }
    } catch (err) {
        console.warn("Session check error:", err);
    }

    await completeLogin(targetUser, roleData);
    return true;
};

// إتمام الدخول بعد اجتياز فحص الجلسة — أو بعد أن يختار المستخدم إنهاء الجلسة الأخرى
const completeLogin = async (targetUser, roleData) => {
    const enforcesSessionLock = targetUser.role !== 'viewer';

    // حجز الجلسة الفردية للجهاز الحالي
    const newSessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 7);
    currentSessionIdRef.current = newSessionId;
    currentUserIdRef.current = targetUser.id;
    currentUserPriorityRef.current = roleData.editPriority || 99;

    // تسجيل الرمز يحمل نسخة من الجلسة لحظة ضبطه: تُحدَّث بعد كل دخول. بدونه تبقى جلسة منتهية
    // (تغيير كلمة المرور مثلاً) في التسجيل، فيفشل الرمز كل مرة ولا يُعرض ضبطه من جديد لأنه موجود
    const liveSession = getStoredAuth();
    if (liveSession && liveSession.uid === targetUser.id && getDevicePinLockFor(targetUser.id)) {
        updateDevicePinLock(targetUser.id, { session: liveSession, lockedUntil: 0 });
    }

    if (enforcesSessionLock) try {
        await cloudFetch(`${FIREBASE_SESSIONS_URL}/${targetUser.id}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sessionId: newSessionId,
                userId: targetUser.id,
                name: targetUser.name,
                role: targetUser.role,
                permissions: targetUser.permissions || {},
                editPriority: roleData.editPriority || 99,
                lastSeen: Date.now()
            })
        });
    } catch (e) {}

    setCurrentUserRole(targetUser.role);
    setCurrentUserName(targetUser.name);
    setCurrentUserPermissions(targetUser.permissions);
    // اسم منظم الموقف = صاحب الحساب (2026-09-24). كان الحقل سحابياً مشتركاً فأُوقف تعيينه هنا
    // (شكوى "حساب أحد المنظمين يظهر اسم غيره"، وتصادم البثّ مع الحفظ الجاري). صار خاصاً بكل جهاز:
    // لا يُطبَّق من الحزم الواردة، ولا في بصمة المزامنة، ولا يُطلق البثّ — فتعيينه هنا آمن،
    // ويبقى قابلاً للتعديل يدوياً على هذا الجهاز.
    setDataEntryOperator(targetUser.name || '');
    logAuditEvent('login', targetUser.name);
    setIsCheckingLogin(false);
    setPendingTakeover(null);
    setShowWelcome(false);
    setLoginEmail('');
    setLoginPassword('');
    setShowLoginPassword(false);
    setShowLoginModal(false);
    setShowPinScreen(false);
    setPinInput('');
    setPinError('');
    setPinAttempts(0);
    // بيانات الملاك لم تعد مقروءة بلا حساب، فجلبها عند فتح الصفحة (قبل الدخول) يُرفض.
    // نُعيد الجلب فور اكتمال الدخول بدل انتظار الدورة التالية للاستطلاع بعد خمس ثوانٍ
    fetchCloudData();
};

// الدخول السريع بالرمز الرباعي: يجدّد التوكن المخزَّن أصلاً (refreshToken) بدل طلب
// بريد وكلمة مرور من جديد، ثم يكمل بنفس مسار الدخول الكامل تماماً (فحص الجلسة،
// قراءة الدور والصلاحيات الحيّة من roles/{uid} — لا تُقرأ من تخزين محلي قديم قد يكون تغيّر)
// حارس تزامن: نقرة مزدوجة أو Enter مع نقرة الزر معاً قد يستدعيان هذه الدالة مرتين
// قبل أن يلتقط أيّهما تحديث pinAttempts من الآخر — فيُهدَر عدّ محاولة كاملة. المرجع
// (لا حالة React) يُقفَل فوراً ومتزامناً في أول سطر، فلا نافذة زمنية للتسابق.
const isPinSubmittingRef = React.useRef(false);

const handlePinLogin = async (uid) => {
    if (isPinSubmittingRef.current) return;
    isPinSubmittingRef.current = true;
    try {
        setPinError('');
        const lock = getDevicePinLockFor(uid);
        if (!lock || !lock.session || !lock.session.refreshToken) {
            clearDevicePinLock(uid);
            pinGateOpenRef.current = true;
            setShowPinScreen(false);
            setSelectedPinUid(null);
            setShowWelcome(true);
            return;
        }

        // تهدئة زمنية بدل الحذف: على جهاز مشترك، من يجرّب رموزاً على حساب زميله
        // (عن قصد أو خطأ) لا يجوز أن يُلغي تسجيله ويُجبره على دخول كامل — يُجمَّد مؤقتاً فقط
        if (lock.lockedUntil && Date.now() < lock.lockedUntil) {
            const mins = Math.max(1, Math.ceil((lock.lockedUntil - Date.now()) / 60000));
            setPinInput('');
            setPinError(`⏳ أُوقف إدخال الرمز لهذا الحساب مؤقتاً بعد محاولات خاطئة. أعد المحاولة بعد ${mins} دقيقة، أو ادخل بالبريد وكلمة المرور.`);
            return;
        }

        const enteredHash = await hashDevicePin(pinInput);
        if (enteredHash !== lock.hash) {
            const attempts = pinAttempts + 1;
            setPinInput('');
            if (attempts >= 5) {
                updateDevicePinLock(uid, { lockedUntil: Date.now() + 15 * 60 * 1000 });
                setPinAttempts(0);
                // يبقى على شاشة هذا الحساب ليقرأ سبب التوقف — إعادته لقائمة الاختيار
                // تُخفي الرسالة فيظنّ أن الزر معطّل بلا سبب
                setPinError('⛔ تجاوزت عدد المحاولات المسموح. أُوقف رمز هذا الحساب 15 دقيقة — تسجيله لم يُحذف، ويمكن لصاحبه الدخول بالبريد وكلمة المرور.');
                return;
            }
            setPinAttempts(attempts);
            setPinError(`❌ رمز غير صحيح (${5 - attempts} محاولات متبقية).`);
            return;
        }

        // الرمز صحيح: تُنصَّب جلسة صاحبه لتُستعمل في التجديد (تجديد التوكن يمرّ بـ fetch
        // مباشر لا بـ cloudFetch، فلا تحتاج فتح البوابة) — والبوابة تبقى مغلقة عمداً حتى
        // يثبت أن الجلسة المجدَّدة تخصّ فعلاً صاحب الرمز، فلا يُستعمل توكن غير مُتحقَّق منه
        setStoredAuth(lock.session);

        setIsCheckingLogin(true);
        const refreshed = await refreshIdTokenIfNeeded();
        // إعادة التحقق من الحساب بعد التجديد غير المتزامن: لو بدّل تبويب آخر الجلسة
        // المخزَّنة أثناء هذا الانتظار، لا نكمل الدخول بحساب غير الذي تحقّق منه الرمز
        if (!refreshed || refreshed.uid !== lock.uid) {
            // الجلسة غير موثوقة: تُمحى ولا تُترك منصَّبة، والتسجيل يبقى لصاحبه
            signOutFirebase();
            pinGateOpenRef.current = true;
            setIsCheckingLogin(false);
            setShowPinScreen(false);
            setSelectedPinUid(null);
            setShowWelcome(true);
            setShowLoginModal(true);
            setLoginError('⚠️ انتهت جلستك المحفوظة على هذا الجهاز. سجّل الدخول الكامل من جديد.');
            return;
        }

        // ثبتت هوية الجلسة الآن: تُفتح البوابة، ويُحدَّث التسجيل بالجلسة المجدَّدة حتى
        // لا يُعاد استعمال توكن قديم في المرات القادمة (رموز التجديد تُدوَّر أحياناً)
        pinGateOpenRef.current = true;
        updateDevicePinLock(uid, { session: refreshed, lockedUntil: 0 });

        // نميّز عطل الاتصال العابر (لا اتصال إنترنت لحظياً) عن رفض الخادم الصريح —
        // بلا هذا التمييز، رمز صحيح يُدخَل أثناء انقطاع شبكة وجيز كان يُفسَّر بالخطأ
        // كحساب فقد صلاحيته، فيُمحى الرمز والجلسة كلياً على جهاز يعمل بلا عطل حقيقي
        let roleData = null;
        let roleFetchFailed = false;
        try {
            const roleRes = await cloudFetch(`${FIREBASE_ROLES_URL}/${refreshed.uid}.json`);
            if (roleRes.ok) {
                roleData = await roleRes.json();
            } else {
                roleFetchFailed = true;
            }
        } catch (err) {
            console.warn("Role fetch error during PIN login:", err);
            roleFetchFailed = true;
        }

        if (roleFetchFailed) {
            setIsCheckingLogin(false);
            setPinError('⚠️ تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى — رمزك لم يُمحَ.');
            return;
        }

        if (!roleData || !roleData.role) {
            // هنا فقط الخادم ردّ فعلاً بعدم وجود صلاحية — رفض حقيقي، لا عطل شبكة
            clearDevicePinLock(uid);
            signOutFirebase();
            setIsCheckingLogin(false);
            setShowPinScreen(false);
            setSelectedPinUid(null);
            setShowWelcome(true);
            setShowLoginModal(true);
            setLoginError('❌ هذا الحساب لم يعد مخوّلاً للدخول. راجع مدير النظام.');
            return;
        }

        const targetUser = { id: refreshed.uid, name: roleData.name || '', role: roleData.role, permissions: roleData.permissions || {} };
        // اسم التسجيل المحلي على هذا الجهاز لقطة أُخذت عند ضبط الرمز — لو غيّر مدير
        // النظام اسم الحساب لاحقاً (مثلاً أُعيد إسناد الحساب لموظف آخر)، تبقى شاشة
        // "من أنت؟" على هذا الجهاز تعرض الاسم القديم حتى يُحدَّث هنا من مصدر الحقيقة
        if (roleData.name && roleData.name !== lock.name) {
            updateDevicePinLock(uid, { name: roleData.name });
        }
        await proceedAfterAuth(targetUser, roleData);
    } finally {
        isPinSubmittingRef.current = false;
    }
};

// «دخول بحساب آخر» لا يمحو أرصدة الزملاء على الجهاز — يفتح الدخول الكامل فقط،
// ومن يُتمّه يُضاف إلى قائمة الجهاز بجانبهم لا بدلاً منهم
const useAnotherAccount = () => {
    // سؤال الاستبدال المعلّق يخص الحساب السابق: لو بقي لظهر في نافذة الدخول وأكّد دخوله هو
    setPendingTakeover(null);
    setStoredAuth(null);
    pinGateOpenRef.current = true;
    setShowPinScreen(false);
    setSelectedPinUid(null);
    setPinInput('');
    setPinError('');
    setPinAttempts(0);
    setShowWelcome(true);
    setShowLoginModal(true);
};

// المستخدم اختار المتابعة: نكتب معرّف جلسة جديداً، فيلتقطه نبض الجهاز الآخر
// خلال خمس ثوانٍ ويسجّل خروجه برسالة تشرح ما جرى.
const confirmSessionTakeover = async () => {
    if (!pendingTakeover) return;
    const { targetUser, roleData } = pendingTakeover;
    setPendingTakeover(null);
    setIsCheckingLogin(true);
    await completeLogin(targetUser, roleData);
};

const cancelSessionTakeover = () => {
    setPendingTakeover(null);
    signOutFirebase();
    setLoginPassword('');
    setShowLoginPassword(false);
};

const handleLogout = () => {
    if (currentUserIdRef.current) {
        const uid = currentUserIdRef.current;
        cloudFetch(`${FIREBASE_SESSIONS_URL}/${uid}.json`, { method: 'DELETE' }).catch(() => {});
    }
    // الخروج يُنهي الجلسة الفاعلة على الشاشة فقط، ولا يُلغي تسجيل الرمز: على جهاز
    // مشترك، خروج الموظف ليُسلّم الجهاز لزميله يجب ألا يُجبره على دخول كامل في دوره
    // القادم. جلسته محفوظة داخل تسجيله هو (لا في الجلسة الفاعلة التي تُمسح الآن)،
    // ومن أراد إلغاء وصوله السريع فعلاً فزرّ «إلغاء رمزي» موجود لذلك صراحةً.
    // قبل محو الجلسة: قسم الدورات يحفظ المعلّق ويترك الدور بها
    coursesIO.signingOut();
    signOutFirebase();
    currentUserIdRef.current = null;
    currentSessionIdRef.current = null;
    setCurrentUserRole(null);
    setCurrentUserName('');
    setCurrentUserPermissions({});
    // الخروج يُعيد شاشة الترحيب: بدونها يبقى الخارج (أو زميله على جهاز مشترك) أمام
    // صفحة بلا أي مدخل للدخول من جديد إلا بإعادة تحميل الصفحة يدوياً
    setShowWelcome(true);
    setShowPinScreen(false);
    setSelectedPinUid(null);
    setPinInput('');
    setPinError('');
    setPinAttempts(0);
};

// فحص نبض الجلسة النشطة وطرد الجلسات في حال تسجيل الدخول من مكان آخر
React.useEffect(() => {
    if (!currentUserRole || !currentUserIdRef.current || !currentSessionIdRef.current || currentUserRole === 'viewer') return;
    const uid = currentUserIdRef.current;
    const sid = currentSessionIdRef.current;

    const heartbeat = async () => {
        try {
            const checkRes = await cloudFetch(`${FIREBASE_SESSIONS_URL}/${uid}.json?t=${Date.now()}`);
            if (checkRes.ok) {
                const sessData = await checkRes.json();
                if (sessData && sessData.sessionId && sessData.sessionId !== sid) {
                    alert('⚠️ تنبيه أمني: تم تسجيل الدخول إلى هذا الحساب من جهاز آخر أو تم فك القفل من قبل مدير النظام. تم إنهاء جلستك على هذا الجهاز.');
                    handleLogout();
                    return;
                }
            }
            await cloudFetch(`${FIREBASE_SESSIONS_URL}/${uid}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: sid,
                    userId: uid,
                    name: currentUserName,
                    role: currentUserRole,
                    permissions: currentUserPermissions || {},
                    editPriority: currentUserPriorityRef.current,
                    lastSeen: Date.now()
                })
            });
        } catch (e) {}
    };

    const interval = setInterval(heartbeat, 5000);
    return () => clearInterval(interval);
}, [currentUserRole, currentUserName]);

// تحرير الجلسة عند إغلاق المتصفح أو التبويب
React.useEffect(() => {
    const handleBeforeUnload = () => {
        if (currentUserIdRef.current) {
            // لا يمكن انتظار تجديد التوكن هنا (await يُبطل keepalive)، فنستعمل التوكن المخزَّن مباشرةً
            const unloadSession = getStoredAuth();
            const unloadUrl = `${FIREBASE_SESSIONS_URL}/${currentUserIdRef.current}.json` + (unloadSession ? `?auth=${unloadSession.idToken}` : '');
            fetch(unloadUrl, {
                method: 'DELETE',
                keepalive: true
            });
        }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
}, []);

// استطلاع الجلسات النشطة — يغذّي قفل التحرير بين الأقران ومؤشرات الاتصال في جدول المستخدمين
React.useEffect(() => {
    if (!currentUserRole || currentUserRole === 'viewer') return;
    const fetchSessions = async () => {
        try {
            const res = await cloudFetch(`${FIREBASE_SESSIONS_URL}.json?t=${Date.now()}`);
            if (res.ok) {
                const data = await res.json();
                // نتيجة مطابقة لما قبلها تُترك كما هي: الاستعلام كل 3 ثوانٍ كان يعيد رسم الشاشة كلها بلا تغيير
                const next = data || {};
                setActiveSessions(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
            }
        } catch (e) {}
    };
    fetchSessions();
    const interval = setInterval(fetchSessions, 3000);
    return () => clearInterval(interval);
}, [currentUserRole]);

const handleForceEvictSession = async (userId, userName) => {
    if (!userId) {
        alert('⛔ لا يمكن فك القفل: هذا الحساب غير مربوط بمعرّف Firebase (UID) بعد.');
        return;
    }
    if (!confirm(`⚠️ هل أنت متأكد من فك قفل وإنهاء جلسة المستخدم (${userName})؟\nسيتم تحرير الحساب فوراً ليتمكن من تسجيل الدخول من أي جهاز جديد.`)) return;
    try {
        await cloudFetch(`${FIREBASE_SESSIONS_URL}/${userId}.json`, { method: 'DELETE' });
        setActiveSessions(prev => {
            const next = { ...prev };
            delete next[userId];
            return next;
        });
        showCustomAlert(`✅ تم فك قفل جلسة (${userName}) بنجاح!`, 'success');
    } catch (err) {
        alert('❌ خطأ في فك القفل: ' + err.message);
    }
};

// حذف آخر مدير أو تنزيل رتبته يقفل إدارة الحسابات نهائياً — لا مخرج إلا يدوياً من لوحة Firebase
const isLastActiveAdmin = (userId) => {
    const activeAdmins = systemUsers.filter(u => u.role === 'admin' && u.active !== false);
    return activeAdmins.length === 1 && activeAdmins[0].id === userId;
};

const handleSaveUser = async (e) => {
    if (e) e.preventDefault();
    const name = userFormName.trim();
    if (!name) {
        alert('⚠️ يرجى إدخال اسم المستخدم!');
        return;
    }

    let targetUid = userFormUid.trim();
    // مستخدم جديد بلا UID مُلصَق يدوياً: يُنشأ له حساب Firebase حقيقي هنا مباشرة —
    // بريد تقني تلقائي (لا يحتاج المدير كتابته)، وكلمة مرور يختارها هو فقط.
    if (!editingUserId && !targetUid) {
        const password = userFormPassword.trim();
        if (!password || password.length < 6) {
            alert('⚠️ يرجى إدخال كلمة مرور من 6 أحرف على الأقل لإنشاء حساب هذا المستخدم!');
            return;
        }
        // شاشة الدخول لا تقصّ كلمة المرور، فلا تُقصّ هنا بصمت
        if (password !== userFormPassword) {
            alert('⚠️ في أول كلمة المرور أو آخرها مسافة. احذفها ثم أعد الحفظ.');
            return;
        }
        const autoEmail = loginEmailOf(userFormLocalPart);
        if (!autoEmail) {
            alert('⚠️ اسم الدخول كلمة إنجليزية واحدة، بلا مسافات ولا @ وما بعدها (مثال: fatima). يُقبل فيها الرقم والنقطة والشرطة بين الحروف.');
            return;
        }
        const localPart = autoEmail.split('@')[0];
        try {
            targetUid = await signUpWithEmail(autoEmail, password);
        } catch (err) {
            const isDuplicate = err && String(err.message || '').includes('EMAIL_EXISTS');
            alert(isDuplicate
                ? ('⛔ اسم الدخول "' + localPart + '" مُستخدَم بالفعل لحساب آخر. جرّب اسماً مختلفاً (مثلاً بإضافة الاسم الثاني).')
                : ('⛔ تعذّر إنشاء حساب Firebase لهذا المستخدم:' + String.fromCharCode(10,10) + ((err && err.message) || 'خطأ غير معروف')));
            return;
        }
        alert('✅ أُنشئ حساب الدخول بنجاح:' + String.fromCharCode(10,10) + 'البريد: ' + autoEmail + String.fromCharCode(10) + 'كلمة المرور: (كما أدخلتها الآن)' + String.fromCharCode(10,10) + 'سلّم هذين للمستخدم — لن يظهر البريد مرة أخرى تلقائياً.');
    }
    // UID مطلوب فقط عند إنشاء حساب جديد (والحساب الجديد يحصل عليه تلقائياً أعلاه
    // عبر التسجيل، أو يُلصَق يدوياً). تعديل حساب قائم لم يُربَط بـUID من قبل
    // (حسابات PIN فقط — الوضع المعتاد لمعظم حسابات النظام) يبقى ممكناً بلا UID،
    // كما كان يعمل دائماً قبل إضافة ميزة الربط (ملاحظة المستخدم 2026-09-18).
    if (!editingUserId && !targetUid) {
        alert('⚠️ يرجى إدخال معرّف حساب Firebase (UID) الخاص بهذا المستخدم! تنسخه من Firebase Console ← Authentication ← Users.');
        return;
    }

    const existingWithUid = targetUid && systemUsers.find(u => String(u.uid || '').trim() === targetUid && u.id !== editingUserId);
    if (existingWithUid) {
        alert(`⚠️ هذا المعرّف (UID) مسند بالفعل للمستخدم (${existingWithUid.name})! كل حساب Firebase يُسند لمستخدم واحد فقط.`);
        return;
    }

    if (editingUserId && userFormRole !== 'admin' && isLastActiveAdmin(editingUserId)) {
        alert('⛔ لا يمكن تنزيل رتبة آخر مدير نظام نشط.\n\nلو فقد هذا الحساب صفة المدير، لن يستطيع أحد إسناد الأدوار بعدها، ولن يُفتح النظام إلا بتدخل يدوي من لوحة Firebase.\n\nعيّن مديراً آخر أولاً، ثم أعد المحاولة.');
        return;
    }

    const parsedPriority = parseInt(userFormPriority, 10);
    const priorityToSave = (isNaN(parsedPriority) || parsedPriority < 1) ? 99 : parsedPriority;

    let updatedUsers;
    const permsToSave = (userFormRole === 'admin' || userFormRole === 'manager')
        ? { dailyReport: true, staffMaster: true, safety: true, evaluation: true }
        : userFormRole === 'viewer'
            ? { dailyReport: false, staffMaster: false, safety: false, evaluation: false, courses: userFormPerms.courses === true }
            : userFormPerms;

    if (editingUserId) {
        updatedUsers = systemUsers.map(u => u.id === editingUserId ? { ...u, name, role: userFormRole, uid: targetUid, editPriority: priorityToSave, permissions: permsToSave } : u);
        alert(`✅ تم تحديث بيانات وصلاحيات المستخدم (${name}) بنجاح!`);
    } else {
        const newUser = {
            id: 'usr_' + Date.now(),
            name,
            role: userFormRole,
            uid: targetUid,
            editPriority: priorityToSave,
            permissions: permsToSave,
            active: true,
            createdAt: new Date().toLocaleDateString('ar-IQ')
        };
        updatedUsers = [...systemUsers, newUser];
        alert(`✅ تم إضافة المستخدم الجديد (${name}) بالصلاحيات المحددة بنجاح!`);
    }

    setSystemUsers(updatedUsers);
    safeStorage.setItem('systemUsersList', JSON.stringify(updatedUsers));

    // مصدر الحقيقة للصلاحيات هو عقدة roles/{uid} السحابية — تُقرأ عند كل تسجيل دخول
    // الحساب المعطَّل لا تُكتب عقدته، وإلا عاد قادراً على الدخول. تُكتب عند إعادة التفعيل
    const disabled = editingUserId && updatedUsers.find(u => u.id === editingUserId)?.active === false;
    if (!disabled) cloudFetch(`${FIREBASE_ROLES_URL}/${targetUid}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, role: userFormRole, editPriority: priorityToSave, permissions: permsToSave })
    }).then(res => {
        if (res.ok) {
            logAuditEvent(`update_role:${targetUid}`, currentUserName);
        } else {
            alert('⚠️ حُفظت البيانات محلياً، لكن الدور لم يصل إلى Firebase (رمز ' + res.status + ').' + String.fromCharCode(10,10) + 'لن يستطيع هذا المستخدم الدخول حتى ينجح الحفظ. راجع قواعد الأمان: عقدة roles تحتاج صلاحية كتابة للمدير.');
        }
    }).catch(err => {
        alert('⚠️ حُفظت البيانات محلياً، لكن تعذّر الوصول إلى Firebase لحفظ الدور:' + String.fromCharCode(10,10) + (err && err.message ? err.message : 'خطأ في الشبكة'));
    });
    pushDataToCloud({
        staffData: staff,
        systemUsersList: updatedUsers,
        officialHolidaysList: officialHolidays,
        hourlyLeaveRecords: hourlyLeaveRecords,
        hourlyLeaveTimings: hourlyLeaveTimings,
        timeFormCodeEdits: timeFormCodeEdits,
        mealAuthorizations: mealAuthorizations,
        overtimeHoursRecords: overtimeHoursRecords,
        dailyStatusOverrides: dailyStatusOverrides,
        shiftAnchorDate: anchorDate,
        threeShiftAnchorSquad: threeShiftAnchorSquad,
        twoShiftAnchorSquad: twoShiftAnchorSquad,
        dataEntryOperator: dataEntryOperator,
        overtimeSelectedIds: overtimeIds,
        overtimeByMonth: overtimeByMonth,
        lastCloudUpdate: new Date().toISOString(),
        pendingDeletionRequest: pendingDeletionRequest
    });

    setEditingUserId(null);
    setUserFormName('');
    setUserFormRole('operator');
    setUserFormUid('');
    setUserFormPassword('');
    setUserFormLocalPart('');
    setUserFormManualUid(false);
    setUserFormPriority('99');
    setUserFormPerms({
        dailyReport: true,
        staffMaster: false,
        safety: false,
        evaluation: false
    });
};

const handleEditUserClick = (u) => {
    setEditingUserId(u.id);
    setUserFormName(u.name);
    setUserFormRole(u.role);
    setUserFormUid(u.uid || '');
    setUserFormPassword('');
    setUserFormLocalPart('');
    setUserFormManualUid(true);
    setUserFormPriority(String(u.editPriority || 99));
    const stored = u.permissions || {
        dailyReport: true,
        staffMaster: u.role === 'admin',
        safety: u.role === 'admin',
        evaluation: u.role === 'admin'
    };
    // المُدخل القديم بلا صلاحيات يملك الموقف اليومي ضمناً: تُثبَّت، فلا يفقده بإضافة خانة
    setUserFormPerms(u.role === 'operator' && !Object.keys(stored).length ? { dailyReport: true } : stored);
    // تمرير الشاشة فورياً وسلساً للأعلى إلى حقول التعديل والتركيز عليها تلقائياً
    setTimeout(() => {
        const scrollContainer = document.getElementById('userModalScrollBody');
        if (scrollContainer) {
            scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
        }
        const uidInput = document.getElementById('userFormUidInput');
        if (uidInput) {
            uidInput.focus();
            uidInput.select();
        }
    }, 40);
};

const handleCancelUserEdit = () => {
    setEditingUserId(null);
    setUserFormName('');
    setUserFormRole('operator');
    setUserFormUid('');
    setUserFormPassword('');
    setUserFormLocalPart('');
    setUserFormManualUid(false);
    setUserFormPriority('99');
    setUserFormPerms({
        dailyReport: true,
        staffMaster: false,
        safety: false,
        evaluation: false
    });
};

const handleDeleteUser = (userId) => {
    if (isLastActiveAdmin(userId)) {
        alert('⛔ لا يمكن حذف آخر مدير نظام نشط.\n\nعيّن مديراً آخر أولاً، ثم أعد المحاولة.');
        return;
    }
    const userToDelete = systemUsers.find(u => u.id === userId);
    if (!userToDelete) return;
    if (!confirm(`⚠️ هل أنت متأكد من حذف المستخدم (${userToDelete.name}) نهائياً؟`)) return;

    // الدخول يُصرَّح من عقدة roles/{uid} وحدها: حذف السطر محلياً لا يسحب الوصول
    if (userToDelete.uid) {
        cloudFetch(`${FIREBASE_ROLES_URL}/${userToDelete.uid}.json`, { method: 'DELETE' })
            .then(res => {
                if (!res.ok) {
                    alert('⚠️ حُذف المستخدم محلياً، لكن لم يُحذف دوره من Firebase (رمز ' + res.status + ').' + String.fromCharCode(10,10) + 'سيبقى قادراً على الدخول حتى يُحذف سجله. راجع عقدة roles في لوحة Firebase.');
                }
            })
            .catch(() => {
                alert('⚠️ حُذف المستخدم محلياً، لكن تعذّر الوصول إلى Firebase لحذف دوره. سيبقى قادراً على الدخول حتى ينجح الحذف.');
            });
        logAuditEvent('revoke_role:' + userToDelete.uid, currentUserName);
    }

    const updatedUsers = systemUsers.filter(u => u.id !== userId);
    setSystemUsers(updatedUsers);
    safeStorage.setItem('systemUsersList', JSON.stringify(updatedUsers));
    pushDataToCloud({
        staffData: staff,
        systemUsersList: updatedUsers,
        officialHolidaysList: officialHolidays,
        hourlyLeaveRecords: hourlyLeaveRecords,
        hourlyLeaveTimings: hourlyLeaveTimings,
        timeFormCodeEdits: timeFormCodeEdits,
        mealAuthorizations: mealAuthorizations,
        overtimeHoursRecords: overtimeHoursRecords,
        dailyStatusOverrides: dailyStatusOverrides,
        shiftAnchorDate: anchorDate,
        threeShiftAnchorSquad: threeShiftAnchorSquad,
        twoShiftAnchorSquad: twoShiftAnchorSquad,
        dataEntryOperator: dataEntryOperator,
        overtimeSelectedIds: overtimeIds,
        overtimeByMonth: overtimeByMonth,
        lastCloudUpdate: new Date().toISOString(),
        pendingDeletionRequest: pendingDeletionRequest
    });
    if (editingUserId === userId) handleCancelUserEdit();
    alert(`✅ تم حذف المستخدم (${userToDelete.name}) بنجاح.`);
};

const handleToggleUserActive = (userId) => {
    if (isLastActiveAdmin(userId)) {
        alert('⛔ لا يمكن تعطيل آخر مدير نظام نشط.\n\nعيّن مديراً آخر أولاً، ثم أعد المحاولة.');
        return;
    }
    const userToToggle = systemUsers.find(u => u.id === userId);
    if (!userToToggle) return;
    const willBeActive = !(userToToggle.active !== false);
    // «تعطيل الحساب» يجب أن يسحب الوصول فعلاً: الدخول يقرأ roles/{uid} ولا يعرف شيئاً
    // عن العلم المحلي active، فبدون حذف العقدة يبقى الحساب المعطَّل قادراً على الدخول.
    if (userToToggle.uid) {
        const revokeOrRestore = willBeActive
            ? cloudFetch(`${FIREBASE_ROLES_URL}/${userToToggle.uid}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: userToToggle.name,
                    role: userToToggle.role,
                    editPriority: userToToggle.editPriority || 99,
                    permissions: userToToggle.permissions || {}
                })
            })
            : cloudFetch(`${FIREBASE_ROLES_URL}/${userToToggle.uid}.json`, { method: 'DELETE' });
        revokeOrRestore
            .then(res => {
                if (!res.ok) {
                    alert((willBeActive
                        ? '⚠️ فُعّل الحساب محلياً، لكن لم يُستعد دوره في Firebase (رمز ' + res.status + ').' + String.fromCharCode(10,10) + 'لن يستطيع الدخول حتى ينجح الحفظ.'
                        : '⚠️ عُطّل الحساب محلياً، لكن لم يُحذف دوره من Firebase (رمز ' + res.status + ').' + String.fromCharCode(10,10) + 'سيبقى قادراً على الدخول حتى ينجح الحذف.'));
                }
            })
            .catch(() => {
                alert(willBeActive
                    ? '⚠️ فُعّل الحساب محلياً، لكن تعذّر الوصول إلى Firebase لاستعادة دوره. لن يستطيع الدخول حتى ينجح الحفظ.'
                    : '⚠️ عُطّل الحساب محلياً، لكن تعذّر الوصول إلى Firebase لحذف دوره. سيبقى قادراً على الدخول حتى ينجح الحذف.');
            });
        logAuditEvent((willBeActive ? 'enable_account:' : 'disable_account:') + userToToggle.uid, currentUserName);
    }
    const updatedUsers = systemUsers.map(u => u.id === userId ? { ...u, active: willBeActive } : u);
    setSystemUsers(updatedUsers);
    safeStorage.setItem('systemUsersList', JSON.stringify(updatedUsers));
    pushDataToCloud({
        staffData: staff,
        systemUsersList: updatedUsers,
        officialHolidaysList: officialHolidays,
        hourlyLeaveRecords: hourlyLeaveRecords,
        hourlyLeaveTimings: hourlyLeaveTimings,
        timeFormCodeEdits: timeFormCodeEdits,
        mealAuthorizations: mealAuthorizations,
        overtimeHoursRecords: overtimeHoursRecords,
        dailyStatusOverrides: dailyStatusOverrides,
        shiftAnchorDate: anchorDate,
        threeShiftAnchorSquad: threeShiftAnchorSquad,
        twoShiftAnchorSquad: twoShiftAnchorSquad,
        dataEntryOperator: dataEntryOperator,
        overtimeSelectedIds: overtimeIds,
        overtimeByMonth: overtimeByMonth,
        lastCloudUpdate: new Date().toISOString(),
        pendingDeletionRequest: pendingDeletionRequest
    });
};

const isViewer = currentUserRole === 'viewer';

const [syncStatus, setSyncStatus] = useState({
    connected: false,
    ip: '',
    port: 8000,
    version: 0,
    lastUpdated: '',
    isSyncing: false
});
                        // ===== محرك المزامنة السحابية الحية الرسمي (Google Firebase Realtime DB) =====
const [cloudSyncStatus, setCloudSyncStatusRaw] = useState({ connected: true, syncing: false, lastSync: null, lastSaved: null, error: null });
// كل تغيير في هذه الحالة يعيد رسم الشاشة كلها (الطبقة تعيش داخل StaffSystem)، وهي تتغير مع كل
// استطلاع وكل حفظ: الحالة المطابقة لما قبلها تُعاد كما هي فلا يُعاد الرسم بلا داعٍ
const setCloudSyncStatus = (next) => setCloudSyncStatusRaw(prev => {
    const n = typeof next === 'function' ? next(prev) : next;
    const keys = new Set([...Object.keys(prev), ...Object.keys(n)]);
    for (const k of keys) {
        if ((prev[k] ?? null) !== (n[k] ?? null)) return n;
    }
    return prev;
});
// وقت آخر مزامنة بدقة الدقيقة: بالثواني كان يغيّر الحالة (فيعيد الرسم) مع كل استطلاع
const syncClockLabel = () => new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
// آخر lastCloudUpdate رآه هذا الجهاز من الخادم — يُقارَن قبل كل حفظ لمنع محو عمل زميل
// الختمان يُقارَنان بالتطابق لا بـ«أكبر من»: كل ختم يكتبه الجهاز الحافظ من ساعته هو، فجهاز ساعته
// متقدمة دقائق كان يرى ختم زميل حفظ بعده «أقدم» من ختمه: لا يطبّق حفظه، ويمرّ من الحارس، فيكتب فوقه
// (هكذا زال إذن الخروج المبكر الذي أشّره أسامة على النظام السحابي، 2026-11-30)
const knownServerUpdateRef = React.useRef(null);
const lastCloudTimeRef = React.useRef(null);
const isInitialCloudLoadCompleteRef = React.useRef(false);
// آخر حزمة خادم بُنيت عليها حالة الشاشة: أساس الدمج الثلاثي (ما غيّره هذا الجهاز = الشاشة مقابل هذه)
const stateBaseRef = React.useRef(null);
// آخر حزمة نعرف أنها على الخادم (قد تكون حزمة دمجها هذا الجهاز ولم تصل الشاشة بعد)
const serverBundleRef = React.useRef(null);
// أساس الدمج نسخة مستقلة عن حالة الشاشة: لو عدّل موضعٌ كائناً من الحالة في مكانه لتغيّر الأساس معه، فيُقرأ تعديل هذا
// الجهاز عند الدمج حذفاً من الزميل ويضيع بصمت (وقع في تسجيل الموقف اليومي، 2026-12-25)
const detachedCopy = (bundle) => JSON.parse(JSON.stringify(bundle));
// أختام حفظات تجاوزها حفظ هذا الجهاز: جلبٌ يحمل أحدها لقطة ما قبل حفظنا فلا يُطبَّق.
// بدل عدّاد الدفعات الذي كان يُسقط أي جلب بدأ أو انتهى أثناء دفعة، فلا يستلم المنظم
// الذي يحفظ كل بضع ثوانٍ حفظَ زميله أبداً
const supersededStampsRef = React.useRef(new Set());
// عدد الكتابات الناجحة من هذا الجهاز: جلبٌ اكتملت أثناءه كتابة قد يحمل لقطة أقدم منها بختم لم نره قط
// (حفظ زميل بين أساس الشاشة وما دمجناه)، فيُسقط؛ والدفعة التي لم تكتمل لا تُسقطه (Codex)
const writeCountRef = React.useRef(0);
const markSuperseded = (...stamps) => {
    const set = supersededStampsRef.current;
    for (const s of stamps) if (s) set.add(s);
    while (set.size > 50) set.delete(set.values().next().value);
};
// حارس عدم التداخل: فعلٌ واحد قد يغيّر حالتين فيُطلق دفعتين متزامنتين
const isPushingRef = React.useRef(false);
const pendingPushRef = React.useRef(false);
// الحزمة الصريحة (إن وُجدت) المؤجَّلة أثناء انشغال الدفع — تُستخدَم عند إعادة المحاولة
// بدل حالة عامة قد تكون التُقطت قبل أن يُطبِّق React تحديث الحالة الذي استدعى هذه الدفعة
// أصلاً، فتُفقَد البيانات المحفوظة للتو صمتاً (وليس فقط UID المستخدم — أي حفظة بحزمة
// صريحة تتزامن مع دفعة أخرى قيد التنفيذ).
const pendingBundleRef = React.useRef(null);
// يوجد تعديل محلي لم يصل السحابة بعد: يمنع الاستطلاع من تطبيق لقطة الخادم فوقه ومن إخفاء علامة الفشل
const unsavedPushRef = React.useRef(false);
// مؤقت إعادة المحاولة التلقائية بعد فشل الحفظ، وعدّاد المحاولات المتتالية
const pushRetryTimerRef = React.useRef(null);
const pushRetryAttemptRef = React.useRef(0);
// آخر نسخة من pushDataToCloud (إغلاق حديث) ليقرأها المؤقت الطويل بدل إغلاق قديم
const pushDataToCloudRef = React.useRef(null);
// الحزمة الصريحة للمحاولة الجارية، وآخر حزمة صريحة فشلت: إعادة المحاولة تبثّها هي لا حالة مُعاد بناؤها،
// فلا تُعدّ «محفوظة» خطأً إن اختلفت الحالة عنها أو طابقت بصمتها آخر ما على الخادم
const attemptBundleRef = React.useRef(null);
const lastFailedBundleRef = React.useRef(null);
// حمولة هذا الجهاز التي خرجت إلى الخادم ولم يُعرف مصيرها (حفظ جارٍ، أو انقطع قبل الرد)؛ null إن لم يُرسل شيء
const sentPayloadRef = React.useRef(null);
// تأخيرات إعادة المحاولة بالملّي ثانية؛ بعد الثالثة يبقى التأخير 60 ثانية
const PUSH_RETRY_DELAYS_MS = [10000, 30000, 60000];
const SLOW_SAVE_MS = 10000;
// سبقنا الزملاء ثلاث مرات متتالية (412): الخادم سليم ولا انقطاع، فتُعاد بعد 1–3 ثوانٍ عشوائية كي لا يلتقي جهازان ثانية.
// كان يُعامل كانقطاع فيبقى التسجيل على الجهاز حتى 60 ثانية، ويسقط إن حُدّثت الصفحة قبلها (2026-12-27)
const conflictRetryDelay = () => 1000 + Math.random() * 2000;
// أخطاء الخادم العابرة (تستحق إعادة المحاولة) مقابل الدائمة كرفض الصلاحيات
const isTransientStatus = (s) => s >= 500 || s === 408 || s === 429;
// رفض قواعد Firebase يصل بالرمز 401 كانتهاء الجلسة، وكان يظهر «رمز 401» وحده. في 2026-12-06 غاب clientBuild من
// السحابة فرُفض حفظ الجميع يوماً كاملاً ولم يعرف أحد السبب. الرفض دائم حتى يُصلح السبب، فلا إعادة تلقائية
const RULES_REJECTED_MESSAGE = 'رفضت قواعد أمان السحابة الحفظ (رمز 401)، وتعديلك محفوظ على هذا الجهاز فقط. السبب الأرجح: الرقم clientBuild غائب من system_bundle في السحابة (يُرفض عندها حفظ كل المستخدمين)، أو دور حسابك في roles صار «مستعرض». صدّر نسخة احتياطية (JSON) قبل إعادة تحميل الصفحة، وأبلغ مدير النظام.';
// رد Firebase على 401 يفرّق السببين: «Permission denied» رفض قواعد، وغيره (التوكن منتهٍ) جلسة انتهت
// ولا يُعدّ رفض قواعد إلا طلب خرج بتوكن: فشل تجديد الجلسة يمسحها فيُرسل الطلب بلا توكن، ويرد Firebase بالنص نفسه
const isRulesRejection = async (res) => {
    if (!getStoredAuth()) return false;
    try {
        const body = await res.clone().text();
        return /permission denied/i.test(body);
    } catch (e) { return false; }
};
// انقطاع أقصر من كاشف الانقطاع (جلبتان فاشلتان): الحفظ الذي سقط بالشبكة يُعاد عند أول جلب ناجح بدل انتظار المؤقت
// (حتى 60 ثانية)، ومرة واحدة لكل تعديل معلّق، فلا يُلغى تباعد المحاولات حين يصل الجلب ويسقط الرفع كل مرة
const netPushFailRef = React.useRef(false);
const quickRetryUsedRef = React.useRef(false);
// فشل الحفظ: يُبقي علامة «غير محفوظ»، ويعرض الخطأ، ويجدول إعادة المحاولة إن طُلب
const failPush = (error, { retry = false, connected = false, network = false, conflict = false } = {}) => {
    unsavedPushRef.current = true;
    netPushFailRef.current = network;
    lastFailedBundleRef.current = attemptBundleRef.current;
    setCloudSyncStatus(prev => ({ ...prev, connected, syncing: false, error }));
    if (pushRetryTimerRef.current) {
        clearTimeout(pushRetryTimerRef.current);
        pushRetryTimerRef.current = null;
    }
    if (retry) {
        const delay = conflict ? conflictRetryDelay() : PUSH_RETRY_DELAYS_MS[Math.min(pushRetryAttemptRef.current, PUSH_RETRY_DELAYS_MS.length - 1)];
        if (!conflict) pushRetryAttemptRef.current += 1;
        pushRetryTimerRef.current = setTimeout(() => {
            pushRetryTimerRef.current = null;
            // ختم جديد للمحاولة: الختم القديم في الحزمة الصريحة يُسقَط ليُعاد توليده
            const failed = lastFailedBundleRef.current;
            pushDataToCloudRef.current && pushDataToCloudRef.current(failed ? { ...failed, lastCloudUpdate: undefined } : null, { auto: true });
        }, delay);
    }
};
// نجح الحفظ (أو لا شيء يُحفظ): تُمسح العلامة والعدّاد والمؤقت
const markPushSaved = () => {
    // غادر الصفحة ثم عاد إليها كما هي (زر الرجوع) فحُفظ التعديل: نسخته المحمولة لا تُطبَّق لاحقاً فوق ما بعدها
    if (stashedHereRef.current) {
        try { sessionStorage.removeItem(stashedHereRef.current); } catch (e) { /* لا شيء */ }
        stashedHereRef.current = null;
    }
    unsavedPushRef.current = false;
    sentPayloadRef.current = null;
    netPushFailRef.current = false;
    quickRetryUsedRef.current = false;
    lastFailedBundleRef.current = null;
    pushRetryAttemptRef.current = 0;
    if (pushRetryTimerRef.current) {
        clearTimeout(pushRetryTimerRef.current);
        pushRetryTimerRef.current = null;
    }
};
// ===== تعديل لم يُحفظ يُحمل عبر تحديث الصفحة =====
// بعد كل نشر ترفض الصفحة المفتوحة الحفظ حتى تُحدَّث، وكان آخر تعديل يسقط مع التحديث فيُعاد إدخاله (بلاغ 2026-12-27).
// يُحفظ التعديل وأساسه في ذاكرة التبويب وحدها (sessionStorage: تبقى مع التحديث وتزول بإغلاق التبويب)، ويُدمج مع
// حزمة السحابة بعد دخول صاحبه نفسه، بمسار الدمج نفسه الذي يجمع تعديلات زميلين
// مفتاح لكل حساب: حسابان على تبويب واحد لا يمحو أحدهما تعديل الآخر
const CARRY_PREFIX = 'hrUnsavedCarry:';
const CARRY_MAX_AGE_MS = 12 * 60 * 60 * 1000;
// مفتاح ما حملته هذه الصفحة نفسها، ليُحذف إن حُفظ التعديل منها بعدُ
const stashedHereRef = React.useRef(null);
// يرجع true إن صار التعديل محفوظاً في ذاكرة التبويب، أو لم يكن هناك ما يُحمل
const stashUnsaved = () => {
    if (!unsavedPushRef.current && !isPushingRef.current) return true;
    const session = getStoredAuth();
    if (!session || !stateBaseRef.current || !buildCloudBundleRef.current) return false;
    try {
        const key = CARRY_PREFIX + session.uid;
        sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), sent: sentPayloadRef.current, base: stateBaseRef.current, local: buildCloudBundleRef.current() }));
        stashedHereRef.current = key;
        return true;
    } catch (e) { return false; }
};
const restoreCarriedRef = React.useRef(null);
React.useLayoutEffect(() => {
    restoreCarriedRef.current = () => {
        if (!stateBaseRef.current || unsavedPushRef.current || isPushingRef.current) return;
        const session = getStoredAuth();
        if (!session || !currentUserRole || currentUserRole === 'viewer') return;
        // تعديل الداخل الآن وحده: تعديل غيره على التبويب نفسه يبقى بمفتاحه لصاحبه ولا يُحفظ باسم سواه
        const key = CARRY_PREFIX + session.uid;
        let carried = null;
        try {
            const raw = sessionStorage.getItem(key);
            if (!raw) return;
            sessionStorage.removeItem(key);
            carried = JSON.parse(raw);
        } catch (e) { return; }
        if (!carried || !carried.base || !carried.local || Date.now() - carried.at > CARRY_MAX_AGE_MS) return;
        const server = serverBundleRef.current;
        // تعارض القيمة الواحدة: تعديل لم يُرسل قط يفوز كما في كل دمج؛ وما أُرسل ولم يُعرف مصيره يفوز عليه الخادم، لأن
        // اختلاف القيمة هناك يعني أن زميلاً غيّرها بعده. فيُدمج المرسَل أولاً، ثم ما عُدّل بعد إرساله (Codex 2026-12-27)
        const merged = carried.sent
            ? mergeBundles(carried.sent, carried.local, mergeBundles(carried.base, server, carried.sent))
            : mergeBundles(carried.base, carried.local, server);
        // وصل السحابة قبل التحديث (كان الحفظ جارياً): لا شيء يُعاد
        if (cloudPayloadSignature(merged) === cloudPayloadSignature(server)) return;
        // بلا ختم: يبقى أساس الدمج وآخر ما نعرفه حزمة الخادم، فيُحفظ هذا تعديلاً عليها
        delete merged.lastCloudUpdate;
        applyDataBundleToState(withEmptiedRecords({ ...merged, clientBuild: __BUILD_ID__ }));
        pushDataToCloud(merged, { auto: true });
    };
});
// تحذير المتصفح قبل إغلاق الصفحة أو إعادة تحميلها وفيها تعديل لم يُحفظ في السحابة، أو حفظ لم يكتمل
React.useEffect(() => {
    const onBeforeUnload = (e) => {
        if (unsavedPushRef.current || isPushingRef.current) {
            e.preventDefault();
            e.returnValue = '';
        }
    };
    const onPageHide = () => { stashUnsaved(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    return () => {
        window.removeEventListener('beforeunload', onBeforeUnload);
        window.removeEventListener('pagehide', onPageHide);
    };
}, []);
// ===== اكتشاف نسخة أحدث منشورة =====
// build.json يُنشر بجانب الصفحة برقم بناء أكبر عند كل نشر؛ إن زاد على رقم هذه الصفحة فهي قديمة
// (قد تكون مخزّنة في عامل الخدمة) ولا يجوز لها أن تحفظ فوق السحابة. أي فشل في الفحص يُتجاهل بصمت.
const [updateAvailable, setUpdateAvailable] = React.useState(false);
const updateAvailableRef = React.useRef(false);
React.useEffect(() => {
    if (window.location.protocol === 'file:') return;
    let stopped = false;
    const check = async () => {
        if (stopped || updateAvailableRef.current) return;
        try {
            const res = await fetch('./build.json?t=' + Date.now(), { cache: 'no-store' });
            if (!res.ok) return;
            const json = await res.json();
            if (typeof json.build === 'number' && json.build > __BUILD_ID__) {
                updateAvailableRef.current = true;
                setUpdateAvailable(true);
            }
        } catch (e) { /* شبكة أو ملف غير موجود أو JSON تالف: يُتجاهل */ }
    };
    // فور الفتح لا بعد مهلة: صفحة قديمة فُتحت من المخزَّن قد تحفظ في ثوانيها الأولى
    const firstTimer = setTimeout(check, 0);
    const interval = setInterval(check, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
        stopped = true;
        clearTimeout(firstTimer);
        clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisible);
    };
}, []);
// ===== انقطاع الإنترنت (طلب أسامة 2026-12-09) =====
// موظفون ينقطع عنهم الإنترنت ويواصلون العمل بلا علم: المؤشر كان يبقى أخضر «متصل» لأن فشل الاستطلاع الدوري
// يُعدّ اتصالاً، وشارة الفشل لا تظهر إلا بعد محاولة حفظ وصغيرة في الترويسة. الآن: حدث المتصفح offline يكشفه فوراً،
// وفشل جلب السحابة مرتين متتاليتين (نحو 10 ثوانٍ) يكشفه حين يكذب navigator.onLine (واي فاي بلا إنترنت).
// حدّ معروف: اتصال معلّق لا يرفض ولا ينجح لا يُكشف حتى ينتهي طلبه.
const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
const [justReconnected, setJustReconnected] = useState(false);
const isOfflineRef = React.useRef(isOffline);
const netFailRef = React.useRef(0);
const reconnectTimerRef = React.useRef(null);
const markNetworkDown = (immediate) => {
    netFailRef.current += 1;
    if (!immediate && netFailRef.current < 2) return;
    if (isOfflineRef.current) return;
    isOfflineRef.current = true;
    setIsOffline(true);
    setJustReconnected(false);
};
const markNetworkUp = () => {
    netFailRef.current = 0;
    if (isOfflineRef.current) {
        isOfflineRef.current = false;
        setIsOffline(false);
        setJustReconnected(true);
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => setJustReconnected(false), 10000);
    } else if (netPushFailRef.current && !quickRetryUsedRef.current && pushRetryTimerRef.current) {
        quickRetryUsedRef.current = true;
    } else {
        return;
    }
    // الحفظ المعلّق لا ينتظر مؤقت إعادة المحاولة (حتى 60 ثانية): يُعاد الآن بالحزمة التي فشلت نفسها
    // دفعة جارية الآن أحدث من الحزمة الفاشلة: لو أُعيدت الفاشلة لانتظرت بعدها ثم كتبت لقطتها الأقدم فوقها (Kimi 2026-12-25)
    if (unsavedPushRef.current && !isPushingRef.current && pushDataToCloudRef.current) {
        if (pushRetryTimerRef.current) {
            clearTimeout(pushRetryTimerRef.current);
            pushRetryTimerRef.current = null;
        }
        const failed = lastFailedBundleRef.current;
        pushDataToCloudRef.current(failed ? { ...failed, lastCloudUpdate: undefined } : null, { auto: true });
    }
};
React.useEffect(() => {
    const onOffline = () => markNetworkDown(true);
    // رجوع الواجهة للشبكة لا يعني وصول الإنترنت: يُجلب من السحابة فإن نجح الجلب أُعلن الاتصال
    const onOnline = () => { fetchCloudData(); };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('online', onOnline);
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
}, []);
// زر «تحديث الآن»: لا يُعلَق بتحذير المتصفح؛ التعديل غير المحفوظ يُحمل عبر التحديث، ويسأل صراحةً إن تعذّر حمله
const reloadForUpdate = () => {
    if (!stashUnsaved() && !window.confirm('آخر تعديل لديك لم يُحفظ في السحابة وسيضيع عند التحديث. هل تريد التحديث الآن؟')) {
        return;
    }
    unsavedPushRef.current = false;
    isPushingRef.current = false;
    window.location.reload();
};
// بصمة آخر حمولة نعلم أنها على الخادم — تمنع إعادة بثّ ما استقبلناه للتو
const lastSyncedSignatureRef = React.useRef(null);
const CLOUD_SIGNATURE_KEYS = ['staffData', 'systemUsersList', 'officialHolidaysList', 'hourlyLeaveRecords', 'hourlyLeaveTimings', 'timeFormCodeEdits', 'mealAuthorizations', 'overtimeHoursRecords', 'dailyStatusOverrides', 'shiftAnchorDate', 'threeShiftAnchorSquad', 'twoShiftAnchorSquad', 'overtimeSelectedIds', 'overtimeByMonth', 'pendingDeletionRequest'];
const cloudPayloadSignature = (obj) => {
    try {
        return JSON.stringify(CLOUD_SIGNATURE_KEYS.map(k => (obj && obj[k] !== undefined) ? obj[k] : null));
    } catch (e) { return null; }
};

// حارس عدم تداخل جلبات السحابة: الاستطلاع الدوري (كل 5 ثوانٍ) وجلبات تصحيحية فورية
// (بعد الدخول، أو بعد تعارض حفظ) قد تتقاطع زمنياً على اتصال بطيء — جلبتان متزامنتان
// تتنافسان على applyDataBundleToState بلا ترتيب مضمون فتُطبَّق الأحدث ثم الأقدم فوقها
const isFetchingCloudRef = React.useRef(false);
// جلب البيانات السحابية الحية فورياً وتحديث كافة الأجهزة
const fetchCloudData = async () => {
    if (window.location.protocol === 'file:' || !FIREBASE_DB_URL) {
        setCloudSyncStatus({ connected: false, syncing: false, lastSync: 'أوفلاين محلي مستقل' });
        isInitialCloudLoadCompleteRef.current = true;
        return;
    }
    if (isFetchingCloudRef.current) return;
    isFetchingCloudRef.current = true;
    const writesAtStart = writeCountRef.current;
    try {
        // موثَّق عمداً: بيانات الملاك (أسماء وهواتف وعناوين) لم تعد مقروءة للعموم،
        // فقراءتها تحتاج توكن حساب له دور مسند — لذا cloudFetch لا fetch عارياً
        const read = (url) => cloudFetch(url + '?t=' + Date.now(), {
            method: 'GET',
            headers: { 'Cache-Control': 'no-cache' }
        });
        let res;
        // الختم وحده أولاً (سطر)، والحزمة كاملة حين يحمل ختماً جديداً سيُطبَّق. كانت كل صفحة مفتوحة تنزّل الملاك كاملاً
        // كل 5 ثوانٍ ولو لم يتغير شيء، فتجاوزت القاعدة حد التنزيل الشهري وهددت Firebase بتعطيلها (2026-12-27)
        let light = null;
        try {
            if (lastCloudTimeRef.current) {
                res = await read(FIREBASE_STAMP_URL);
                const stamp = res.ok ? await res.json() : null;
                const willApply = stamp !== lastCloudTimeRef.current && !isPushingRef.current && writeCountRef.current === writesAtStart
                    && !unsavedPushRef.current && !supersededStampsRef.current.has(stamp);
                if (stamp && !willApply) light = { lastCloudUpdate: stamp };
            }
            if (!light && (!res || res.ok)) res = await read(FIREBASE_DB_URL);
        } catch (netErr) {
            // الطلب نفسه لم يصل الخادم (لا رد من أي نوع): انقطاع، لا خطأ في المعالجة
            markNetworkDown(false);
            throw netErr;
        }
        // أي رد من الخادم (حتى الرفض) يعني أن الإنترنت واصل
        // (بوابة الرمز المغلقة ترجع ردّاً مصطنعاً بلا شبكة: لا يُحسب اتصالاً)
        if (pinGateOpenRef.current) markNetworkUp();
        if (res.ok) {
            const cloudData = light || await res.json();
            if (cloudData && typeof cloudData === 'object') {
                // لقطة الخادم الأحدث حُجبت لأن عندنا تعديلاً محلياً لم يُحفظ
                let heldBack = false;
                if (cloudData.lastCloudUpdate) {
                    const cloudTime = new Date(cloudData.lastCloudUpdate).getTime();
                    // ختم غير صالح (تلف بيانات، أو حقل بصيغة غير متوقعة) يُنتج NaN —
                    // وNaN لا يقارَن أكبر من شيء أبداً، فبلا هذا الفحص يُخزَّن ختماً
                    // فاسداً يُجمِّد المزامنة نهائياً (كل مقارنة لاحقة تفشل بصمت، ملاحظة Codex)
                    if (Number.isFinite(cloudTime) && cloudData.lastCloudUpdate !== lastCloudTimeRef.current) {
                        // الختم يتقدّم فقط حين تُطبَّق اللقطة فعلاً بنجاح — لا مجرد رؤيتها
                        // ولا قبل التأكد من نجاح التطبيق. كان يتقدّم دائماً هنا حتى لو
                        // جاءت staffData فارغة أو غائبة (قراءة عابرة وقت كتابة جهاز آخر
                        // لحزمته الكاملة، أو عطل شبكة جزئي)، فيَظن الجهاز أنه استوعب
                        // أحدث نسخة بينما حالته المحلية (staff، systemUsers،
                        // dailyStatusOverrides...) بقيت كما هي — ثم يُبثّ هذا القِدَم
                        // لاحقاً عند أي حفظ تالٍ من هذا الجهاز فيمحو بصمت ما لا يملكه
                        // محلياً (هكذا اختفى حسابا مستخدمين فعلياً — ليس حذفاً متعمَّداً
                        // بل لقطة قديمة أُعيد بثّها). الآن: لا يتقدّم الختم إلا بعد
                        // applyDataBundleToState فعلاً بلا استثناء، فتُعاد المحاولة
                        // تلقائياً في الاستطلاع التالي (كل 5 ثوانٍ) حتى تصل لقطة سليمة
                        // حفظ هذا الجهاز جارٍ: ما وصل الآن قد يكون حزمته هو (يسبق ردُّ الخادم ختمَه المحلي)،
                        // وتطبيقه يعيد كتابة كل الحالة فوق ما على الشاشة. وختمٌ تجاوزه حفظ هذا الجهاز
                        // (supersededStampsRef) هو لقطة ما قبل حفظنا: لا يُطبَّق، وإلا رجعت الشاشة إلى ما قبله.
                        // أما جلبٌ تقاطع مع دفعة وحمل ختماً جديداً فيُطبَّق: هو حفظ زميل
                        if (isPushingRef.current || writeCountRef.current !== writesAtStart || supersededStampsRef.current.has(cloudData.lastCloudUpdate)) {
                            // لا شيء يُطبَّق الآن
                        } else if (unsavedPushRef.current) {
                            // عندنا تعديل محلي لم يصل السحابة: تطبيق اللقطة الآن يمحوه صمتاً.
                            // لا نطبّقها ولا نقدّم lastCloudTimeRef، ويُنبَّه المستخدم أدناه
                            heldBack = true;
                        } else if (cloudData.staffData && Array.isArray(cloudData.staffData) && cloudData.staffData.length > 0) {
                            try {
                                applyDataBundleToState(withEmptiedRecords(cloudData));
                                lastCloudTimeRef.current = cloudData.lastCloudUpdate;
                            } catch (applyErr) {
                                console.warn('applyDataBundleToState failed — watermark not advanced, will retry next poll:', applyErr);
                            }
                        }
                    }
                }
                if (unsavedPushRef.current) {
                    // تعديل غير محفوظ: لا نمسح علامة الفشل القائمة (ونضع تنبيه التعارض إن حُجبت لقطة)
                    setCloudSyncStatus(prev => ({ ...prev, syncing: false, error: heldBack ? (pushRetryTimerRef.current && stateBaseRef.current)
                        // الإعادة مجدولة، وفيها يُدمج التعديلان: لا يُطلب من المستخدم شيء
                        ? 'تعديلك محفوظ على هذا الجهاز ولم يصل السحابة بعد. حفظ زميل تعديلات أيضاً، وسيُدمج تعديلك معها ويُعاد الحفظ تلقائياً.'
                        : 'حفظ مستخدم آخر تعديلات بينما تعديلاتك على هذا الجهاز لم تُحفظ بعد. صدّر نسخة احتياطية (JSON) قبل إعادة تحميل الصفحة، فإعادة التحميل تُسقط ما لم يُحفظ.' : prev.error }));
                } else {
                    // ...prev يُبقي lastSaved: الجلب الناجح ليس حفظاً، ووقت آخر حفظ يبقى ظاهراً في الشريط
                    setCloudSyncStatus(prev => ({ ...prev, connected: true, syncing: false, lastSync: syncClockLabel(), error: null }));
                    if (restoreCarriedRef.current) restoreCarriedRef.current();
                }
            }
        } else {
            setCloudSyncStatus(prev => ({ ...prev, connected: true, syncing: false }));
        }
    } catch (err) {
        setCloudSyncStatus(prev => ({ ...prev, connected: true, syncing: false }));
    } finally {
        isInitialCloudLoadCompleteRef.current = true;
        isFetchingCloudRef.current = false;
    }
};

// حزمة المزامنة مبنيّة بدالة لا مقروءة داخل pushDataToCloud مباشرة: الدفع يُستدعى في
// نفس معالِج الحدث بعد setStaff، وإغلاق ذلك العرض يحمل الحالة «قبل» التعديل — فكانت
// الحمولة الضمنية تحمل الملاك القديم وتُعيده إلى السحابة، فيظهر التعديل على الشاشة ثم
// يعود الموقف القديم عند أول مزامنة تالية. كل موضع يعدّل الملاك يمرّر الجديد صراحةً.
const buildCloudBundle = (overrides = {}) => ({
    staffData: staff,
    systemUsersList: systemUsers,
    officialHolidaysList: officialHolidays,
    hourlyLeaveRecords: hourlyLeaveRecords,
    hourlyLeaveTimings: hourlyLeaveTimings,
    timeFormCodeEdits: timeFormCodeEdits,
    mealAuthorizations: mealAuthorizations,
    overtimeHoursRecords: overtimeHoursRecords,
    dailyStatusOverrides: dailyStatusOverrides,
    shiftAnchorDate: anchorDate,
    threeShiftAnchorSquad: threeShiftAnchorSquad,
    twoShiftAnchorSquad: twoShiftAnchorSquad,
    dataEntryOperator: dataEntryOperator,
    overtimeSelectedIds: overtimeIds,
    overtimeByMonth: overtimeByMonth,
    pendingDeletionRequest: pendingDeletionRequest,
    ...overrides
});
// إغلاق آخر عرض «مُثبَّت»: الدفعة المؤجَّلة (أثناء انشغال دفعة أخرى) تُنفَّذ بعد أن
// يطبّق React التحديث، فتُبنى حمولتها من حالة ما بعده لا من إغلاق الدفعة التي أجّلتها.
// التحديث بعد التثبيت لا أثناء الرسم: الرسم قد يُلغى فلا تُبثّ حالة لم تُثبَّت أصلاً.
// وبـuseLayoutEffect لا useEffect: الحفظ التلقائي في StaffSystem (مؤثّر [staff]) مُصرَّح قبل
// استدعاء هذه الطبقة فيعمل قبل مؤثّراتها العادية — كان يجد المرجع على إغلاق العرض السابق فيبني
// الملاك «قبل» التعديل، فتطابق بصمته آخر ما على الخادم ويُلغى الرفع صامتاً. هكذا لم يصل حذف
// الموظف إلى السحابة قط وعاد عند الفتح التالي. مؤثّرات التخطيط تسبق كل المؤثّرات العادية.
const buildCloudBundleRef = React.useRef(null);
React.useLayoutEffect(() => { buildCloudBundleRef.current = buildCloudBundle; });
// أحدث كشوف الإضافي لكل شهر: الحفظ PUT يستبدل الحزمة كلها، فحزمة جزئية لا تحمل المفتاح كانت ستمحوه من الخادم
const overtimeByMonthRef = React.useRef(overtimeByMonth);
React.useLayoutEffect(() => { overtimeByMonthRef.current = overtimeByMonth; });

// بث التعديلات مباشرة إلى السحابة الحية لتنعكس لدى الجميع في نفس اللحظة
const pushDataToCloud = async (bundle = null, opts = {}) => {
    // 1. حظر تام وقاطع لأي مزامنة سحابية إذا كان الملف يعمل كـ أوفلاين محلي (file://) أو تم إلغاء رابط السحابة
    if (window.location.protocol === 'file:' || !FIREBASE_DB_URL) {
        return;
    }
    // المستعرض والزائر لا يكتبان شيئاً: الحارس هنا يمنع دورة رفض/خروج لا معنى لها
    if (!currentUserRole || currentUserRole === 'viewer') {
        return;
    }
    // الصفحة قديمة (نُشرت نسخة أحدث): لا تُحفظ فوق السحابة. الشريط العلوي يكفي، فلا alert في كل دفعة
    if (updateAvailableRef.current) {
        failPush('يتوفر تحديث للنظام وهذه الصفحة قديمة فلا تحفظ في السحابة. تعديلك باقٍ على هذه الصفحة: اضغط «تحديث الآن» أسفل الشاشة وادخل بحسابك، فيُحفظ تلقائياً. لا تغلق الصفحة قبل ذلك.', { retry: false, connected: true });
        return;
    }
    // 2. منع رفع الكاش المحلي القديم إلى السحابة قبل إتمام الجلب الأولي للبيانات السحابية
    if (!isInitialCloudLoadCompleteRef.current && !bundle) {
        return;
    }
    // 3. حارس عدم التداخل: دفعتان متزامنتان تُكدّسان نافذتي تحذير وتُطفئان مؤشر المزامنة قبل الأوان.
    // الحزمة الصريحة (إن وُجدت) تُحفَظ لإعادة المحاولة بها بعينها — لا بحالة عامة قد تكون
    // أقدم من التعديل الذي استدعى هذه الدفعة أصلاً.
    if (isPushingRef.current) {
        pendingPushRef.current = true;
        // آخر نداء هو الأحدث نيّةً: دفعة ضمنية تالية تمسح حزمةً صريحة مؤجَّلة قبلها
        // (وإلا أُعيد بثّ لقطتها الأقدم فوق تعديل أحدث منها)، وتُعاد البناء من حالة
        // ما بعد التثبيت عند التنفيذ
        pendingBundleRef.current = bundle;
        return;
    }
    // دفعة جديدة تحلّ محل أي إعادة محاولة مجدولة
    if (pushRetryTimerRef.current) {
        clearTimeout(pushRetryTimerRef.current);
        pushRetryTimerRef.current = null;
    }
    isPushingRef.current = true;
    // حفظ لم يكتمل خلال 10 ثوانٍ: يظهر ذلك في الشارة بدل «متصل»، كي لا تُغلق الصفحة قبله
    const slowTimer = setTimeout(() => setCloudSyncStatus(prev => ({ ...prev, slowSave: true })), SLOW_SAVE_MS);
    // الختم الذي بُنيت عليه هذه الحزمة يُلتقط الآن لا بعد قراءة ختم الخادم: جلبٌ يُطبَّق في أثناء
    // الحفظ لا يجعل حزمة بُنيت قبله تبدو مبنية على أحدث ما على الخادم
    const knownAtStart = knownServerUpdateRef.current;
    attemptBundleRef.current = bundle;
    // بصمة ما كتبته هذه الدفعة على الخادم؛ null ما لم تنجح
    let writtenSignature = null;
    try {
        let nowIso = (bundle && bundle.lastCloudUpdate) ? bundle.lastCloudUpdate : new Date().toISOString();
        // الختم لا يتكرر: دفعتان من فعل واحد قد تأخذان جزء الألف نفسه، فتُعدّ الثانية «ختماً تجاوزناه» ولا يُطبَّق
        // جلبها، فيبقى تعديل الزميل المدموج غائباً عن الشاشة؛ ولا يرى الزملاء أن الحزمة تغيّرت
        while (nowIso === knownAtStart || supersededStampsRef.current.has(nowIso)) nowIso = new Date(new Date(nowIso).getTime() + 1).toISOString();
        // let لا const: حين يسبقنا زميل تُستبدل الحمولة بنسخة مدموجة فيها تعديله وتعديلنا معاً
        let dataPayload = { ...(bundle || (buildCloudBundleRef.current || buildCloudBundle)()), lastCloudUpdate: nowIso };
        if (dataPayload.overtimeByMonth === undefined) dataPayload.overtimeByMonth = overtimeByMonthRef.current;
        // writeClaim لم تعد أساس الحماية (الكتابة نفسها مشروطة أدناه)، وتبقى في الحزمة لأن صفحة مفتوحة بإصدار
        // أقدم تطالب بها قبل حفظها: تغيّرها مع كل حفظ يُسقط مطالبة تلك الصفحة إن تزامنت معنا
        dataPayload.writeClaim = nowIso;
        // رقم بناء هذه الصفحة: قاعدة Firebase على system_bundle ترفض حزمة بلا رقم أو برقم أقدم من حدّ
        // تضعه، فلا تستطيع صفحة قديمة مخزّنة في متصفح زميل أن تكتب فوق السحابة (حادثة 2026-11-30).
        // ليس من مفاتيح البصمة (CLOUD_SIGNATURE_KEYS)، فاختلافه بين الأجهزة لا يسبب إعادة حفظ
        dataPayload.clientBuild = __BUILD_ID__;

        // لا نُعيد بثّ ما استقبلناه للتو من جهاز آخر: لو كانت الحمولة مطابقة تماماً
        // لآخر ما نعلم أنه على الخادم فليس فيها ما يُحفظ، وبثّها يُنتج قيد تدقيق ولقطة
        // أرشيفية لكل جهاز متصل عن كل حفظة واحدة.
        let payloadSignature = cloudPayloadSignature(dataPayload);
        if (!bundle && payloadSignature !== null && payloadSignature === lastSyncedSignatureRef.current) {
            // لا شيء غير محفوظ: الحمولة مطابقة لما على الخادم
            markPushSaved();
            setCloudSyncStatus(prev => ({ ...prev, syncing: false }));
            return;
        }

        // حمولة هذا الجهاز قبل أي دمج: تبقى الأصل في كل إعادة دمج (الدمج يُعاد من الخادم الأحدث لا فوق دمج سابق)
        const localPayload = dataPayload;
        // الختم الذي يجب أن يبقى على الخادم حتى لحظة الكتابة، وهل دُمجت حمولتنا مع حفظ زميل
        let basisStamp = knownAtStart;
        let wasMerged = false;
        // فشل التعارض حيث لا أساس للدمج (لا حزمة خادم بُنيت عليها الشاشة): السلوك القديم، لا نكتب فوق عمل زميل
        const failConflict = () => {
            failPush('حفظ مستخدم آخر تعديلات بعد آخر تحديث لديك، وتعديلاتك على هذا الجهاز لم تُحفظ. صدّر نسخة احتياطية (JSON) من «النسخ الاحتياطي» قبل إعادة تحميل الصفحة، فإعادة التحميل تُسقط ما لم يُحفظ.', { retry: false, connected: true });
            if (!opts.auto) {
                alert('⚠️ حفظ مستخدم آخر تعديلات بعد آخر تحديث وصل إلى جهازك.\n\nلو حفظت الآن ستمحو عمله.\n\nصدّر نسخة احتياطية (JSON) أولاً من «النسخ الاحتياطي»، ثم أعد تحميل الصفحة (Ctrl+F5) وأعد إدخال تعديلك.');
            }
        };
        // ضمّ حمولتنا إلى حزمة خادم معيّنة: ما غيّره الطرفان معاً يُدمج، وتعارض القيمة الواحدة يفوز فيه جهازنا
        const mergeInto = (serverData, basis) => {
            const merged = mergeBundles(stateBaseRef.current, localPayload, serverData);
            // clientBuild بعد الدمج: الدمج قد يحمل رقم بناء صفحة الزميل من حزمة الخادم
            dataPayload = { ...merged, lastCloudUpdate: nowIso, writeClaim: nowIso, clientBuild: __BUILD_ID__ };
            payloadSignature = cloudPayloadSignature(dataPayload);
            basisStamp = basis;
            wasMerged = true;
        };
        // قراءة حزمة الخادم كاملةً مع إيتاغها. الإيتاغ بصمة الحزمة كلها: الكتابة أدناه مشروطة به، فلا يقبلها
        // الخادم إلا إن بقيت الحزمة كما قرأناها. تعذّر القراءة يوقف الحفظ (يرجع null بعد تسجيل الفشل)
        const readServerBundle = async () => {
            const fullRes = await cloudFetch(FIREBASE_DB_URL + '?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache', 'X-Firebase-ETag': 'true' } });
            if (!fullRes.ok) {
                const willRetry = isTransientStatus(fullRes.status);
                failPush(`تعذّر التحقق من حالة السحابة قبل الحفظ (رمز ${fullRes.status}). ` + (willRetry ? 'تعديلك محفوظ على هذا الجهاز وسيُعاد الحفظ تلقائياً.' : 'تعديلك محفوظ على هذا الجهاز فقط.'), { retry: willRetry });
                return null;
            }
            return { data: await fullRes.json(), etag: fullRes.headers.get('ETag') };
        };

        // قراءة، فدمج إن سبقنا زميل، فكتابة شرطية (if-match) على الحزمة كلها؛ والرد 412 يعني أن زميلاً كتب بين
        // قراءتنا وكتابتنا، فتُعاد الدورة من حزمته. كانت المطالبة على عقدة writeClaim وحدها ثم كتابة بلا شرط، فيمرّ
        // جهازان من الفحص معاً: الرفع الكبير البطيء يصل بعد حفظ زميل اكتمل في أثنائه فيمحوه، والاثنان يريان «حُفظ»
        // (Kimi 2026-12-25). وlastCloudUpdate لا يتغيّر إلا مع الحزمة الكاملة في كتابة واحدة، فلا يرى أحد ختماً جديداً مع بيانات قديمة
        const MAX_SAVE_ATTEMPTS = 3;
        let res = null;
        for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
            let server;
            try {
                server = await readServerBundle();
            } catch (e) {
                failPush('تعذّر الاتصال بالسحابة. تعديلك محفوظ على هذا الجهاز وسيُعاد الحفظ تلقائياً.', { retry: true, network: true });
                return;
            }
            if (!server) return;
            const serverStamp = server.data && server.data.lastCloudUpdate;
            if (serverStamp && !knownAtStart) {
                // لم تصل بيانات السحابة إلى هذا الجهاز بعد (فُتح للتو، أو تعذّر الجلب): ما على الشاشة من
                // ذاكرة المتصفح وقد يكون أقدم من عمل الزملاء، فلا يُحفظ. ولا يُعلَّم «غير محفوظ»، وإلا حُجب
                // الجلب الذي يأتي بالبيانات فبقي الجهاز عالقاً لا يجلب ولا يحفظ؛ ويُجلب الآن
                markPushSaved();
                setCloudSyncStatus(prev => ({ ...prev, syncing: false, error: 'لم يُحفظ آخر تعديل: لم تكتمل قراءة بيانات السحابة على هذا الجهاز بعد. انتظر لحظات ثم أعد التعديل.' }));
                if (!opts.auto) {
                    alert('⚠️ لم يُحفظ تعديلك: بيانات السحابة لم تصل إلى هذا الجهاز بعد.\n\nانتظر لحظات حتى تكتمل المزامنة، ثم أعد التعديل.');
                }
                fetchCloudData();
                return;
            }
            // تطابق لا «أكبر من»: أي ختم غير الذي بُنيت عليه الحزمة يعني أن زميلاً حفظ بعده.
            // بدل رفض الحفظ (كان يُضيع تعديلات المنظمين المتزامنين) يُدمج تعديلنا مع حفظه ثم يُحفظ
            if (serverStamp && serverStamp !== basisStamp) {
                if (!stateBaseRef.current) {
                    failConflict();
                    return;
                }
                // حزمة بلا ملاك لا تصلح أساساً للدمج، فيُعاد الحفظ تلقائياً
                if (!Array.isArray(server.data.staffData) || server.data.staffData.length === 0) {
                    failPush('تعذّر جلب بيانات السحابة لدمج تعديلك. تعديلك محفوظ على هذا الجهاز وسيُعاد الحفظ تلقائياً.', { retry: true });
                    return;
                }
                mergeInto(server.data, serverStamp);
            } else if (!wasMerged && stateBaseRef.current && serverBundleRef.current && stateBaseRef.current !== serverBundleRef.current) {
                // حفظ سابق من هذا الجهاز دمج تعديلات زميل ولم تصل الشاشة بعد: حمولة الشاشة خالية منها،
                // وكتابتها كما هي تمحوها؛ فتُدمج مع آخر حزمة نعرف أنها على الخادم
                if (payloadSignature !== null && payloadSignature === cloudPayloadSignature(stateBaseRef.current)) {
                    // الشاشة لم تتغيّر عمّا بُنيت عليه: لا شيء عندنا يُحفظ
                    markPushSaved();
                    setCloudSyncStatus(prev => ({ ...prev, syncing: false }));
                    return;
                }
                mergeInto(serverBundleRef.current, knownAtStart);
            }
            // تشخيص مقصور على المدير: المتصفح يرى الإيتاغ (تحقق على Firebase الحقيقي 2026-09-13)؛ إن غاب يوماً
            // كُتبت الحزمة بعد فحص الختم وحده
            if (window.__IS_ADMIN_DEV_UNLOCKED) {
                console.log(server.etag
                    ? '[حارس الحفظ] الكتابة الشرطية فعّالة — إيتاغ الحزمة: ' + server.etag
                    : '[حارس الحفظ] لا إيتاغ من الخادم — يُكتفى بفحص الختم بلا حماية ذرّية.');
            }
            // بث سريع مباشر عبر fetch بدون keepalive (لتفادي حظر المتصفح للحزم الأكبر من 64KB)
            // قبل دمجها: المدموجة تحمل تعديل زميل ليس على الشاشة، فيُقرأ غيابه عنها حذفاً
            sentPayloadRef.current = localPayload;
            res = await cloudFetch(FIREBASE_DB_URL, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...(server.etag ? { 'if-match': server.etag } : {}) },
                body: JSON.stringify(dataPayload)
            });
            // رفض صريح: لم يُكتب شيء
            if (res.status === 412 || res.status === 401) sentPayloadRef.current = null;
            if (res.status !== 412) break;
        }
        if (res.status === 412) {
            failPush('كثرة الحفظ المتزامن من أجهزة أخرى أعاقت حفظ تعديلك. تعديلك محفوظ على هذا الجهاز وسيُعاد الحفظ تلقائياً.', { retry: true, connected: true, conflict: true });
            return;
        }
        if (res.ok) {
            // الختم المحلي يتقدّم بعد نجاح الكتابة لا قبلها — وإلا ظنّ الجهاز خطأً أن
            // لديه الأحدث بينما حفظه لم يصل، فيتوقف عن سحب تحديثات الزملاء لاحقاً
            knownServerUpdateRef.current = nowIso;
            writeCountRef.current += 1;
            const written = detachedCopy(dataPayload);
            serverBundleRef.current = written;
            lastSyncedSignatureRef.current = payloadSignature;
            writtenSignature = payloadSignature;
            // الأختام التي تجاوزها هذا الحفظ: جلبٌ متأخر يحملها هو لقطة ما قبله فلا يُطبَّق
            markSuperseded(knownAtStart, basisStamp);
            if (!wasMerged) {
                // الشاشة هي هذه الحزمة نفسها
                stateBaseRef.current = written;
                lastCloudTimeRef.current = nowIso;
            }
            // وإن دُمج: لا يُقدَّم الأساس ولا ختم الاستطلاع، ليجلب الاستطلاع التالي الحزمة المدموجة
            // ويطبّقها على الشاشة (تطبيقها يضبط المرجعين) فيظهر فيها تعديل الزميل
            markPushSaved();
            // lastSaved يتغير هنا وحده (حفظ وصل السحابة من هذا الجهاز)، أما lastSync فيتغير مع الجلب أيضاً.
            // الحفظ الناجح صامت، فهذا الوقت في الشريط هو ما يطمئن المستخدم أن تعديله حُفظ (طلب أسامة 2026-11-30)
            setCloudSyncStatus(prev => ({ ...prev, connected: true, syncing: false, lastSync: syncClockLabel(), lastSaved: syncClockLabel(), error: null }));
            logAuditEvent('save_system_bundle', currentUserName);

            // 3. حفظ لقطة أرشيفية تلقائية يومية غير قابلة للإلغاء في الأرشيف السحابي (Immutable Daily
            // Snapshot) — هنا وحده، لا خارج الفرع: لقطة لحفظ لم يصل السحابة فعلاً كانت تُكتب سابقاً
            // فتحمل الأرشيف حالة وهمية وتُفسد لقطة سليمة سابقة لليوم نفسه (ملاحظة Codex)
            try {
                // تاريخ بغداد لا UTC: حفظ بين 00:00 و03:00 كان يُكتب في لقطة اليوم السابق فيمحوها (قاعدة localDateStr)
                const todayKey = localDateStr();
                const snapshotPayload = {
                    date: todayKey,
                    timestamp: nowIso,
                    savedBy: currentUserName || (currentUserRole === 'admin' ? 'مدير النظام' : 'إداري الشعبة'),
                    staffCount: (dataPayload.staffData || []).length,
                    overridesCount: Object.keys(dataPayload.dailyStatusOverrides || {}).length,
                    bundle: dataPayload
                };
                // print=silent: بلا رد. الخادم يعيد ما كُتب كاملاً، ويُحسب من حد التنزيل
                cloudFetch(`${FIREBASE_BACKUPS_URL}/${todayKey}.json?print=silent`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(snapshotPayload)
                }).catch(() => {});

                // حفظ لقطة دورية في المتصفح المحلي
                saveDailySnapshot(todayKey, snapshotPayload);
            } catch(snapErr) {}
        } else if (res.status === 401 && await isRulesRejection(res)) {
            // رفض قواعد لا انتهاء جلسة: الخروج لا يصلحه، وكان يعيد المستخدم إلى الرفض نفسه بعد كل دخول
            failPush(RULES_REJECTED_MESSAGE, { retry: false });
        } else if (res.status === 401 && getStoredAuth()) {
            // التوكن منتهٍ وتعذّر تجديده — الاستمرار يعني العمل على نسخة لا تُحفظ
            setCloudSyncStatus({ connected: false, syncing: false, lastSync: null, error: 'انتهت جلستك ولم يُحفظ آخر تعديل. يرجى تسجيل الدخول من جديد.' });
            signOutFirebase();
            setCurrentUserRole(null);
            setShowLoginModal(true);
            alert('⛔ انتهت صلاحية جلستك ولم يصل آخر حفظ إلى السحابة.\n\nسجّل الدخول من جديد ثم أعد التعديل.');
        } else {
            const willRetry = isTransientStatus(res.status);
            failPush(`لم يصل آخر حفظ إلى السحابة (رمز ${res.status}). تعديلاتك محفوظة على هذا الجهاز ` + (willRetry ? 'وسيُعاد الحفظ تلقائياً.' : 'فقط.'), { retry: willRetry });
        }
    } catch (err) {
        console.warn("Could not push to Firebase Cloud:", err);
        failPush('تعذّر الوصول إلى السحابة. تعديلاتك محفوظة على هذا الجهاز وسيُعاد الحفظ تلقائياً.', { retry: true, network: true });
    } finally {
        isPushingRef.current = false;
        clearTimeout(slowTimer);
        setCloudSyncStatus(prev => (prev && prev.slowSave ? { ...prev, slowSave: false } : prev));
        if (pendingPushRef.current) {
            pendingPushRef.current = false;
            const queuedBundle = pendingBundleRef.current;
            pendingBundleRef.current = null;
            // التعديل الواحد يطلق دفعتين (مراقب التغيير، والحزمة الصريحة من زر التسجيل): المؤجَّلة المطابقة لما
            // كُتب للتو لا تُرفع ثانية. المقارنة بما كتبته هذه الدفعة لا بـlastSyncedSignatureRef: الاستعادة من
            // الأرشيف تضبطه على اللقطة قبل رفعها، فكانت ستُسقط
            const alreadyWritten = queuedBundle && writtenSignature !== null && writtenSignature === cloudPayloadSignature({
                ...queuedBundle,
                overtimeByMonth: queuedBundle.overtimeByMonth === undefined ? overtimeByMonthRef.current : queuedBundle.overtimeByMonth
            });
            if (!alreadyWritten) setTimeout(() => pushDataToCloud(queuedBundle), 0);
        }
    }
};

// إغلاق حديث لـpushDataToCloud يقرأه مؤقت إعادة المحاولة (لا إغلاق قديم)
React.useLayoutEffect(() => { pushDataToCloudRef.current = pushDataToCloud; });

// جلب قائمة اللقطات والنسخ الاحتياطية السحابية والمحلية المتاحة (Time-Machine Snapshots Fetcher)
const fetchAvailableSnapshots = async () => {
    setIsLoadingSnapshots(true);
    setSnapshotsError(null);
    let list = [];
    try {
        if (FIREBASE_BACKUPS_URL && window.location.protocol !== 'file:') {
            // الأرشيف لم يعد مقروءاً بلا توكن: القواعد تشترط حساباً بدور admin أو manager
            const res = await cloudFetch(`${FIREBASE_BACKUPS_URL}.json?t=${Date.now()}`);
            if (res.ok) {
                const data = await res.json();
                if (data && typeof data === 'object') {
                    list = Object.keys(data).map(k => ({
                        date: k,
                        timestamp: data[k].timestamp || k,
                        savedBy: data[k].savedBy || 'إداري النظام',
                        staffCount: data[k].staffCount || (data[k].bundle && data[k].bundle.staffData ? data[k].bundle.staffData.length : 0),
                        overridesCount: data[k].overridesCount || (data[k].bundle && data[k].bundle.dailyStatusOverrides ? Object.keys(data[k].bundle.dailyStatusOverrides).length : 0),
                        bundle: data[k].bundle || data[k]
                    }));
                }
            } else {
                console.warn('Could not fetch cloud backups: HTTP ' + res.status);
                setSnapshotsError(res.status === 401 || res.status === 403
                    ? `تعذّرت قراءة الأرشيف السحابي: حسابك غير مخوّل أو انتهت جلسته (رمز ${res.status}). المعروض أدناه نسخ هذا الجهاز المحلية فقط.`
                    : `تعذّرت قراءة الأرشيف السحابي (رمز ${res.status}). المعروض أدناه نسخ هذا الجهاز المحلية فقط.`);
            }
        }
    } catch (err) {
        console.warn("Could not fetch cloud backups:", err);
        setSnapshotsError('تعذّر الوصول إلى الأرشيف السحابي. المعروض أدناه نسخ هذا الجهاز المحلية فقط.');
    }

    // دمج النسخ الاحتياطية المحلية
    try {
        const localSnapshots = JSON.parse(safeStorage.getItem('localDailySnapshots') || '{}');
        Object.keys(localSnapshots).forEach(k => {
            if (!list.some(s => s.date === k)) {
                list.push({
                    date: k,
                    timestamp: localSnapshots[k].timestamp || k,
                    savedBy: localSnapshots[k].savedBy || 'محلي',
                    staffCount: localSnapshots[k].staffCount || 0,
                    overridesCount: localSnapshots[k].overridesCount || 0,
                    bundle: localSnapshots[k].bundle || localSnapshots[k]
                });
            }
        });
    } catch(e) {}

    list.sort((a, b) => b.date.localeCompare(a.date));
    setAvailableSnapshots(list);
    setIsLoadingSnapshots(false);
};

// استعادة وتثبيت لقطة تاريخية معتمدة (Point-in-Time Restore)
const handleRestoreSnapshot = async (snapshot) => {
    if (currentUserRole !== 'admin') {
        alert('⛔ الاستعادة مخصصة حصرياً لمدير النظام 👑\n\nيمكنك استعراض اللقطات وتنزيلها كملف JSON، أما اعتماد لقطة كقاعدة حية فيبدّل بيانات الشعبة كلها ويبقى بيد المدير.');
        return;
    }
    const confirmMsg = `⚠️ تأكيد نهائي لاستعادة بيانات يوم: ${snapshot.date}\n\nسيتم تطبيق نسخة هذا اليوم (التي تحتوي على ${snapshot.staffCount} موظف و ${snapshot.overridesCount} أيام مواقف) واعتمادها كقاعدة حية.\n\nهل تريد المتابعة؟`;
    if (!confirm(confirmMsg)) return;

    setIsRestoringSnapshot(true);
    try {
        const bundle = snapshot.bundle;
        // ما نعرفه عن الخادم قبل الاستعادة: تطبيق اللقطة يجعل ختمها القديم «آخر ما نعرفه» وحزمتها أساس الدمج،
        // فكان الحارس يرى ختم الخادم مخالفاً فيدمج اللقطة مع الخادم على أساسها هي، فلا يبقى منها شيء (أو يُرفض الحفظ).
        // فتُعاد المراجع إلى حال الخادم: الدفعة تُبنى عليه، واللقطة كلها «تعديلنا» عليه، وما حفظه زميل بعدُ يُدمج معها
        const knownBefore = knownServerUpdateRef.current;
        const serverBefore = serverBundleRef.current;
        applyDataBundleToState(bundle);
        knownServerUpdateRef.current = knownBefore;
        stateBaseRef.current = serverBefore;
        serverBundleRef.current = serverBefore;
        // اللقطات القديمة (قبل إصلاح 2026-09-18) لا تحوي حسابات المستخدمين أصلاً؛
        // بثّ bundle كما هو كان يمحو حسابات النظام الحية سحابياً. الحسابات الحالية
        // تبقى كما هي دائماً هنا — الاستعادة تخص بيانات الملاك والمواقف لا الحسابات.
        await pushDataToCloud({ ...bundle, systemUsersList: systemUsers, lastCloudUpdate: new Date().toISOString() });
        alert(`✅ تم بنجاح استعادة وتثبيت نسخة يوم [${snapshot.date}] وتعميمها على السحابة!`);
        setShowRestoreCenterModal(false);
    } catch (err) {
        alert(`❌ حدث خطأ أثناء الاستعادة: ${err.message}`);
    } finally {
        setIsRestoringSnapshot(false);
    }
};

// تنزيل ملف لقطة احتياطية بصيغة JSON
const handleDownloadSnapshot = (snapshot) => {
    const jsonStr = JSON.stringify(snapshot.bundle, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `نسخة_احتياطية_ملاك_${snapshot.date}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

React.useEffect(() => {
    // السماح بأدوات المطورين F12 وفحص النظام حصرياً لمدير النظام (Admin)
    if (currentUserRole === 'admin') {
        window.__IS_ADMIN_DEV_UNLOCKED = true;
    } else {
        window.__IS_ADMIN_DEV_UNLOCKED = false;
    }
}, [currentUserRole]);

// بدء المزامنة السحابية الحية فور فتح التطبيق
React.useEffect(() => {
    fetchCloudData();
    const interval = setInterval(fetchCloudData, 5000);
    return () => clearInterval(interval);
}, []);

// المتصفحات تُبطئ مؤقتات التبويب المتوقف في الخلفية (أحياناً لدقيقة كاملة أو أكثر) —
// تبويب تُرك مفتوحاً في الخلفية طويلاً يحمل حالة محلية قديمة (قد لا تشمل مستخدماً أو
// موقفاً أُضيف من جهاز آخر أثناء غيابه)، وأول تعديل عليه فور العودة إليه يُبثّ بحزمة
// كاملة مبنية على هذه الحالة القديمة، فيمحو بصمت ما لا يملكه محلياً. استطلاع فوري عند
// عودة التبويب للظهور يُقلّص هذه الفجوة قبل أن يتاح للمستخدم فرصة التعديل
React.useEffect(() => {
    const onVisible = () => {
        if (document.visibilityState === 'visible') fetchCloudData();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
}, []);
const [showSyncModal, setShowSyncModal] = useState(false);
const serverVersionRef = React.useRef(0);
const isSyncingRef = React.useRef(false);

// بث التحديثات إلى السيرفر المحلي والسحابة الحية
const pushDataToServer = async (customBundle = null) => {
    const bundle = customBundle || {
        staffData: staff,
        systemUsersList: systemUsers,
        officialHolidaysList: officialHolidays,
        hourlyLeaveRecords: hourlyLeaveRecords,
        hourlyLeaveTimings: hourlyLeaveTimings,
        timeFormCodeEdits: timeFormCodeEdits,
        mealAuthorizations: mealAuthorizations,
        overtimeHoursRecords: overtimeHoursRecords,
        dailyStatusOverrides: dailyStatusOverrides,
        shiftAnchorDate: anchorDate,
        threeShiftAnchorSquad: threeShiftAnchorSquad,
        twoShiftAnchorSquad: twoShiftAnchorSquad,
        dataEntryOperator: dataEntryOperator,
        overtimeSelectedIds: overtimeIds,
        overtimeByMonth: overtimeByMonth,
        lastCloudUpdate: new Date().toISOString()
    };

    // بث إلى السحابة الحية دائماً فوراً وبشكل أولي (Firebase Cloud DB)
    try {
        await pushDataToCloud(bundle);
    } catch (cErr) {
        console.warn("Cloud push error:", cErr);
    }

    // بث إلى السيرفر المحلي فقط في حال التشغيل على الشبكة المحلية
    if (!window.location.hostname.includes('github.io') && window.location.protocol !== 'file:') {
        try {
            const res = await fetch('/api/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ data: bundle })
            });
            if (res.ok) {
                const resData = await res.json();
                if (resData.success) {
                    serverVersionRef.current = resData.version;
                    setSyncStatus(prev => ({
                        ...prev,
                        connected: true,
                        version: resData.version,
                        lastUpdated: resData.last_updated
                    }));
                }
            }
        } catch (err) {
            setSyncStatus(prev => ({ ...prev, connected: false }));
        }
    }
};

// Firebase لا يخزّن الفارغ: سجلٌ أُلغي آخر ما فيه يغيب من الحزمة كلها، وغيابه يعني أنه فرغ. يُطبَّق على حزمة السحابة التي
// كتبها إصدار يحمل رقم بنائه وحدها؛ والحزم الأقدم والنسخ الاحتياطية يبقى غياب الحقل فيها «غير معروف» فلا يمحو شيئاً
const withEmptiedRecords = (bundle) => (bundle && bundle.clientBuild)
    ? { dailyStatusOverrides: {}, hourlyLeaveRecords: {}, hourlyLeaveTimings: {}, overtimeHoursRecords: {}, mealAuthorizations: {}, ...bundle }
    : bundle;

// تطبيق حزمة البيانات المجلوبة من السيرفر على React State
const applyDataBundleToState = (bundle) => {
    if (!bundle || typeof bundle !== 'object') return;
    isSyncingRef.current = true;
    if (bundle.staffData && Array.isArray(bundle.staffData)) {
        setStaff(bundle.staffData);
        safeStorage.setItem('staffData', JSON.stringify(bundle.staffData));
    }
    if (bundle.systemUsersList && Array.isArray(bundle.systemUsersList) && bundle.systemUsersList.length > 0) {
        setSystemUsers(bundle.systemUsersList);
        safeStorage.setItem('systemUsersList', JSON.stringify(bundle.systemUsersList));
    }
    if (bundle.officialHolidaysList && Array.isArray(bundle.officialHolidaysList)) {
        let holidays = [...bundle.officialHolidaysList];
        if (!holidays.includes('2026-08-25')) {
            holidays.push('2026-08-25');
        }
        holidays = withFixedHolidays(holidays, localDateStr());
        setOfficialHolidays(holidays);
        safeStorage.setItem('officialHolidaysList', JSON.stringify(holidays));
    }
    if (bundle.hourlyLeaveRecords) {
        setHourlyLeaveRecords(bundle.hourlyLeaveRecords);
        safeStorage.setItem('hourlyLeaveRecords', JSON.stringify(bundle.hourlyLeaveRecords));
    }
    // التوقيتات تُطبَّق حين تصل فقط: حزمة من نسخة أقدم بلا الحقل لا تمحو توقيتات هذا الجهاز
    if (bundle.hourlyLeaveTimings && typeof bundle.hourlyLeaveTimings === 'object') {
        setHourlyLeaveTimings(bundle.hourlyLeaveTimings);
        safeStorage.setItem('hourlyLeaveTimings', JSON.stringify(bundle.hourlyLeaveTimings));
    }
    // تعديلات دليل الرموز: حزمة من نسخة أقدم بلا الحقل لا تمحو تعديلات هذا الجهاز
    if (bundle.timeFormCodeEdits && typeof bundle.timeFormCodeEdits === 'object' && !Array.isArray(bundle.timeFormCodeEdits)) {
        setTimeFormCodeEdits(bundle.timeFormCodeEdits);
        safeStorage.setItem('timeFormCodeEdits', JSON.stringify(bundle.timeFormCodeEdits));
    }
    // المخولون كذلك: حزمة من نسخة أقدم بلا الحقل لا تمحو اختيارات هذا الجهاز
    if (bundle.mealAuthorizations && typeof bundle.mealAuthorizations === 'object') {
        setMealAuthorizations(bundle.mealAuthorizations);
        safeStorage.setItem('mealAuthorizations', JSON.stringify(bundle.mealAuthorizations));
    }
    if (bundle.overtimeHoursRecords) {
        setOvertimeHoursRecords(bundle.overtimeHoursRecords);
        safeStorage.setItem('overtimeHoursRecords', JSON.stringify(bundle.overtimeHoursRecords));
    }
    if (bundle.dailyStatusOverrides && typeof bundle.dailyStatusOverrides === 'object') {
        // استبدال لا ضمّ فوق القديم: يومٌ أُلغي آخر موقف فيه يغيب من الحزمة، وكان الضمّ يبقيه على هذه الشاشة ثم يعيده إلى
        // السحابة مع أول حفظ منها (2026-12-25)
        setDailyStatusOverrides(bundle.dailyStatusOverrides);
        safeStorage.setItem('dailyStatusOverrides', JSON.stringify(bundle.dailyStatusOverrides));
    }
    if (bundle.shiftAnchorDate) {
        setAnchorDate(bundle.shiftAnchorDate);
        safeStorage.setItem('shiftAnchorDate', bundle.shiftAnchorDate);
    }
    if (bundle.threeShiftAnchorSquad) {
        setThreeShiftAnchorSquad(bundle.threeShiftAnchorSquad);
        safeStorage.setItem('threeShiftAnchorSquad', bundle.threeShiftAnchorSquad);
    }
    if (bundle.twoShiftAnchorSquad) {
        setTwoShiftAnchorSquad(bundle.twoShiftAnchorSquad);
        safeStorage.setItem('twoShiftAnchorSquad', bundle.twoShiftAnchorSquad);
    }
    // bundle.dataEntryOperator لا يُطبَّق: اسم منظم الموقف خاص بكل جهاز (يُملأ عند الدخول)
    if (bundle.lastCloudUpdate) {
        knownServerUpdateRef.current = bundle.lastCloudUpdate;
        // الشاشة صارت مبنية على هذه الحزمة: أساس الدمج، وهي آخر ما نعرفه على الخادم
        const base = detachedCopy(bundle);
        stateBaseRef.current = base;
        serverBundleRef.current = base;
    }
    // حالتنا صارت هي هذه الحزمة، فبصمتها هي آخر ما نعلم أنه على الخادم:
    // أي دفعة تالية مطابقة لها هي صدى لما استقبلناه، لا تعديلاً يستحق البثّ.
    lastSyncedSignatureRef.current = cloudPayloadSignature(bundle);
    if (bundle.pendingDeletionRequest !== undefined) {
        setPendingDeletionRequest(bundle.pendingDeletionRequest);
        if (bundle.pendingDeletionRequest) {
            safeStorage.setItem('pendingDeletionRequest', JSON.stringify(bundle.pendingDeletionRequest));
        } else {
            safeStorage.removeItem('pendingDeletionRequest');
        }
    }
    if (bundle.overtimeByMonth && typeof bundle.overtimeByMonth === 'object' && !Array.isArray(bundle.overtimeByMonth)) {
        setOvertimeByMonth(sanitizeOvertimeByMonth(bundle.overtimeByMonth));
    } else if (Array.isArray(bundle.overtimeSelectedIds)) {
        // حزمة أو نسخة احتياطية قديمة: قائمتها تصير كشف الشهر الحالي
        const legacyIds = bundle.overtimeSelectedIds;
        setOvertimeByMonth(prev => withOvertimeMonth(sanitizeOvertimeByMonth(prev), localDateStr().slice(0, 7), legacyIds));
    }
    setTimeout(() => { isSyncingRef.current = false; }, 500);
};

// المزامنة التلقائية والفحص الدوري (Polling) كل 3 ثوانٍ
React.useEffect(() => {
    let isMounted = true;
    const checkServerAndSync = async () => {
        if (window.location.hostname.includes('github.io') || window.location.protocol === 'file:') {
            return; // لا تبحث عن /api/status عندما تكون على استضافة GitHub Pages
        }
        try {
            const statusRes = await fetch('/api/status?t=' + Date.now());
            if (statusRes.ok) {
                const statusJson = await statusRes.json();
                if (!isMounted) return;
                
                setSyncStatus(prev => ({
                    ...prev,
                    connected: true,
                    ip: statusJson.ip,
                    port: statusJson.port,
                    version: statusJson.version,
                    lastUpdated: statusJson.last_updated
                }));

                if (statusJson.version > serverVersionRef.current) {
                    const syncRes = await fetch('/api/sync?t=' + Date.now());
                    if (syncRes.ok) {
                        const syncJson = await syncRes.json();
                        serverVersionRef.current = syncJson.version;
                        if (syncJson.data && Object.keys(syncJson.data).length > 0) {
                            applyDataBundleToState(syncJson.data);
                        } else {
                            pushDataToServer();
                        }
                    }
                }
            } else {
                if (isMounted) setSyncStatus(prev => ({ ...prev, connected: false }));
            }
        } catch (e) {
            if (isMounted) setSyncStatus(prev => ({ ...prev, connected: false }));
        }
    };

    checkServerAndSync();
    const interval = setInterval(checkServerAndSync, 3000);
    return () => {
        isMounted = false;
        clearInterval(interval);
    };
}, []);

// بث التغييرات عند تعديل أي بيانات في النظام
React.useEffect(() => {
    if (!isSyncingRef.current && syncStatus.connected) {
        pushDataToServer();
    }
// لا dataEntryOperator هنا: اسم منظم الموقف خاص بكل جهاز ولا يُبثّ (انظر تعيينه عند الدخول)
}, [staff, officialHolidays, hourlyLeaveRecords, hourlyLeaveTimings, timeFormCodeEdits, mealAuthorizations, overtimeHoursRecords, dailyStatusOverrides, anchorDate]);


// ===== بوابات الإجراءات الحسّاسة ===== (انظر التعليق المقابل في طبقة الأوفلاين)
const authorizeEmployeeDelete = () => {
    if (currentUserRole !== 'admin' && currentUserRole !== 'manager') {
        alert('⛔ حذف منتسب من الملاك مخصص لمدير النظام والإداري.');
        return false;
    }
    return true;
};
const authorizeDirectWipe = () => {
    if (currentUserRole !== 'admin') {
        alert('❌ الرمز السري غير صحيح! تم إلغاء العملية للحماية والأمان.');
        return false;
    }
    return true;
};
const authorizeWipeApproval = () => confirm('⚠️ هل توافق رسمياً على تنفيذ طلب الحذف ومسح كافة البيانات سحابياً؟\n\nهذا الإجراء لا يمكن التراجع عنه.');

// مفتاح جلسة المستخدم في activeSessions: معرّف الحساب الموثّق لا المعرّف المحلي usr_<وقت>.
// صف بلا uid (أُنشئ قبل ميزة الربط) يُطابَق بالجلسة التي تحمل اسمه نفسه، إن كانت واحدة
// فقط — وإلا فصاحبه الداخل فعلاً يظهر «غير متصل» ولا يعمل له «فك القفل». عرض فقط بلا
// أي كتابة: ربطٌ يُكتب في السحابة يتصادم مع الحفظ الكامل للأجهزة الأخرى (ملاحظة Codex).
const sessionKeyFor = (u) => {
    if (u.uid) return u.uid;
    const name = String(u.name || '').trim();
    if (!name) return undefined;
    // الصف الوحيد بلا uid بهذا الاسم في الجدول، والجلسة الوحيدة بالاسم والدور نفسيهما
    const sameNameRows = systemUsers.filter(o => !String(o.uid || '').trim() && String(o.name || '').trim() === name);
    if (sameNameRows.length !== 1) return undefined;
    // الحيّة فقط (نفس حدّ الـ15 ثانية في الجدول): عقد جلسات ميتة قديمة بالاسم نفسه
    // (usr_1 من زمن المعرّف المحلي) كانت تجعل التطابق مزدوجاً فيُلغى
    const keys = Object.keys(activeSessions || {}).filter(k =>
        (() => { const age = Date.now() - Number((activeSessions[k] || {}).lastSeen); return age > -60000 && age < 15000; })() &&
        String((activeSessions[k] || {}).name || '').trim() === name &&
        (activeSessions[k] || {}).role === u.role &&
        !systemUsers.some(o => String(o.uid || '').trim() === k));
    return keys.length === 1 ? keys[0] : undefined;
};
// صاحب الجلسة الحالية: صفّه يُظهر «أنت» بدل زر فك القفل.
const isSelfUser = (u) => { const key = sessionKeyFor(u); return !!key && key === currentUserIdRef.current; };

// مرجع ثابت لقسم الدورات (الخطّاف يعيد التحميل كلما تغيّر)، وcloudFetch يُقرأ من آخر رسم
const coursesAuthRef = React.useRef(null);
coursesAuthRef.current = async () => {
    // القفل المغلق يُردّ 401 محلياً في cloudFetch، وليس رفضاً من الخادم
    if (!pinGateOpenRef.current) throw new Error('pin');
    return refreshIdTokenIfNeeded();
};
const [coursesIO] = React.useState(() => createCoursesIO({
    session: () => coursesAuthRef.current(),
    storedSession: getStoredAuth,
    fetchAs: (session, url, options) => fetchWithTimeout(`${url}${url.includes('?') ? '&' : '?'}auth=${session.idToken}`, options),
}));
// المدير، ومن منحه المدير خانة «الدورات»
const canCourses = currentUserRole === 'admin' || (!!currentUserRole && currentUserPermissions?.courses === true);

  return {
    activeSessions,
    authorizeDirectWipe,
    authorizeEmployeeDelete,
    authorizeWipeApproval,
    availableSnapshots,
    buildCloudBundle,
    cancelSessionTakeover,
    canCourses,
    canEdit,
    clearDevicePinLock,
    cloudFetch,
    cloudSyncStatus,
    confirmSessionTakeover,
    coursesIO,
    currentUserIdRef,
    currentUserName,
    currentUserPermissions,
    currentUserRole,
    editingUserId,
    fb_DB_URL: FIREBASE_DB_URL,
    fetchAvailableSnapshots,
    getDevicePinLockFor,
    getDevicePinLocks,
    handleCancelUserEdit,
    handleDeleteUser,
    handleDownloadSnapshot,
    handleEditUserClick,
    handleForceEvictSession,
    handleLogin,
    handleLogout,
    handleOpenUserManagement,
    handlePinLogin,
    handleRestoreSnapshot,
    handleSaveUser,
    handleToggleUserActive,
    isCheckingLogin,
    reloadForUpdate,
    updateAvailable,
    isOffline,
    justReconnected,
    isDarkTheme,
    isInitialCloudLoadCompleteRef,
    isLoadingSnapshots,
    isSyncingRef,
    isSelfUser,
    knownServerUpdateRef,
    lockedSections,
    logAuditEvent,
    loginEmail,
    loginError,
    loginPassword,
    pendingDeletionRequest,
    pendingTakeover,
    pushDataToCloud,
    pushDataToServer,
    selectedSnapshotPreview,
    sessionKeyFor,
    setCurrentUserRole,
    setDevicePinLock,
    setIsDarkTheme,
    setLoginEmail,
    setLoginPassword,
    setPendingDeletionRequest,
    setSelectedSnapshotPreview,
    setShowLoginPassword,
    setShowRestoreCenterModal,
    setShowSyncModal,
    setShowUserManagementModal,
    setUserFormLocalPart,
    setUserFormManualUid,
    setUserFormName,
    setUserFormPassword,
    setUserFormPerms,
    setUserFormPriority,
    setUserFormRole,
    setUserFormUid,
    showLoginPassword,
    showRestoreCenterModal,
    showSyncModal,
    showUserManagementModal,
    snapshotsError,
    syncStatus,
    systemUsers,
    useAnotherAccount,
    userFormLocalPart,
    userFormManualUid,
    userFormName,
    userFormPassword,
    userFormPerms,
    userFormPriority,
    userFormRole,
    userFormUid,
  };
}
