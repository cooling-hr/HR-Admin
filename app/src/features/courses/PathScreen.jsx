import React from 'react';
import { getThreeName, matchesStaffSearch } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { allPeople } from '../../domain/courses';
import { peopleCountLabel } from '../../domain/dailyBoard';
import { sortByJobNumber } from '../../domain/sorting';
import { EmptySearch } from '../../ui/EmptySearch';
import { MoreMenu } from '../../ui/MoreMenu';
import { StickyBar } from '../../ui/StickyBar';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { ListRow } from '../lists/ListRow';
import { focusRowAfter } from '../lists/focusRow';
import { CoursesGate, SaveState } from './CoursesGate';
import { OldImportModal } from './OldImportModal';
import { GRADE_NAMES, PersonPath } from './PersonPath';
import { readOldBackup } from './oldImport';

// الأولى لا ترقية بعدها، فلا تُعدّ «ترقية جديدة» ولا «بلا تاريخ»
export const PATH_FILTERS = [
    { key: '', label: 'الكل', test: () => true },
    { key: 'promoted', label: 'ترقية جديدة بلا تاريخ', test: p => p.promoted && p.grade > 1 },
    { key: 'nodate', label: 'بلا تاريخ آخر تغيير', test: p => !p.gradeDate && !p.promoted && p.grade > 1 },
    { key: 'missing', label: 'تنقصه دورات', test: p => p.slots.some(s => s.state === 'missing') },
    { key: 'done', label: 'مكتمل', test: p => p.slots.length > 0 && p.slots.every(s => s.state === 'done') },
    { key: 'contract', label: 'العقود', test: p => !!p.contract },
];

// «ترقية جديدة» ثم «بلا تاريخ» ثم النسبة، ثم الدرجة الأولى، والعقود آخراً
const rankOf = p => p.contract ? 4 : p.grade === 1 ? 3 : p.promoted ? 0 : !p.gradeDate ? 1 : 2;
const sortPath = (people) => {
    const jobOrder = new Map(sortByJobNumber(people.map(p => p.emp)).map((e, i) => [String(e.id), i]));
    return [...people].sort((a, b) =>
        rankOf(a) - rankOf(b)
        || (rankOf(a) === 2 ? (b.pct - a.pct) || a.gradeDate.localeCompare(b.gradeDate) : 0)
        || jobOrder.get(String(a.emp.id)) - jobOrder.get(String(b.emp.id)));
};

const SLOT_MARKS = { done: ['✔', 'منجزة'], nominated: ['◐', 'مرشح'], missing: ['○', 'ناقصة'] };

// لماذا ليس في المسار من يطابق البحث
export const outsideReason = emp => String(emp.jobTitle || '').trim() ? 'حرفي لا مسار ترقية له' : 'بلا عنوان وظيفي';

export const PathScreen = ({ ctx }) => {
    const { courses, staffToday, search, setSearch, view, openEmployeeIn, deniedNote } = ctx;
    const fileRef = React.useRef(null);
    const [importing, setImporting] = React.useState(null);
    const today = localDateStr();
    const sorted = React.useMemo(() => sortPath(allPeople(staffToday, courses.data, today)), [staffToday, courses.data, today]);
    // إدخال تاريخ يغيّر موضع صاحبه: الترتيب يثبت حتى تغيير الفلتر أو البحث أو الخروج، فلا يضيع مكان من يُدخل بالتتابع
    const orderRef = React.useRef(null);
    if (!view.touched.length || !orderRef.current) orderRef.current = new Map(sorted.map((p, i) => [p.emp.id, i]));
    const place = p => orderRef.current.get(p.emp.id) ?? sorted.length;
    const people = view.touched.length ? [...sorted].sort((a, b) => place(a) - place(b)) : sorted;
    const searching = !!search.trim();
    const matched = searching ? people.filter(p => matchesStaffSearch(p.emp, search)) : people;
    const filter = PATH_FILTERS.find(f => f.key === view.filter) || PATH_FILTERS[0];
    // من عُدّل سجله، وصاحب الصف المفتوح، يبقيان ولو أخرجهما الفلتر
    const listed = matched.filter(p => filter.test(p) || view.touched.includes(p.emp.id) || view.openId === p.emp.id);
    const shownIds = listed.map(p => p.emp.id);

    useEscapeSteps(() => {
        if (view.openId != null) { view.setOpenId(null); focusRowAfter(view.openId, shownIds); }
        else if (!searching && filter.key) view.setFilter('');
        else return false;
        return true;
    });

    const readFile = (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const json = JSON.parse(reader.result);
                setImporting({ json, result: readOldBackup(json, staffToday, courses.data, today) });
            } catch (error) {
                alert('❌ تعذّر قراءة الملف: ليس نسخة احتياطية من نظام الترشيح القديم.\nلم يتغير شيء.');
            }
        };
        reader.onerror = () => alert('❌ تعذّرت قراءة الملف.\nلم يتغير شيء.');
        reader.readAsText(file);
    };
    const confirmImport = () => {
        // يُبنى على أحدث البيانات لا على ما عُرض في النافذة
        if (!courses.update(d => readOldBackup(importing.json, staffToday, d, today).data)) { alert('لم يُنقل شيء: بيانات الدورات لم تكتمل قراءتها بعد.'); setImporting(null); return; }
        // تبقى النافذة بقوائمها: «راجع تاريخه» يُعمل عليها بعد النقل
        setImporting(i => ({ ...i, done: true }));
    };
    const openAt = (id) => {
        view.setOpenId(id);
        setTimeout(() => {
            document.getElementById('listRow-' + id)?.scrollIntoView({ block: 'center' });
            document.querySelector('.cr-rec [data-picker-input]')?.focus({ preventScroll: true });
        }, 60);
    };

    const renderRow = (p) => {
        const id = p.emp.id;
        // «التالي» لإدخال تواريخ التغيير بالتتابع، والعقد لا تاريخ له
        const next = listed[shownIds.indexOf(id) + 1];
        const nextId = next && !next.contract ? next.emp.id : null;
        const name = getThreeName(p.emp.name);
        const taken = p.record?.courses.length || 0;
        const state = p.contract
            ? <span className="cr-note">عقد، بلا مسار ترقية{taken > 0 && <>، دوراته <bdi>{taken}</bdi></>}</span>
            : p.grade === 1 ? <span className="cr-note">الدرجة الأولى، لا ترقية بعدها</span>
            : (
                <div className="cr-path">
                    <span><b>{GRADE_NAMES[p.grade]} <span aria-hidden="true">←</span><span className="sr-only">إلى</span> {GRADE_NAMES[p.grade - 1]}</b>
                        {p.due && <span className="cr-due">الموعد <bdi>{p.due}</bdi></span>}</span>
                    {p.promoted ? <span className="dy-chip dy-t-amber">ترقية جديدة: أدخل تاريخها</span>
                        : p.pct == null ? <span className="dy-chip dy-t-rose">بلا تاريخ آخر تغيير</span>
                            : (
                                <span className="cr-bar">
                                    <span role="progressbar" aria-label="المدة المنقضية" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct}><i style={{ width: p.pct + '%' }} /></span>
                                    <bdi>{p.pct}%</bdi>
                                </span>
                            )}
                </div>
            );
        const slots = p.slots.length > 0 && p.slots.map(s => (
            <span key={s.label} className={`cr-slot ${s.state}`}>
                <span aria-hidden="true">{SLOT_MARKS[s.state][0]} </span>
                {s.label}
                <span className={s.state === 'nominated' ? undefined : 'sr-only'}> {SLOT_MARKS[s.state][1]}</span>
                {s.entry?.as && ' (استثناء)'}
                {s.entry?.from && <> <bdi>{s.entry.from.slice(0, 7)}</bdi></>}
            </span>
        ));
        return <ListRow key={id} id={id} name={name} sub={p.emp.jobTitle} shownIds={shownIds} view={view} selectable={false} searchHit={searching}
            state={state} actions={slots} actionsLabel="خانات الدورات"
            record={<PersonPath ctx={{ p, courses, view, openEmployeeIn, openNext: nextId == null ? null : () => openAt(nextId), today }} />} />;
    };

    const hidden = searching && !listed.length ? matched : [];
    const inPath = new Set(people.map(p => p.emp.id));
    const outside = searching && !matched.length ? staffToday.filter(s => !inPath.has(s.id) && matchesStaffSearch(s, search)) : [];

    return (
        <div className={`tb-page dy dy-list dy-courses${searching ? ' dy-searching' : ''}`}>
            <StickyBar className="tb-sticky">
                <div className="tb-bar">
                    <b>مسار الترقية</b>
                    <span className="tb-sp" />
                    <SaveState courses={courses} />
                    <span className="tb-more">
                        {courses.status === 'ready' && <MoreMenu items={[{ key: 'old', label: 'نقل من النظام القديم', onClick: () => fileRef.current.click() }]} />}
                    </span>
                    <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={readFile} aria-label="ملف النسخة الاحتياطية من النظام القديم" />
                </div>
            </StickyBar>
            <CoursesGate ctx={{ courses, deniedNote }}>
                <section className="dy-card" aria-label="مسار الترقية">
                    {searching && !listed.length ? (
                        <EmptySearch query={search} screen="مسار الترقية" onClear={() => setSearch('')}>
                            {hidden.length > 0 && (
                                <p className="cr-note">
                                    {peopleCountLabel(hidden.length)} بهذا البحث خارج فلتر «{filter.label}».{' '}
                                    <button type="button" className="cr-link" onClick={() => { view.setFilter(''); focusRowAfter(hidden.map(p => p.emp.id), hidden.map(p => p.emp.id)); }}>اعرض الكل</button>
                                </p>
                            )}
                            {outside.map(s => (
                                <p key={s.id} className="cr-note">
                                    <b>{getThreeName(s.name)}</b> ليس في مسار الترقية: {outsideReason(s)}{' '}
                                    <button type="button" className="cr-link" onClick={() => openEmployeeIn('file', s)} aria-label={`ملف ${getThreeName(s.name)}`}>ملفه</button>
                                </p>
                            ))}
                        </EmptySearch>
                    ) : (
                        <>
                            <header>
                                <h1>{searching ? 'نتائج البحث' : 'المنتسبون'}</h1>
                                <p>{peopleCountLabel(listed.length)}</p>
                                <span className="dy-sp" />
                                <div className="dy-sw" role="group" aria-label="فلتر مسار الترقية">
                                    {PATH_FILTERS.map(f => (
                                        <button key={f.key} type="button" aria-pressed={filter.key === f.key}
                                            onClick={() => view.setFilter(f.key)}>{f.label} <bdi>{matched.filter(f.test).length}</bdi></button>
                                    ))}
                                </div>
                            </header>
                            {listed.length ? listed.map(renderRow) : <p className="dy-none">لا أحد في هذا العرض.</p>}
                        </>
                    )}
                </section>
            </CoursesGate>
            {importing && <OldImportModal ctx={{ result: importing.result, done: importing.done, confirmImport, close: () => setImporting(null) }} />}
        </div>
    );
};
