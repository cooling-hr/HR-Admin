import React from 'react';
import { BulkBar } from './BulkBar';
import { DailyBar } from './DailyBar';
import { UnitSheet } from './UnitSheet';
import { UnitNav } from './UnitNav';
import { DailyRow } from './DailyRow';
import { dailyStatusGroups } from './statuses';
import { EmptySearch } from '../../ui/EmptySearch';
import { isModalOpen } from '../../ui/SearchBox';
import { MoreMenu } from '../../ui/MoreMenu';
import { getTripleName, hasLatinLetters, matchesStaffSearch } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { NO_UNIT_ROW, boardColumns, boardKeysOf, isOnDuty, peopleCountLabel } from '../../domain/dailyBoard';
import { isLongOrMaternityLeave } from '../../domain/periods';
import { sortByJobTitleHierarchy } from '../../domain/sorting';
import { unitIcon, unitNames } from '../../domain/org';

// أعمدة يصفّى بها من الجدول وحده، فلا أزرار لها فوق صفوف الوحدة
const TABLE_ONLY = ['onDuty', 'morning', 'day12', 'night12', 'shift24', 'off'];

// الموقف اليومي: جدول «كل الوحدات»، أو صفوف وحدة أو عدد. يرسم فقط؛ الحالة في StaffSystem (useDailyView).
export const DailyScreen = ({ ctx }) => {
    const { org, staff, selectedUnit, setSelectedUnit, dailyView, dailyBoard, dailyReportDate, setDailyReportDate, lockedSections, periodAlerts, periodSearchQuery, setPeriodSearchQuery, timeFormCodeEdits, dailyStatusOverrides, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, setEmployeeDailyStatusOverride, setUnitBulkStatus, openMultiDayPeriod, canEdit, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad, officialHolidays, setShowHolidaysModal, setPendingShiftConfirm, downloadDailyReport, openDailyReport, staffRaw, setManyDailyStatus, timeCellOf, openEmployeeIn, openPeriodEdit, deletePeriodFromHistory, setPeriodHistoryEmpId, setAskReturnId } = ctx;
    const dateStr = dailyReportDate;
    const units = unitNames(org);
    const searching = !!periodSearchQuery.trim();
    const isToday = dateStr === localDateStr();
    // من انتهت فترته ولم تُؤكَّد مباشرته: يخص اليوم الحالي وحده
    const retIds = new Set(isToday ? periodAlerts.endedUnconfirmed.map(a => a.emp.id) : []);
    const noUnit = !selectedUnit && dailyView.noUnit;
    const unitName = selectedUnit ? selectedUnit.name : '';
    const filter = dailyView.filter === 'ret' && !isToday ? '' : dailyView.filter;
    const sheet = !searching && !unitName && !noUnit && !filter;
    const groups = dailyStatusGroups(timeFormCodeEdits);
    const knownValues = new Set(groups.flatMap(g => g.options.map(o => o.value)));
    const columns = boardColumns(org);

    const inScope = (s) => (noUnit ? !units.includes(s.unit) : !unitName || s.unit === unitName);
    const scope = staff.filter(inScope);
    const statusOf = (s) => getEmployeeDailyStatus(s, dateStr);
    const matches = (s) => {
        if (searching) return matchesStaffSearch(s, periodSearchQuery);
        // من سُجِّل له الآن، وصاحب السجل المفتوح، يبقيان ظاهرين ولو خرجا من الفلتر
        if (dailyView.touched.includes(s.id) || dailyView.openId === s.id) return true;
        const status = statusOf(s);
        if (filter === 'ret') return retIds.has(s.id);
        if (filter === 'long') return isLongOrMaternityLeave(status);
        if (filter === 'off') return !isOnDuty(status);
        if (filter && filter !== 'names') return boardKeysOf(status).includes(filter);
        // «الجميع»: من في إجازة طويلة أو أمومة لا يظهر إلا إن فُتح صفه بقفزة أو بحث
        return !isLongOrMaternityLeave(status);
    };
    // البحث من كل الوحدات مهما كان المختار
    const listed = sheet ? [] : (searching ? staff : scope).filter(matches);
    const grouped = [...units, ''].map(u => ({
        unit: u,
        people: sortByJobTitleHierarchy(listed.filter(s => (u ? s.unit === u : !units.includes(s.unit))), u),
    })).filter(g => g.people.length);
    const headings = searching || (!unitName && !noUnit);
    const longCount = !searching && (filter === '' || filter === 'names') ? scope.filter(s => isLongOrMaternityLeave(statusOf(s))).length : 0;

    const boardRow = noUnit ? dailyBoard.rows.find(r => r.unit === NO_UNIT_ROW)
        : unitName ? dailyBoard.rows.find(r => r.unit === unitName) : dailyBoard.total;
    const retCount = scope.filter(s => retIds.has(s.id)).length;
    const chips = !boardRow ? [] : [
        ...(retCount || filter === 'ret' ? [{ key: 'ret', icon: '↩️', label: 'لم يباشر', tone: 'amber', count: retCount }] : []),
        ...columns.filter(c => !TABLE_ONLY.includes(c.key) && (c.always || boardRow.counts[c.key] > 0 || filter === c.key))
            .map(c => ({ ...c, count: boardRow.counts[c.key] })),
    ];
    const pill = filter === 'long' ? 'إجازة طويلة أو أمومة'
        : filter && filter !== 'off' && !chips.some(c => c.key === filter)
            ? columns.filter(c => c.key === filter).map(c => (c.note ? `${c.label} ${c.note}` : c.label))[0] : '';

    const pickUnit = (name) => {
        const picked = org.units.find(u => u.name === name);
        setSelectedUnit(picked ? { name: picked.name, icon: picked.cardIcon, accent: picked.cardAccent } : null);
        // «كل الوحدات» تعيد الجدول، والوحدة تبقي فلتر العدد
        if (!picked || filter === 'names') dailyView.setFilter('');
        else dailyView.setFilter(filter);
        window.scrollTo(0, 0);
    };
    const openUnit = (name, isNoUnit) => {
        if (isNoUnit) dailyView.setFilter('names', true);
        else pickUnit(name);
        window.scrollTo(0, 0);
    };
    const openCount = (name, key, isNoUnit) => {
        const picked = isNoUnit ? null : org.units.find(u => u.name === name);
        setSelectedUnit(picked ? { name: picked.name, icon: picked.cardIcon, accent: picked.cardAccent } : null);
        dailyView.setFilter(key, isNoUnit);
        window.scrollTo(0, 0);
    };
    const toggleFilter = (key) => dailyView.setFilter(filter === key ? '' : key, noUnit);

    const views = unitName || noUnit
        ? [{ key: '', label: 'الجميع' }, { key: 'off', label: 'خارج الدوام' }]
        : [{ key: '', label: 'الوحدات' }, { key: 'names', label: 'كل الأسماء' }, { key: 'off', label: 'خارج الدوام' }];
    const viewSwitch = (
        <div className="dy-sw" role="group" aria-label="العرض">
            {views.map(v => (
                <button key={v.key} type="button" aria-pressed={filter === v.key || (noUnit && filter === 'names' && !v.key)}
                    onClick={() => dailyView.setFilter(v.key || (noUnit ? 'names' : ''), noUnit)}>{v.label}</button>
            ))}
            {pill && (
                <button type="button" aria-pressed="true" aria-label={`إلغاء تصفية ${pill}`} onClick={() => dailyView.setFilter(noUnit ? 'names' : '', noUnit)}>
                    {pill} <span aria-hidden="true">✕</span>
                </button>
            )}
        </div>
    );

    // Esc خطوة في كل ضغطة: القائمة أو النافذة (تتولاه بنفسها)، ثم التحديد، ثم السجل، ثم الفلتر.
    // في طور الالتقاط ليسبق مسح البحث
    const escRef = React.useRef(null);
    escRef.current = () => {
        if (dailyView.selected.length) dailyView.clearSelected();
        else if (dailyView.openId != null) dailyView.setOpenId(null);
        else if (!searching && filter && !(noUnit && filter === 'names')) dailyView.setFilter(noUnit ? 'names' : '', noUnit);
        else return false;
        return true;
    };
    React.useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isModalOpen()) return;
            const el = document.activeElement;
            // صندوق البحث الرئيسي يعود إليه التركيز بعد كل نقرة فلا يوقف Esc، إلا بحروف لاتينية: Esc يخفي اقتراحها
            const inSearch = !!el && el.matches('[data-main-search]') && !hasLatinLetters(el.value);
            if (el && !inSearch && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
            if (escRef.current()) e.preventDefault();
        };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, []);

    // المعروضون بترتيب الشاشة، لمربع الرأس ولمدى Shift
    const shownIds = grouped.flatMap(g => g.people.map(s => s.id));
    const allChecked = shownIds.length > 0 && shownIds.every(id => dailyView.selected.includes(id));
    const checkAll = shownIds.length > 0 && (
        <button type="button" className="dy-ck" aria-pressed={allChecked} aria-label="تحديد كل المعروضين" title="تحديد كل المعروضين"
            onClick={() => dailyView.setSelected(allChecked ? [] : shownIds)}>{allChecked ? '✓' : ''}</button>
    );

    const rows = grouped.map(g => (
        <React.Fragment key={g.unit}>
            {headings && <h2 className="dy-gh">{g.unit ? <><span aria-hidden="true">{unitIcon(org.units.find(u => u.name === g.unit))}</span> {org.units.find(u => u.name === g.unit).shortName}</> : NO_UNIT_ROW}</h2>}
            {g.people.map(emp => (
                <DailyRow key={emp.id} ctx={{ emp, shownIds, dateStr, groups, knownValues, notReturned: retIds.has(emp.id), searchHit: searching, dailyView, dailyStatusOverrides, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, setEmployeeDailyStatusOverride, openMultiDayPeriod, canEdit, setAskReturnId,
                    record: { emp, rawEmp: staffRaw.find(s => s.id === emp.id) || emp, dateStr, setDailyReportDate, timeCellOf, timeFormCodeEdits, openEmployeeIn, openPeriodEdit, deletePeriodFromHistory, openMultiDayPeriod, setPeriodHistoryEmpId, canEdit } }} />
            ))}
        </React.Fragment>
    ));

    return (
        <div className={`tb-page dy${searching ? ' dy-searching' : ''}${dailyView.selected.length ? ' dy-selecting' : ''}`}>
            {lockedSections['dailyReport'] && (
                <div className="dy-lock" role="status">
                    <span aria-hidden="true">🔒</span>
                    <span>{lockedSections['dailyReport']} يعدّل الموقف اليومي الآن — أنت في وضع الاطلاع. تعود صلاحيتك تلقائياً خلال 15 ثانية من خروجه. الطباعة والتصدير متاحان كالمعتاد.</span>
                </div>
            )}
            <DailyBar ctx={{ periodAlerts, dailyReportDate, setDailyReportDate, anchorDate, threeShiftAnchorSquad, twoShiftAnchorSquad, officialHolidays, setShowHolidaysModal, setPendingShiftConfirm, downloadDailyReport, openDailyReport }} />
            {searching ? (
                <div className="dy-day all">
                    <section className="dy-card" aria-label="نتائج البحث في الموقف اليومي">
                        {listed.length > 0 && <header>{checkAll}<p>{peopleCountLabel(listed.length)}</p></header>}
                        {listed.length ? rows : <EmptySearch query={periodSearchQuery} screen="الموقف اليومي" onClear={() => setPeriodSearchQuery('')} />}
                    </section>
                </div>
            ) : sheet ? (
                <div className="dy-day all">
                    <section className="dy-card">
                        <header>
                            <h1>كل الوحدات</h1>
                            {retCount > 0 && (
                                <button type="button" className="dy-ret dy-t-amber" onClick={() => dailyView.setFilter('ret')}>
                                    <span aria-hidden="true">↩️</span> {retCount === 1 ? 'منتسب لم يباشر' : `${peopleCountLabel(retCount)} ${retCount === 2 ? 'لم يباشرا' : 'لم يباشروا'}`}
                                </button>
                            )}
                            <span className="dy-sp" />
                            {viewSwitch}
                        </header>
                        <UnitSheet ctx={{ org, board: dailyBoard, onUnit: openUnit, onCount: openCount }} />
                    </section>
                </div>
            ) : (
                <div className="dy-day">
                    <UnitNav ctx={{ org, board: dailyBoard, unitName, noUnit, onPick: pickUnit }} />
                    <section className="dy-card">
                        <header>
                            {checkAll}
                            <h1>{noUnit ? NO_UNIT_ROW : unitName ? org.units.find(u => u.name === unitName).shortName : 'كل الوحدات'}</h1>
                            {boardRow && <p>{boardRow.counts.onDuty} في الدوام، {boardRow.total - boardRow.counts.onDuty} خارجه</p>}
                            <span className="dy-sp" />
                            {viewSwitch}
                            {unitName && (
                                <MoreMenu ariaLabel={`إجراءات على ${unitName} كلها`} items={[
                                    { key: 'excuse', label: '🚧 تسليط تعذر حضور (للصباحي)', onClick: () => setUnitBulkStatus(unitName, 'تعذر حضور') },
                                    { key: 'default', label: '🔄 استعادة الافتراضي للوحدة', onClick: () => setUnitBulkStatus(unitName, 'default') },
                                ]} />
                            )}
                        </header>
                        {chips.length > 0 && (
                            <div className="dy-outs" role="group" aria-label="مواقف اليوم حسب النوع">
                                {chips.map(c => (
                                    <button key={c.key} type="button" aria-pressed={filter === c.key} onClick={() => toggleFilter(c.key)}
                                        className={`dy-t-${c.tone === 'slate' ? 'rest' : c.tone}${c.count ? '' : ' z'}`}>
                                        <span aria-hidden="true">{c.icon}</span> <b>{c.count}</b> {c.label.replace(/^منهم /, '')}
                                    </button>
                                ))}
                            </div>
                        )}
                        {listed.length ? rows : <p className="dy-none">لا أحد في هذا العرض.</p>}
                        {longCount > 0 && (
                            <button type="button" className="dy-long" onClick={() => dailyView.setFilter('long', noUnit)}>
                                {longCount === 1 ? `${getTripleName(scope.find(s => isLongOrMaternityLeave(statusOf(s))).name)} في إجازة طويلة أو أمومة` : `${longCount} في إجازة طويلة أو أمومة`}
                            </button>
                        )}
                    </section>
                </div>
            )}
            {dailyView.selected.length > 0 && <BulkBar ctx={{ dailyView, dateStr, setManyDailyStatus, timeFormCodeEdits }} />}
        </div>
    );
};
