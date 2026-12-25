import React from 'react';
import { NO_UNIT_ROW } from '../../domain/dailyBoard';
import { unitIcon, unitNames } from '../../domain/org';
import { sortByJobTitleHierarchy } from '../../domain/sorting';

// ما تشترك فيه قوائم الماء والسلامة: الوحدة المختارة وعمودها، والتجميع بالوحدة.
// الوحدة للعرض وحده: الورقة وExcel لكل الوحدات دائماً

// «35 مشمولاً»، «مشمولان»، «5 مشمولين»، و«100 مشمول» (hundred)
export const countPhrase = (n, [zero, one, two, few, many, hundred = many]) => {
    if (n === 0) return zero;
    if (n === 1) return one;
    if (n === 2) return two;
    const rest = n % 100;
    return `${n} ${rest < 3 ? hundred : rest <= 10 ? few : many}`;
};

// people القائمة كلها (للأعداد)، وview نسخة useDailyView لهذه الشاشة
export const unitScope = ({ org, people, countOf, countTitle, selectedUnit, setSelectedUnit, view }) => {
    const units = unitNames(org);
    const unit = selectedUnit ? org.units.find(u => u.name === selectedUnit.name) : null;
    const noUnit = !selectedUnit && view.noUnit;
    const hasUnit = (s) => units.includes(s.unit);
    const item = (key, icon, label, list, current) => ({ key, icon, label, current, title: countTitle, count: countOf(list) });
    const without = people.filter(s => !hasUnit(s));
    return {
        noUnit,
        unit,
        title: noUnit ? NO_UNIT_ROW : unit ? unit.shortName : 'كل الوحدات',
        headings: !unit && !noUnit,
        inScope: (s) => (noUnit ? !hasUnit(s) : !unit || s.unit === unit.name),
        navItems: [
            item('', '👥', 'كل الوحدات', people, !unit && !noUnit),
            ...org.units.map(u => item(u.name, unitIcon(u), u.shortName, people.filter(s => s.unit === u.name), unit?.name === u.name)),
            ...(without.length || noUnit ? [item(NO_UNIT_ROW, '❔', NO_UNIT_ROW, without, noUnit)] : []),
        ],
        pickUnit: (key) => {
            const picked = org.units.find(u => u.name === key);
            setSelectedUnit(picked ? { name: picked.name, icon: picked.cardIcon, accent: picked.cardAccent } : null);
            view.setFilter('', key === NO_UNIT_ROW);
            window.scrollTo(0, 0);
        },
    };
};

// من اختفى من القائمة لا يبقى محدداً خفياً، فلا تضيع عليه ضغطة Esc ولا يبدأ منه مدى Shift
export const useVisibleSelection = (view, shownIds) => {
    const selected = view.selected.filter(id => shownIds.includes(id));
    React.useEffect(() => { if (selected.length !== view.selected.length) view.setSelected(selected); });
    return selected;
};

export const groupByUnit = (org, list) => {
    const units = unitNames(org);
    return [...units, ''].map(u => ({
        unit: u,
        people: sortByJobTitleHierarchy(list.filter(s => (u ? s.unit === u : !units.includes(s.unit))), u),
    })).filter(g => g.people.length);
};

export const UnitRows = ({ org, groups, headings, renderRow }) => groups.map(g => {
    const unit = org.units.find(u => u.name === g.unit);
    return (
        <React.Fragment key={g.unit}>
            {headings && <h2 className="dy-gh">{unit ? <><span aria-hidden="true">{unitIcon(unit)}</span> {unit.shortName}</> : NO_UNIT_ROW}</h2>}
            {g.people.map(renderRow)}
        </React.Fragment>
    );
});
