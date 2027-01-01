// حفظ قسم الدورات في السحابة: عقدة مستقلة عن system_bundle بكتابة شرطية (if-match) ورقم مراجعة rev، ومعها دور التعديل
import { sanitizeCoursesData } from '../../domain/courses';
import { localDateStr } from '../../core/dates';
import { safeStorage } from '../../core/safeStorage';

const ROOT = 'https://hr-cooling-default-rtdb.firebaseio.com/courses_data';
const HISTORY_DAYS = 30;
const HISTORY_MARK = 'coursesHistoryDay';
const TRIM_MARK = 'coursesHistoryTrimDay';

const reasonOf = (status) => status === 401 || status === 403 ? 'denied' : status === 412 ? 'conflict' : 'network';
const failure = (reason) => ({ ok: false, reason });
// نسخة الملف (file://) لا تقرأ السحابة ولا تكتب فيها، كباقي الطبقة السحابية
const isFileCopy = () => window.location.protocol === 'file:';
const JSON_TYPE = { 'Content-Type': 'application/json' };

// session(): جلسة الحساب (ترمي إن كان قفل الرمز مغلقاً، فذاك ليس رفضاً من الخادم). storedSession(): المخزَّنة الآن.
// fetchAs(session, url, options): طلب بتوكن جلسة بعينها، فلا يخرج طلب بحساب غير الذي بدأ به
export function createCoursesIO({ session, storedSession, fetchAs }) {
    const make = (getSession) => {
        // كل عملية تلتقط جلستها مرة، وتُحوَّل الأعطال إلى reason
        const run = async (fn) => {
            if (isFileCopy()) return failure('network');
            try {
                const auth = await getSession();
                if (!auth) return failure('denied');
                return await fn((url, options) => fetchAs(auth, url, options), auth);
            } catch (e) {
                return failure('network');
            }
        };
        const read = (call, path, headers = {}) => call(`${ROOT}/${path}.json?t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache', ...headers } });

        // نسخة يومية بعد أول حفظ ناجح في اليوم. تُنشأ إن لم توجد فقط (null_etag إيتاغ العقدة الفارغة في Firebase)،
        // والرفض يعني أن غيرنا أنشأها. الزائد على 30 يحذفه المدير وحده. فشلها لا يمس الحفظ.
        const keepHistory = async (call, data, admin) => {
            const day = localDateStr();
            if (safeStorage.getItem(HISTORY_MARK) !== day) {
                const put = await call(`${ROOT}/history/${day}.json`, { method: 'PUT', headers: { ...JSON_TYPE, 'if-match': 'null_etag' }, body: JSON.stringify(data) });
                if (!put.ok && put.status !== 412 && put.status !== 401) return;
                safeStorage.setItem(HISTORY_MARK, day);
            }
            if (!admin || safeStorage.getItem(TRIM_MARK) === day) return;
            const list = await call(`${ROOT}/history.json?shallow=true`);
            if (!list.ok) return;
            const old = Object.keys((await list.json()) || {}).sort().slice(0, -HISTORY_DAYS);
            for (const key of old) await call(`${ROOT}/history/${key}.json`, { method: 'DELETE' });
            safeStorage.setItem(TRIM_MARK, day);
        };

        const readTurn = (call) => read(call, 'editor', { 'X-Firebase-ETag': 'true' });

        return {
            load: () => run(async (call) => {
                const res = await read(call, 'current');
                if (!res.ok) return failure(res.status === 401 || res.status === 403 ? 'denied' : 'network');
                return { ok: true, data: sanitizeCoursesData(await res.json()) };
            }),
            save: (data, base, owner) => run(async (call, auth) => {
                if (owner.uid && auth.uid !== owner.uid) return failure('network');
                const [got, turn] = await Promise.all([read(call, 'current', { 'X-Firebase-ETag': 'true' }), read(call, 'editor')]);
                // القاعدة تميّز الحساب لا النافذة: نافذة نُقل منها التعديل لا تحفظ
                if (!turn.ok) return failure(reasonOf(turn.status));
                const holder = await turn.json();
                if (holder && (holder.uid !== auth.uid || holder.tab !== owner.tab)) return failure('denied');
                if (!got.ok) return failure(reasonOf(got.status));
                const server = await got.json();
                // العقدة الفارغة rev فيها 0
                if ((Number(server && server.rev) || 0) !== base) return failure('conflict');
                const etag = got.headers.get('ETag');
                // لا كتابة بلا شرط، ولا بعد دخول حساب آخر على الجهاز
                const now = storedSession();
                if (!etag || (now && now.uid !== auth.uid)) return failure('network');
                const next = { ...data, rev: base + 1 };
                const res = await call(`${ROOT}/current.json`, { method: 'PUT', headers: { ...JSON_TYPE, 'if-match': etag }, body: JSON.stringify(next) });
                if (!res.ok) return failure(reasonOf(res.status));
                keepHistory(call, next, owner.admin).catch(() => {});
                return { ok: true, data: next };
            }),
            turn: {
                read: () => run(async (call) => {
                    const res = await readTurn(call);
                    if (!res.ok) return failure(reasonOf(res.status));
                    return { ok: true, holder: await res.json(), etag: res.headers.get('ETag') };
                }),
                // الوقت من الخادم: القاعدة تحكم بانتهاء الدور لا ساعة الجهاز. force: المدير يأخذه من صاحبه بعد تأكيد
                write: ({ uid, name, tab }, etag, force) => run(async (call, auth) => {
                    if (!etag || auth.uid !== uid) return failure('network');
                    const res = await call(`${ROOT}/editor.json`, { method: 'PUT', headers: { ...JSON_TYPE, 'if-match': etag }, body: JSON.stringify({ uid, name, tab, at: { '.sv': 'timestamp' }, ...(force ? { force: true } : {}) }) });
                    return res.ok ? { ok: true } : failure(reasonOf(res.status));
                }),
                // يُحذف دور هذه النافذة وحدها
                remove: ({ uid, tab }) => run(async (call) => {
                    const got = await readTurn(call);
                    if (!got.ok) return failure(reasonOf(got.status));
                    const holder = await got.json();
                    const etag = got.headers.get('ETag');
                    if (!holder || holder.uid !== uid || holder.tab !== tab || !etag) return { ok: true };
                    const res = await call(`${ROOT}/editor.json`, { method: 'DELETE', headers: { 'if-match': etag } });
                    return res.ok ? { ok: true } : failure(reasonOf(res.status));
                }),
                rev: () => run(async (call) => {
                    const res = await read(call, 'current/rev');
                    if (!res.ok) return failure(reasonOf(res.status));
                    return { ok: true, rev: Number(await res.json()) || 0 };
                }),
            },
        };
    };

    return {
        ...make(session),
        uid: () => storedSession()?.uid || '',
        leaving: null,
        // قبل محو الجلسة عند الخروج: ما بقي يُرسل بالجلسة الملتقطة هنا
        signingOut() {
            const auth = storedSession();
            if (auth && this.leaving) this.leaving(make(async () => auth));
        },
    };
}
