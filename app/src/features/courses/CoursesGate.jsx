import React from 'react';

// حالات القسم المشتركة بين شاشتيه: التحميل والرفض والخطأ، ثم شريط التعارض فوق المحتوى.
// لا تُعرض قائمة فارغة قبل نجاح التحميل، وإلا بدت البيانات ضائعة
export const CoursesGate = ({ ctx, children }) => {
    const { courses, deniedNote } = ctx;
    const { status } = courses;
    if (status === 'ready') {
        return (
            <>
                <TurnBar courses={courses} />
                {courses.saveState === 'conflict' && courses.holds() && <ConflictBar courses={courses} />}
                {children}
            </>
        );
    }
    if (status !== 'denied' && status !== 'error') return <p className="dy-card dy-none" role="status">جارٍ تحميل بيانات الدورات…</p>;
    return (
        <div className="dy-card cr-fail" role="alert">
            <p>
                <b>{status === 'denied' ? deniedNote || 'لا يُسمح لهذا الحساب بقراءة بيانات الدورات' : 'تعذّر تحميل بيانات الدورات'}</b>
            </p>
            <p>{status === 'denied'
                ? 'وقد تكون الجلسة انتهت: اخرج وادخل من جديد.'
                : 'تحقق من الاتصال. لم يضع شيء.'}</p>
            <button type="button" className="tb-btn" onClick={courses.reload}>أعد المحاولة</button>
        </div>
    );
};

// من يعدّل الآن، وكيف يُؤخذ التعديل. لا يظهر لصاحب الدور ولا في الأوفلاين
const TurnBar = ({ courses }) => {
    const { phase, name, moved } = courses.turn;
    const takeFrom = () => { if (confirm(`خذ التعديل من «${name}»؟\nما لم يصل من تعديله يبقى على جهازه.`)) courses.take(true); };
    const bars = {
        other: [<>{moved ? 'انتقل التعديل إلى' : 'تعمل الآن:'} <bdi>{name}</bdi></>, courses.isAdmin ? ['خذ التعديل', takeFrom] : null],
        vacant: ['لا أحد يعدّل الآن', ['ابدأ التعديل', () => courses.take(false)]],
        paused: ['توقف التعديل', ['تابع التعديل', () => courses.take(false)]],
        otherTab: ['التعديل في نافذة أخرى لحسابك', ['انقل التعديل إلى هنا', () => courses.take(true)]],
        revoked: ['سُحبت الصلاحية أو انتهت الجلسة: اخرج وادخل', null],
        unknown: ['تعذّر التحقق من دور التعديل', ['أعد المحاولة', courses.retry]],
    };
    const [text, action] = bars[phase] || [];
    // الحاوية باقية قبل الشريط كي يعلنه قارئ الشاشة عند ظهوره
    return (
        <div role="status">
            {text && (
                <div className="cr-conflict" data-turn={phase}>
                    <b>{text}</b>
                    <span>القسم للاطلاع</span>
                    {action && <button type="button" className="tb-btn" onClick={action[1]}>{action[0]}</button>}
                </div>
            )}
        </div>
    );
};

const ConflictBar = ({ courses }) => {
    const [busy, setBusy] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    const run = async (ask, action) => {
        if (!confirm(ask)) return;
        setBusy(true);
        setFailed(false);
        // عند النجاح يزول الشريط كله، فلا يُكتب على حالته بعده إلا الفشل
        const ok = await action();
        if (!ok) { setFailed(true); setBusy(false); }
    };
    return (
        <div className="cr-conflict" role="alert">
            <b>تغيّرت بيانات الدورات من جهاز آخر</b>
            <button type="button" className="tb-btn" disabled={busy}
                onClick={() => run('اعرض الأحدث؟\nسيُترك تعديلك الذي لم يُحفظ.', courses.acceptLatest)}>اعرض الأحدث</button>
            <button type="button" className="tb-btn" disabled={busy}
                onClick={() => run('احتفظ بنسختك؟\nستُحفظ فوق الأحدث، ويضيع ما عُدّل من الجهاز الآخر.', courses.keepMine)}>احتفظ بنسختي</button>
            {failed && <span>تعذّر الاتصال، أعد المحاولة.</span>}
        </div>
    );
};

export const SaveState = ({ courses }) => {
    const { status, saveState, savedAt, stalled } = courses;
    if (status !== 'ready') return null;
    const at = savedAt ? new Date(savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
    return (
        <span className={`cr-save${stalled || saveState === 'conflict' ? ' wait' : ''}`} role="status">
            {saveState === 'saved' && <><span aria-hidden="true">✔ </span>حُفظ {at && <bdi>{at}</bdi>}</>}
            {(saveState === 'saving' || (saveState === 'pending' && !stalled && courses.holds())) && 'يُحفظ…'}
            {saveState === 'conflict' && 'لم يُحفظ: تعارض'}
            {saveState === 'pending' && !courses.holds() && 'لم يصل بعد، محفوظ على هذا الجهاز'}
            {saveState === 'pending' && stalled && courses.holds() && (
                <>
                    لم يصل بعد، محفوظ على هذا الجهاز
                    <button type="button" className="tb-btn" onClick={courses.retry}>أعد المحاولة</button>
                </>
            )}
        </span>
    );
};
