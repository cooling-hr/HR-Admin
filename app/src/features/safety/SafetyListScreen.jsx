import React from 'react';
import { getThreeName, matchesStaffSearch } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { peopleCountLabel } from '../../domain/dailyBoard';
import { getSafetyStatus, isInSafetyRoster, safetyExclusionReason, safetyFilterGroup } from '../../domain/safety';
import { DateField } from '../../ui/DatePicker';
import { EmptySearch } from '../../ui/EmptySearch';
import { PlaceLinks } from '../../ui/PlaceLinks';
import { CheckAll } from '../../ui/RowHead';
import { StickyBar } from '../../ui/StickyBar';
import { UnitNav } from '../../ui/UnitNav';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { BarOutputs } from '../lists/BarOutputs';
import { ListBulkBar } from '../lists/ListBulkBar';
import { ListRow } from '../lists/ListRow';
import { focusRowAfter } from '../lists/focusRow';
import { UnitRows, countPhrase, groupByUnit, unitScope, useVisibleSelection } from '../lists/unitList';
import { SizesPopover } from './SizesPopover';

const FILTERS = [
    { key: 'all', label: 'الجميع' },
    { key: 'renewal', label: 'حان تجديدهم', title: 'جُهِّزوا سابقاً وحان تجديد البدلة أو الحذاء أو اقترب' },
    { key: 'never', label: 'لم يُجهَّزوا', title: 'لا تاريخ تجهيز مسجَّل لهم' },
];
const isDue = (s) => safetyFilterGroup(s) !== 'ok';
// نص الحالة بلا رمزه الأول، فالشارة تحمل رمزها
const statusText = (s) => getSafetyStatus(s.lastSafetyDelivery).label.replace(/^\S+\s+/, '');
const askDate = (count, date) => (date
    ? `❓ هل أنت متأكد من تحديث تاريخ التجهيز لـ (${count}) موظف محدد إلى: ${date}؟`
    : `❓ مسح تاريخ التجهيز لـ (${count}) موظف محدد؟\nسيعودون إلى «غير مجهز سابقاً».`);

// «قائمة التجهيز» بصفوف الموقف اليومي. يرسم فقط؛ الكتابة في StaffSystem (applySafetyDate وsetSafetySizes).
// current ما يدخل الورقة: المشمولون بعد البحث وفلتر التجديد
export const SafetyListScreen = ({ ctx }) => {
    const { org, staffToday, current, search, setSearch, safetyFilter, setSafetyFilter, safetyGroupCounts, applySafetyDate, setSafetySizes, safetyUndo, setSafetyUndo, undoSafetyDate, canEdit, selectedUnit, setSelectedUnit, view, openStaffPreview, downloadStaffExcel, openEmployeeIn } = ctx;
    const manage = canEdit('safety');
    const searching = !!search.trim();
    const today = localDateStr();
    const roster = staffToday.filter(isInSafetyRoster);
    const scope = unitScope({ org, people: roster, countOf: l => l.filter(isDue).length || '', countTitle: 'يستحقون التجهيز', selectedUnit, setSelectedUnit, view });
    // من سُجّل له الآن، وصاحب السجل المفتوح، يبقيان ظاهرين ولو أخرجهما الفلتر. الورقة على الفلتر وحده
    const inSheet = new Set(current.map(s => s.id));
    const kept = safetyFilter === 'all' ? [] : roster.filter(s => !inSheet.has(s.id)
        && (view.touched.includes(s.id) || view.openId === s.id) && (!searching || matchesStaffSearch(s, search)));
    const all = [...current, ...kept];
    const listed = searching ? all : all.filter(scope.inScope);
    const grouped = groupByUnit(org, listed);
    const shownIds = grouped.flatMap(g => g.people.map(s => s.id));
    const selected = useVisibleSelection(view, shownIds);
    const scoped = roster.filter(scope.inScope);
    const counts = searching ? safetyGroupCounts : {
        all: scoped.length,
        renewal: scoped.filter(s => safetyFilterGroup(s) === 'renewal').length,
        never: scoped.filter(s => safetyFilterGroup(s) === 'never').length,
    };

    useEscapeSteps(() => {
        if (selected.length) view.clearSelected();
        else if (view.openId != null) view.setOpenId(null);
        else if (!searching && safetyFilter !== 'all') setSafetyFilter('all');
        else return false;
        return true;
    });

    const record = (ids, date, ask) => {
        if (!canEdit('safety')) {
            alert('⛔ عذراً، ليس لديك صلاحية تعديل بيانات وتجهيزات السلامة المهنية!\nتم منحك صلاحية العرض والاطلاع والطباعة فقط.');
            return false;
        }
        if (ask && !confirm(ask)) return false;
        view.markTouched(ids);
        applySafetyDate(ids, date);
        return true;
    };
    const bulk = (date) => {
        if (!record(selected, date, askDate(selected.length, date))) return;
        view.clearSelected();
        focusRowAfter(selected, shownIds);
        if (date) alert('✅ تم تحديث تاريخ التجهيز للموظفين المحددين بنجاح!\nيمكنك التراجع عنه من زر «تراجع» في هذا الشريط.');
    };

    const renderRow = (s) => {
        const name = getThreeName(s.name);
        const date = s.lastSafetyDelivery || '';
        const group = safetyFilterGroup(s);
        const text = statusText(s);
        const sizes = `البدلة${s.uniformSize ? ` ${s.uniformSize}` : '؟'}، الحذاء${s.shoeSafetySize ? ` ${s.shoeSafetySize}` : '؟'}`;
        const done = date === today;

        const state = (
            <>
                {group === 'never' ? <span className="dy-chip dy-t-rose" title={text}>لم يُجهَّز</span>
                    : group === 'renewal' ? <span className="dy-chip dy-t-amber" title={text}><span aria-hidden="true">⏰ </span><bdi>{date}</bdi></span>
                        : <span className="dy-on" title={text}><bdi>{date}</bdi></span>}
                <span className="sr-only">{text}</span>
            </>
        );
        const actions = manage && (
            <>
                <button type="button" aria-pressed={done} aria-disabled={done} className={done ? 'dy-t-green' : undefined}
                    aria-label={`جُهّز اليوم — ${name}`} title={done ? 'تاريخ تجهيزه اليوم' : 'تسجيل تاريخ التجهيز بتاريخ اليوم'}
                    onClick={() => { if (!done) record([s.id], today); }}>
                    <span className="dy-ic" aria-hidden="true">✅</span> جُهّز اليوم
                </button>
                <DateField value={date} clearable clearLabel="مسح التاريخ" ariaLabel={`تاريخ تجهيز ${name}`} title="تسجيل بتاريخ آخر أو مسح التاريخ"
                    onChange={(d) => record([s.id], d, askDate(1, d))}
                    trigger={<><span className="dy-ic" aria-hidden="true">📅</span> بتاريخ آخر<span className="sr-only"> — {name}</span></>} />
                <SizesPopover name={name} uniformSize={s.uniformSize} shoeSafetySize={s.shoeSafetySize} onSave={(v) => setSafetySizes(s.id, v)} />
            </>
        );
        const rec = (
            <div className="dy-rh">
                <b>{date ? <>آخر تجهيز <bdi>{date}</bdi></> : 'لا تجهيز مسجَّل'}</b>
                <span>{sizes}</span>
                <span>{text}</span>
                <span>{[s.jobNumber, s.jobTitle].filter(Boolean).join('، ')}</span>
                <span className="dy-sp" />
                <PlaceLinks places={['file', 'daily', 'water']} emp={s} openEmployeeIn={openEmployeeIn} />
            </div>
        );

        return <ListRow key={s.id} id={s.id} name={name} sub={sizes} shownIds={shownIds} view={view} selectable={manage} searchHit={searching}
            state={state} actions={actions} actionsLabel="تجهيزات السلامة" record={rec} />;
    };

    const due = scoped.filter(isDue).length;
    // من يطابق البحث وليس في القائمة: يُذكر وسببه
    const outside = searching && !current.length
        ? staffToday.filter(s => matchesStaffSearch(s, search) && !isInSafetyRoster(s))
        : [];

    // ومن فيها لكن الفلتر يخفيه
    const hiddenIds = searching && !listed.length
        ? groupByUnit(org, roster.filter(s => matchesStaffSearch(s, search))).flatMap(g => g.people.map(s => s.id))
        : [];

    return (
        <div className={`tb-page dy dy-list dy-safety${searching ? ' dy-searching' : ''}${selected.length ? ' dy-selecting' : ''}`}>
            <StickyBar className="tb-sticky">
                <div className="tb-bar">
                    <b>تجهيزات السلامة</b>
                    <span className="tb-sp" />
                    <BarOutputs count={current.length} onExcel={downloadStaffExcel} onPrint={openStaffPreview} />
                </div>
            </StickyBar>
            <div className={`dy-day${searching ? ' all' : ''}`}>
                {!searching && <UnitNav items={scope.navItems} onPick={scope.pickUnit} />}
                <section className="dy-card" aria-label="قائمة التجهيز">
                    {safetyUndo && (
                        <div className="dy-undo" role="status">
                            <span>آخر تعديل: {safetyUndo.applied ? <>تاريخ التجهيز <bdi>{safetyUndo.applied}</bdi></> : 'مسح تاريخ التجهيز'} لـ ({safetyUndo.count}) موظف</span>
                            <button type="button" onClick={() => { undoSafetyDate(); focusRowAfter(shownIds.slice(0, 1), shownIds); }}><span aria-hidden="true">↩️</span> تراجع</button>
                            <button type="button" onClick={() => { setSafetyUndo(null); focusRowAfter(shownIds.slice(0, 1), shownIds); }} title="إخفاء الرسالة وزر التراجع، ويبقى التعديل محفوظاً" aria-label="إخفاء رسالة آخر تعديل وزر التراجع">✕</button>
                        </div>
                    )}
                    {searching && !listed.length ? (
                        <EmptySearch query={search} screen="تجهيزات السلامة" onClear={() => setSearch('')}>
                            {hiddenIds.length > 0 && (
                                <p className="text-xs font-bold text-[color:var(--ink-2)]">
                                    {peopleCountLabel(hiddenIds.length)} بهذا البحث خارج فلتر «{FILTERS.find(f => f.key === safetyFilter)?.label}».{' '}
                                    <button type="button" onClick={() => { setSafetyFilter('all'); focusRowAfter(hiddenIds, hiddenIds); }} className="underline font-black text-[color:var(--action-ink)]">اعرض الجميع</button>
                                </p>
                            )}
                            {outside.length > 0 && (
                                <div className="text-xs font-bold text-[color:var(--ink-2)] space-y-1">
                                    {outside.map(s => (
                                        <p key={s.id}>
                                            <span className="text-[color:var(--ink)]">{getThreeName(s.name)}</span> ليس في قائمة التجهيز: {safetyExclusionReason(s)}{' '}
                                            <button type="button" onClick={() => openEmployeeIn('file', s)} className="underline font-black text-[color:var(--action-ink)]" aria-label={`ملف ${getThreeName(s.name)}`}>ملفه</button>
                                        </p>
                                    ))}
                                </div>
                            )}
                        </EmptySearch>
                    ) : (
                        <>
                            <header>
                                {manage && <CheckAll shownIds={shownIds} view={view} />}
                                <h1>{searching ? 'نتائج البحث' : scope.title}</h1>
                                <p>{searching
                                    ? peopleCountLabel(listed.length)
                                    : !scoped.length ? 'لا أحد في قائمة التجهيز' : `${countPhrase(due, ['لا أحد يستحق', 'واحد يستحق', 'اثنان يستحقان', 'يستحقون', 'يستحقون'])} التجهيز من ${scoped.length}`}</p>
                                <span className="dy-sp" />
                                <div className="dy-sw" role="group" aria-label="فلتر حالة التجهيز">
                                    {FILTERS.map(f => (
                                        <button key={f.key} type="button" title={f.title} aria-pressed={safetyFilter === f.key}
                                            onClick={() => setSafetyFilter(f.key)}>{f.label} <bdi>{counts[f.key]}</bdi></button>
                                    ))}
                                </div>
                            </header>
                            {listed.length
                                ? <UnitRows org={org} groups={grouped} headings={searching || scope.headings} renderRow={renderRow} />
                                : <p className="dy-none">لا أحد في هذا العرض.</p>}
                        </>
                    )}
                </section>
            </div>
            {manage && selected.length > 0 && (
                <ListBulkBar count={selected.length} onClear={view.clearSelected}>
                    <button type="button" onClick={() => bulk(today)}><span aria-hidden="true">✅</span> جُهّز اليوم</button>
                    <DateField value="" ariaLabel="تاريخ تجهيز المحددين" title="تسجيل تاريخ تجهيز للمحددين" onChange={bulk}
                        trigger={<><span aria-hidden="true">📅</span> بتاريخ آخر</>} />
                    <button type="button" onClick={() => bulk('')} title="إلغاء تاريخ التجهيز المسجَّل للمحددين"><span aria-hidden="true">🗑️</span> مسح التاريخ</button>
                </ListBulkBar>
            )}
        </div>
    );
};
