import React from 'react';
import { peopleCountLabel } from '../../domain/dailyBoard';
import { getMissingFields, isContractEmployee } from '../../domain/employees';
import { sortByJobTitleHierarchy } from '../../domain/sorting';
import { EmptySearch } from '../../ui/EmptySearch';
import { StickyBar } from '../../ui/StickyBar';
import { UnitNav } from '../../ui/UnitNav';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { countPhrase, groupByUnit, unitScope } from '../lists/unitList';
import { NamesList } from './NamesList';
import { RosterBar } from './RosterBar';
import { StaffFile } from './StaffFile';
import { rosterDoc } from './rosterDoc';

const phoneWidth = window.matchMedia('(max-width: 767px)');
const onPhone = () => phoneWidth.matches;

// «الملاك»: الوحدات، ثم الأسماء، ثم ملف المنتسب. يرسم فقط؛ الحالة والحذف في StaffSystem.
// current المعروض بعد نوع الدوام و«بيانات ناقصة» والبحث (rowsFor)
export const RosterScreen = ({ ctx }) => {
    const { org, current, staffToday, staffRaw, searchMatches, search, setSearch, staffFilter, setStaffFilter, missingOnly, setMissingOnly, selectedUnit, setSelectedUnit, view, fileId, setFileId, fileOpen, setFileOpen, leaveFile, canEdit, openNewEmployee, setShowPrintForm, openEditModal, openEmployeeIn, deleteEmployee, openReport, openStaffPreview, downloadStaffExcel, exportUnits } = ctx;
    const searching = !!search.trim();
    const manage = canEdit('staffMaster');
    const scope = unitScope({ org, people: current, countOf: l => l.length, countTitle: 'منتسبون', selectedUnit, setSelectedUnit, view });
    const listed = searching ? current : current.filter(scope.inScope);
    const groups = groupByUnit(org, listed);
    const shownIds = groups.flatMap(g => g.people.map(s => s.id));
    // الملف المفتوح يبقى إن بقي صاحبه في القائمة، وإلا فأولها. '' أي أُغلق حتى يُختار اسم
    const openId = fileId === '' ? undefined : shownIds.includes(fileId) ? fileId : shownIds[0];
    React.useEffect(() => { if (openId !== undefined && openId !== fileId) setFileId(openId); }, [openId, fileId]);
    const emp = listed.find(s => s.id === openId);

    const listRef = React.useRef(null);
    // عند العودة إلى التبويب يبقى صاحب الملف ظاهراً في عمود الأسماء
    React.useEffect(() => {
        const list = listRef.current;
        const row = list?.querySelector('[aria-current]');
        if (row) list.scrollTop = row.offsetTop - list.clientHeight / 2;
    }, []);
    const pick = (id, open) => { setFileId(id); if (open && onPhone()) setFileOpen(true); };
    // بلا قائمة (بحث صار بلا نتائج): التركيز على زر مسح البحث
    const emptyRef = React.useRef(null);
    const focusRow = () => setTimeout(() => (listRef.current?.querySelector('[aria-current]') || listRef.current || emptyRef.current?.querySelector('button'))?.focus());
    const showAll = missingOnly || staffFilter !== 'all' ? () => { setMissingOnly(false); setStaffFilter('all'); focusRow(); } : null;
    const closeFile = () => { setFileOpen(false); focusRow(); };
    // الملف طبقة على الهاتف وحده: ينتقل التركيز إليه. وفي غيره لا يبقى «مفتوحاً» فيغطي الشاشة إن ضاقت النافذة
    const fileRef = React.useRef(null);
    React.useEffect(() => {
        if (!fileOpen) return;
        if (!emp || !onPhone()) setFileOpen(false);
        else fileRef.current?.focus({ preventScroll: true });
    }, [fileOpen, openId]);
    React.useEffect(() => {
        const onChange = () => { if (!onPhone()) setFileOpen(false); };
        phoneWidth.addEventListener('change', onChange);
        return () => phoneWidth.removeEventListener('change', onChange);
    }, []);
    // على الحاسبة: يعود إلى التبويب الذي فُتح منه الملف، وإلا فيُطوى وتبقى الأسماء
    const dismissFile = () => {
        if (leaveFile(openId)) return;
        setFileId('');
        setTimeout(() => listRef.current?.querySelector(`[data-person="${CSS.escape(String(openId))}"]`)?.focus());
    };
    // Esc يغلق الملف. وعلى الحاسبة لا يسبق مسح البحث
    useEscapeSteps(() => {
        if (onPhone()) {
            if (!fileOpen) return false;
            closeFile();
            return true;
        }
        if (!emp || searching || document.activeElement?.matches('[data-main-search]') && document.activeElement.value) return false;
        dismissFile();
        return true;
    });

    // وحدة مختارة أو «بلا وحدة»: ورقة بالمعروض منها. وإلا فورقة نوع الدوام لكل الوحدات
    const unitSheet = (scope.unit || scope.noUnit) && !searching;
    const unitList = () => {
        const shown = new Set(shownIds);
        return sortByJobTitleHierarchy(staffToday.filter(s => shown.has(s.id)), scope.unit?.name || '');
    };
    const printCount = unitSheet ? listed.length : current.length;
    const printScope = `${searching ? 'لنتائج البحث' : unitSheet ? (scope.unit ? `لوحدة ${scope.unit.shortName}` : 'لمن بلا وحدة') : 'لكل الوحدات'} (${peopleCountLabel(printCount)})`;
    const onPrint = unitSheet ? () => openReport(() => ({ ...rosterDoc(unitList()), view: 'units' }), '❌ خطأ في تحضير المعاينة: ') : openStaffPreview;
    const onExcel = unitSheet ? () => exportUnits(rosterDoc(unitList())) : downloadStaffExcel;
    const openDocuments = (s) => {
        openEditModal(s);
        setTimeout(() => document.getElementById('edit-documents')?.scrollIntoView({ block: 'center' }), 80);
    };

    // أعداد الشريط لما يظهر عند الضغط: الوحدة المختارة أو البحث، لا الشعبة كلها
    const missingCount = listed.filter(s => getMissingFields(s).length > 0).length;
    const inView = searching ? searchMatches : staffToday.filter(scope.inScope);
    const workCounts = {
        all: inView.length,
        morning: inView.filter(s => s.workType === 'صباحي' && !isContractEmployee(s)).length,
        shift: inView.filter(s => s.workType === 'مناوب').length,
        contract: inView.filter(isContractEmployee).length,
    };
    const count = countPhrase(listed.length, ['لا منتسبين', 'منتسب واحد', 'منتسبان', 'منتسبين', 'منتسباً', 'منتسب']);
    const title = `${searching ? 'نتائج البحث' : scope.title}، ${count}`;

    return (
        <div className={`tb-page dy dy-people${searching ? ' dy-searching' : ''}${fileOpen && emp ? ' pf-open' : ''}`}>
            <StickyBar className="tb-sticky">
                <RosterBar ctx={{ title, missingOnly, setMissingOnly, missingCount, staffFilter, setStaffFilter, workCounts, canAdd: manage, openNewEmployee, setShowPrintForm, printCount, printScope, onExcel, onPrint }} />
            </StickyBar>
            {searching && !current.length ? (
                <div ref={emptyRef} className="dy-card">
                    <EmptySearch query={search} screen="الملاك" onClear={() => setSearch('')}>
                        {showAll && searchMatches.length > 0 && (
                            <p className="text-xs font-bold text-[color:var(--ink-2)]">
                                {peopleCountLabel(searchMatches.length)} بهذا البحث خارج الفلتر.{' '}
                                <button type="button" onClick={showAll} className="underline font-black text-[color:var(--action-ink)]">اعرض الجميع</button>
                            </p>
                        )}
                    </EmptySearch>
                </div>
            ) : (
                <div className={`dy-day${searching ? ' all' : ''}`}>
                    {!searching && <UnitNav items={scope.navItems} onPick={scope.pickUnit} />}
                    {!searching && (
                        <select className="tb-pick pf-units" aria-label="الوحدة" value={scope.navItems.find(i => i.current)?.key ?? ''} onChange={(e) => scope.pickUnit(e.target.value)}>
                            {scope.navItems.map(i => <option key={i.key} value={i.key}>{i.label} ({i.count || 0})</option>)}
                        </select>
                    )}
                    <div className="pf">
                        <NamesList ctx={{ org, groups, headings: searching || scope.headings, shownIds, currentId: openId, pick, searchHit: searching, listRef, onShowAll: showAll }} />
                        {emp && <StaffFile key={emp.id} ctx={{ emp, rawEmp: staffRaw.find(s => s.id === emp.id) || emp, manage, fileRef, openEditModal, openDocuments, openEmployeeIn, onBack: closeFile, onClose: dismissFile,
                            onDelete: (s) => {
                                const at = shownIds.indexOf(s.id);
                                const next = shownIds[at + 1] ?? shownIds[at - 1];
                                if (!deleteEmployee(s)) return;
                                if (next !== undefined) setFileId(next);
                                if (next === undefined || !onPhone()) focusRow();
                            } }} />}
                        {!emp && fileId === '' && shownIds.length > 0 && <div className="dy-card pf-file"><p role="status" className="dy-none">اختر اسماً من القائمة لعرض ملفه.</p></div>}
                    </div>
                </div>
            )}
        </div>
    );
};
