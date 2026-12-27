// حفظ قسم الدورات في السحابة: عقدة مستقلة عن system_bundle بكتابة شرطية (if-match) ورقم مراجعة rev
import { sanitizeCoursesData } from '../../domain/courses';
import { localDateStr } from '../../core/dates';
import { safeStorage } from '../../core/safeStorage';

const ROOT = 'https://hr-cooling-default-rtdb.firebaseio.com/courses_data';
const HISTORY_DAYS = 30;
const HISTORY_MARK = 'coursesHistoryDay';

const reasonOf = (status) => status === 401 || status === 403 ? 'denied' : status === 412 ? 'conflict' : 'network';
// نسخة الملف (file://) لا تقرأ السحابة ولا تكتب فيها، كباقي الطبقة السحابية
const isFileCopy = () => window.location.protocol === 'file:';

export function createCoursesIO(cloudFetch) {
    const readCurrent = (headers = {}) => cloudFetch(`${ROOT}/current.json?t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache', ...headers } });

    // نسخة يومية بعد أول حفظ ناجح في اليوم، يبقى منها آخر 30. فشلها لا يمس الحفظ.
    // تُنشأ إن لم توجد فقط (null_etag إيتاغ العقدة الفارغة في Firebase): جهاز ثانٍ في اليوم نفسه لا يستبدل نسخة الأول
    const keepHistory = async (data) => {
        const day = localDateStr();
        if (safeStorage.getItem(HISTORY_MARK) === day) return;
        const put = await cloudFetch(`${ROOT}/history/${day}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'if-match': 'null_etag' }, body: JSON.stringify(data) });
        if (!put.ok && put.status !== 412) return;
        safeStorage.setItem(HISTORY_MARK, day);
        const list = await cloudFetch(`${ROOT}/history.json?shallow=true`);
        if (!list.ok) return;
        const old = Object.keys((await list.json()) || {}).sort().slice(0, -HISTORY_DAYS);
        for (const key of old) await cloudFetch(`${ROOT}/history/${key}.json`, { method: 'DELETE' });
    };

    return {
        async load() {
            if (isFileCopy()) return { ok: false, reason: 'network' };
            try {
                const res = await readCurrent();
                if (!res.ok) return { ok: false, reason: reasonOf(res.status) === 'denied' ? 'denied' : 'network' };
                return { ok: true, data: sanitizeCoursesData(await res.json()) };
            } catch (e) {
                return { ok: false, reason: 'network' };
            }
        },
        async save(data, base) {
            if (isFileCopy()) return { ok: false, reason: 'network' };
            try {
                const read = await readCurrent({ 'X-Firebase-ETag': 'true' });
                if (!read.ok) return { ok: false, reason: reasonOf(read.status) };
                const server = await read.json();
                // العقدة الفارغة rev فيها 0
                if ((Number(server && server.rev) || 0) !== base) return { ok: false, reason: 'conflict' };
                const etag = read.headers.get('ETag');
                const next = { ...data, rev: base + 1 };
                const res = await cloudFetch(`${ROOT}/current.json`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', ...(etag ? { 'if-match': etag } : {}) },
                    body: JSON.stringify(next)
                });
                if (!res.ok) return { ok: false, reason: reasonOf(res.status) };
                keepHistory(next).catch(() => {});
                return { ok: true, data: next };
            } catch (e) {
                return { ok: false, reason: 'network' };
            }
        }
    };
}
