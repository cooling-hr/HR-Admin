import React from 'react';
import { ARABIC_MONTH_NAMES, localDateStr } from '../../core/dates';
import { getThreeName, matchesStaffSearch } from '../../core/arabic';
import { peopleCountLabel } from '../../domain/dailyBoard';
import { WATER_EXCLUSION_NOTE, waterAdjustOf } from '../../domain/water';
import { isThreeShiftOn } from '../../domain/workHistory';
import { EmptySearch } from '../../ui/EmptySearch';
import { MonthStepper } from '../../ui/MonthStepper';
import { monthLabelAr } from '../../ui/MonthPicker';
import { PlaceLinks } from '../../ui/PlaceLinks';
import { CheckAll } from '../../ui/RowHead';
import { StickyBar } from '../../ui/StickyBar';
import { UnitNav } from '../../ui/UnitNav';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { tabHref } from '../shell/navSections';
import { ReasonPicker } from '../staffList/WaterAdjustPanel';
import { BarOutputs } from '../lists/BarOutputs';
import { ListBulkBar } from '../lists/ListBulkBar';
import { ListRow } from '../lists/ListRow';
import { focusRowAfter } from '../lists/focusRow';
import { UnitRows, countPhrase, groupByUnit, unitScope, useVisibleSelection } from '../lists/unitList';

// «قائمة الشهر» و«المستبعَدون» (excludedTab) بصفوف الموقف اليومي. يرسم فقط؛ الكتابة في StaffSystem (setManyWaterAdjust).
// people قائمة التبويب كلها بلا بحث ولا وحدة، وcurrent ما يدخل الورقة (بعد البحث)
export const WaterListScreen = ({ ctx }) => {
    const { org, excludedTab, people, current, staffWater, excludedWaterIds, waterMonth, setWaterMonth, search, setSearch, setWaterAdjust, setManyWaterAdjust, autoWaterExclusionReason, canAdjust, selectedUnit, setSelectedUnit, view, openStaffPreview, downloadStaffExcel, openEmployeeIn } = ctx;
    const searching = !excludedTab && !!search.trim();
    const scope = unitScope({ org, people, countOf: l => l.length, countTitle: excludedTab ? 'مستبعَدون' : 'مشمولون', selectedUnit, setSelectedUnit, view });
    const listed = searching ? current : people.filter(scope.inScope);
    const grouped = groupByUnit(org, listed);
    const shownIds = grouped.flatMap(g => g.people.map(s => s.id));
    const selected = useVisibleSelection(view, shownIds);
    const monthName = ARABIC_MONTH_NAMES[Number(waterMonth.slice(5)) - 1];
    const when = waterMonth === localDateStr().slice(0, 7) ? 'هذا الشهر' : `لشهر ${monthLabelAr(waterMonth)}`;
    const manualOf = (s) => waterAdjustOf(s, waterMonth)?.action === 'exclude';

    // صف (معرّف) أو 'bulk': أين يظهر اختيار السبب
    const [picking, setPicking] = React.useState(null);
    React.useEffect(() => { setPicking(null); }, [waterMonth, search, selectedUnit?.name, view.noUnit]);
    // ما زال مكانه (أفرغ التحديد أو غيّر جهاز آخر القائمة): يُصفَّر كي لا يبتلع ضغطة Esc
    const pickGone = picking === 'bulk' ? !selected.length : picking != null && !shownIds.includes(picking);
    React.useEffect(() => { if (pickGone) setPicking(null); }, [pickGone]);
    // التركيز يعود إلى الزر إن كان داخل الاختيار الذي أُغلق، ولا يُسحب من مكان آخر
    const cancelPick = (id) => {
        setPicking(null);
        setTimeout(() => {
            if (document.activeElement && document.activeElement !== document.body) return;
            document.querySelector(id === 'bulk' ? '.dy-bulk button' : `#${CSS.escape('listRow-' + id)} .dy-acts button`)?.focus();
        });
    };

    useEscapeSteps(() => {
        if (picking != null) cancelPick(picking);
        else if (selected.length) view.clearSelected();
        else if (view.openId != null) view.setOpenId(null);
        else return false;
        return true;
    });

    const bulkDone = (ok) => { if (ok) { setPicking(null); view.clearSelected(); focusRowAfter(selected, shownIds); } };
    const adjust = (id, value) => {
        const ok = setWaterAdjust(id, waterMonth, value);
        if (ok) focusRowAfter(id, shownIds);
        return ok;
    };
    const bulkExclude = (reason) => bulkDone(setManyWaterAdjust(selected, waterMonth, () => ({ action: 'exclude', reason })));
    // اليدوي يُلغى استبعاده، والتلقائي يُضاف بسبب
    const bulkRestore = (reason) => bulkDone(setManyWaterAdjust(selected, waterMonth, s => (manualOf(s) ? null : { action: 'include', reason })));
    const startBulkRestore = () => {
        if (people.some(s => selected.includes(s.id) && !manualOf(s))) setPicking('bulk');
        else bulkRestore();
    };

    const renderRow = (s) => {
        const name = getThreeName(s.name);
        const adj = waterAdjustOf(s, waterMonth);
        const manual = manualOf(s);
        const added = !excludedTab && adj?.action === 'include';
        const auto = excludedTab || added ? autoWaterExclusionReason(s, waterMonth) : null;
        const reason = manual ? `يدوي: ${adj.reason}` : `تلقائي: ${auto || '—'}`;
        const sub = excludedTab ? s.jobTitle
            : s.workType === 'مناوب' ? `مناوب، ${isThreeShiftOn(s, waterMonth + '-01') ? 'ثلاثية' : 'ثنائية'}` : s.workType;
        const state = excludedTab ? <span className={`dy-chip dy-t-${manual ? 'amber' : 'rest'}`}>{reason}</span>
            : added ? <span className="dy-chip dy-t-blue" title={auto ? `كان مستبعَداً تلقائياً: ${auto}` : undefined}><span aria-hidden="true">➕ </span>مضاف يدوياً: {adj.reason}</span>
                : <span className="dy-on">مشمول</span>;

        let actions = null;
        if (canAdjust && added) {
            actions = (
                <button type="button" aria-label={`إلغاء إضافة ${name} اليدوية إلى ماء ${waterMonth}`} title={`إلغاء إضافة ${name} اليدوية`}
                    onClick={() => adjust(s.id, null)}><span aria-hidden="true">↺</span> إلغاء</button>
            );
        } else if (canAdjust && excludedTab) {
            const label = manual ? `إلغاء استبعاد ${name} اليدوي من ماء ${waterMonth}` : `إعادة ${name} إلى ماء ${waterMonth}`;
            actions = (
                <button type="button" aria-label={label} title={label}
                    onClick={() => (manual ? adjust(s.id, null) : setPicking(s.id))}><span className="dy-ic" aria-hidden="true">↩️</span> إعادة إلى القائمة</button>
            );
        } else if (canAdjust) {
            actions = (
                <button type="button" aria-label={`استبعاد ${name} من ماء ${waterMonth}`} title={`استبعاد ${name} من ماء ${waterMonth}`}
                    onClick={() => setPicking(s.id)}><span className="dy-ic" aria-hidden="true">🚫</span> استبعاد</button>
            );
        }

        const action = excludedTab ? 'include' : 'exclude';
        const picker = canAdjust && picking === s.id && !added && (
            <ReasonPicker key={waterMonth} action={action} monthStr={waterMonth} empName={name} onCancel={() => cancelPick(s.id)}
                onConfirm={(r) => { if (adjust(s.id, { action, reason: r })) setPicking(null); }} />
        );

        const record = (
            <div className="dy-rh">
                <b>{excludedTab ? `مستبعَد: ${reason}` : `مشمول بماء ${monthName}`}</b>
                <span>{excludedTab
                    ? (manual ? 'استبعاد يدوي لهذا الشهر وحده، ويُلغى بزر الإعادة' : 'يعود تلقائياً حين يزول السبب، أو بزر الإعادة')
                    : (added ? `أُضيف يدوياً: ${adj.reason}` : 'يحسبه النظام من طبيعة عمله وفتراته')}</span>
                <span>{[s.jobNumber, s.jobTitle].filter(Boolean).join('، ')}</span>
                <span className="dy-sp" />
                <PlaceLinks places={['file', 'daily', 'safety']} emp={s} openEmployeeIn={openEmployeeIn} />
            </div>
        );

        return <ListRow key={s.id} id={s.id} name={name} sub={sub} shownIds={shownIds} view={view} selectable={canAdjust} searchHit={searching}
            state={state} actions={actions} actionsLabel="قائمة الماء" picker={picker || null} record={record} />;
    };

    const manualCount = listed.filter(manualOf).length;
    const summary = excludedTab
        ? countPhrase(listed.length, ['لا مستبعَدين', 'مستبعَد واحد', 'مستبعَدان', 'مستبعَدين', 'مستبعَداً', 'مستبعَد']) + (manualCount ? `، منهم يدوياً ${manualCount}` : '') + (when === 'هذا الشهر' ? '' : ` ${when}`)
        : `${countPhrase(listed.length, ['لا مشمولين', 'مشمول واحد', 'مشمولان', 'مشمولين', 'مشمولاً', 'مشمول'])} ${when}`;
    // من يطابق البحث لكنه مستبعَد من ماء الشهر: يُذكر وسببه، فلا يظنه المستخدم مفقوداً
    const excludedMatches = searching && !current.length
        ? staffWater.filter(s => excludedWaterIds.has(s.id) && matchesStaffSearch(s, search))
        : [];
    const bulkLabel = peopleCountLabel(selected.length);

    return (
        <div className={`tb-page dy dy-list ${excludedTab ? 'dy-excluded' : 'dy-water'}${searching ? ' dy-searching' : ''}${selected.length ? ' dy-selecting' : ''}`}>
            <StickyBar className="tb-sticky">
                <div className="tb-bar">
                    <MonthStepper value={waterMonth} onChange={setWaterMonth} ariaLabel="شهر قائمة الماء" />
                    <span className="tb-sp" />
                    {!excludedTab && <BarOutputs count={current.length} onExcel={downloadStaffExcel} onPrint={openStaffPreview} />}
                </div>
            </StickyBar>
            <div className={`dy-day${searching ? ' all' : ''}`}>
                {!searching && <UnitNav items={scope.navItems} onPick={scope.pickUnit} />}
                <section className="dy-card" aria-label={excludedTab ? 'المستبعَدون من الماء' : 'قائمة الماء'}>
                    {searching && !current.length ? (
                        <EmptySearch query={search} screen="قائمة الماء" onClear={() => setSearch('')}>
                            {excludedMatches.length > 0 && (
                                <div className="text-xs font-bold text-[color:var(--ink-2)] space-y-1">
                                    {excludedMatches.map(s => (
                                        <p key={s.id}>
                                            <span className="text-[color:var(--ink)]">{getThreeName(s.name)}</span> مستبعَد من ماء هذا الشهر ({manualOf(s) ? `يدوي: ${waterAdjustOf(s, waterMonth).reason}` : `تلقائي: ${autoWaterExclusionReason(s, waterMonth) || '—'}`})
                                        </p>
                                    ))}
                                    <a href={tabHref('water-excluded')} className="underline font-black text-[color:var(--action-ink)]">افتح «المستبعَدون»</a>
                                </div>
                            )}
                        </EmptySearch>
                    ) : (
                        <>
                            <header>
                                {canAdjust && <CheckAll shownIds={shownIds} view={view} />}
                                <h1>{searching ? 'نتائج البحث' : scope.title}</h1>
                                <p>{summary}</p>
                            </header>
                            {listed.length
                                ? <UnitRows org={org} groups={grouped} headings={searching || scope.headings} renderRow={renderRow} />
                                : <p className="dy-none">{excludedTab && !people.length ? 'لا مستبعَدون في هذا الشهر.' : 'لا أحد في هذا العرض.'}</p>}
                        </>
                    )}
                </section>
            </div>
            <p className="dy-ft">{WATER_EXCLUSION_NOTE}</p>
            {excludedTab && <p className="dy-ft">التعديل اليدوي يخص هذا الشهر وحده، ويتقدّم على الاستبعاد التلقائي، ويدخل في الاستمارة عند إعادة طباعتها.</p>}
            {canAdjust && selected.length > 0 && (
                <ListBulkBar count={selected.length} onClear={picking === 'bulk' ? null : view.clearSelected}>
                    {picking === 'bulk' ? (
                        <ReasonPicker key={waterMonth} action={excludedTab ? 'include' : 'exclude'} monthStr={waterMonth} empName={bulkLabel}
                            onCancel={() => cancelPick('bulk')} onConfirm={excludedTab ? bulkRestore : bulkExclude} />
                    ) : excludedTab ? (
                        <button type="button" onClick={startBulkRestore}><span aria-hidden="true">↩️</span> إعادة</button>
                    ) : (
                        <button type="button" onClick={() => setPicking('bulk')}><span aria-hidden="true">🚫</span> استبعاد</button>
                    )}
                </ListBulkBar>
            )}
        </div>
    );
};
