import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Arch, Ring } from './Ring';
import { CompleteCard, PARTS, SplitCard } from './OrgTree';
import { zoomKey } from './useHomeStats';
import { useFitBars } from './useFitBars';
import { ANY_MISSING, completeness, describeFilters, fixedValues, hasFilters, peopleWord, percent, percentExact, wordFor, NO_UNIT, UNSET } from '../../domain/staffStats';
import { unitIcon } from '../../domain/org';
import { contractTypeOf } from '../../domain/employees';
import { isThreeShiftOn } from '../../domain/workHistory';
import { localDateStr } from '../../core/dates';
import { normalizeArabic } from '../../core/arabic';
import { isModalOpen } from '../../ui/SearchBox';
import { HOME_ELEMENTS as ELEMENTS } from '../shell/navSections';

// البعد بصيغة المفرد: رأس الجدول وأيقونة القيمة
const FACETS = {
    title: ['🎖️', 'العنوان الوظيفي'], unit: ['🏢', 'الوحدة'], site: ['📍', 'الموقع'], work: ['⏰', 'طبيعة العمل'],
    edu: ['🎓', 'التحصيل'], gender: ['👫', 'الجنس'], service: ['📅', 'سنوات الخدمة'], missing: ['🧾', 'المعلومة الناقصة']
};
const colorOf = (dim, value) => PARTS[dim].find(x => x[0] === value)?.[1] || 'var(--c-unset)';
const lackOf = (n) => (n === 0 ? 'لا نواقص' : n === 1 ? 'سجل ناقص واحد' : n === 2 ? 'سجلان ناقصان' : <><b>{n}</b> {n < 11 ? 'سجلات ناقصة' : 'سجلاً ناقصاً'}</>);

// الصفوف: القيم الثابتة كلها وإن صفرت، وغيرها الموجود فقط
const rowsOf = (stats, org, facet, list) => {
    const present = stats.count(list, facet).map(x => x[0]);
    const fixed = fixedValues(facet, org);
    return fixed ? [...fixed, ...present.filter(v => !fixed.includes(v))] : present;
};

// أعمدة التفصيل: الوحدات، أو طبيعة العمل والجنس إذا كان المعروض وحدة واحدة
const columnsOf = (stats, org, zoom, list) => {
    const used = zoom.at.map(a => a[0]);
    const units = stats.count(list, 'unit').map(x => x[0]);
    if (zoom.dim !== 'unit' && !used.includes('unit') && units.length > 1) return units.map(v => ['unit', v]);
    return ['work', 'gender'].filter(k => k !== zoom.dim && !used.includes(k)).flatMap(k => rowsOf(stats, org, k, list).map(v => [k, v]));
};

// ما تحت «عقود» و«مناوب»: صفوف فرعية لا تدخل في المجموع
const subRows = (value, list) => {
    if (value === 'عقود') {
        return [
            ...['عقد 315', 'عقد المحافظة', 'غير مصنّف'].map(name => [name, list.filter(e => contractTypeOf(e) === name)]),
            ['منهم مناوب', list.filter(e => normalizeArabic(e.workType) === normalizeArabic('مناوب'))]
        ].filter(x => x[1].length);
    }
    if (value === 'مناوب') {
        const today = localDateStr();
        return [['ثلاثية', list.filter(e => isThreeShiftOn(e, today))], ['ثنائية', list.filter(e => !isThreeShiftOn(e, today))]].filter(x => x[1].length);
    }
    return [];
};

// جدول بعد واحد: صف لكل قيمة بعددها ونسبتها، وعمود لكل وحدة. كل عدد يفتح أصحابه
const Table = ({ ctx }) => {
    const { list, names, openZoom, org, stats, zoom } = ctx;
    const { at, dim } = zoom;
    const missing = dim === 'missing';
    const colored = dim === 'work' || dim === 'gender';
    const rows = rowsOf(stats, org, dim, list);
    const pick = (value) => stats.within(list, [[dim, value]]);
    const columns = columnsOf(stats, org, zoom, list);
    const lacking = stats.within(list, [['missing', ANY_MISSING]]);
    const counts = rows.map(v => pick(v).length);
    const most = Math.max(1, ...counts);
    const subs = dim === 'work' ? rows.map(v => subRows(v, pick(v))) : [];
    const unit = (name) => org.units.find(u => u.name === name);
    const unitMark = (name) => (unit(name) ? unitIcon(unit(name)) : '❔');
    const word = (cond) => wordFor(cond[0], cond[1], org);

    const percentAll = completeness(list).percent;
    const wrapRef = useRef(null);
    // التمرير الأفقي داخل إطار الجدول حين لا تتسع أعمدة الوحدات وحده، وإلا بقي رأسه لاصقاً
    useLayoutEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap) return undefined;
        const fit = () => {
            wrap.classList.remove('hm-scroll');
            if (wrap.firstElementChild.offsetWidth > wrap.clientWidth + 1) wrap.classList.add('hm-scroll');
        };
        fit();
        document.fonts?.ready.then(() => { if (wrap.isConnected) fit(); });
        window.addEventListener('resize', fit);
        return () => window.removeEventListener('resize', fit);
    });

    // name: الصف الفرعي، فالعدد له لا للصف الذي فوقه
    const cell = (people, conds, name) => {
        const label = [...conds.slice(0, -1).map(word), name, word(conds[conds.length - 1])].filter(Boolean).join('، ');
        return (
            <td key={JSON.stringify(conds)} className={people.length ? 'hm-c' : 'hm-c hm-z'}>
                {people.length ? (
                    <button type="button" title={`${label}: ${people.length}، اضغط لعرض الأسماء`} aria-label={`${label}: ${people.length}، عرض الأسماء`}
                        onClick={e => { e.stopPropagation(); names(people, conds, name); }}>{people.length}</button>
                ) : '0'}
            </td>
        );
    };

    // فلتر لا يطابق أحداً: لا رأس جدول بلا صفوف
    if (!rows.length || (missing && !list.length)) return <p className="hm-none">لا أحد يطابق هذه الفلاتر.</p>;

    if (missing && !lacking.length) {
        return (
            <div className="hm-zd hm-sd">
                <div className="hm-zs"><Arch percent={list.length ? percentAll : null} /></div>
                <p className="hm-none">كل السجلات مكتملة.</p>
            </div>
        );
    }

    return (
        <div className={colored || missing ? 'hm-zd hm-sd' : 'hm-zd'}>
            {colored && (
                <div className="hm-zs">
                    <Ring parts={rows.map((value, i) => ({
                        color: colorOf(dim, value), matched: counts[i], total: counts[i],
                        title: `${value}: ${counts[i]}، أي ${percentExact(counts[i], list.length)}`,
                        onPick: counts[i] ? () => openZoom({ at: [...at, [dim, value]] }) : undefined
                    }))}>
                        <b>{list.length}<small>{peopleWord(list.length)}</small></b>
                    </Ring>
                </div>
            )}
            {missing && (
                <div className="hm-zs">
                    <Arch percent={percentAll} />
                    <small>{list.length - lacking.length} سجلاً مكتملاً</small>
                </div>
            )}
            <div ref={wrapRef} className="hm-zw">
                <table className={subs.some(s => s.length) ? 'hm-zt hm-subs' : 'hm-zt'} style={{ '--n': rows.length + subs.reduce((a, s) => a + s.length, 0) * 0.72 }}>
                    <thead>
                        <tr>
                            <th scope="col">{FACETS[dim][1]}</th>
                            <th scope="col" className="hm-n">العدد</th>
                            {!missing && <th scope="col" className="hm-p">النسبة</th>}
                            {columns.map(([facet, value]) => (
                                <th scope="col" key={facet + value} className="hm-c">
                                    {facet === 'unit'
                                        ? <><span aria-hidden="true">{unitMark(value)}</span>{unit(value)?.shortName || value}</>
                                        : <><i className="hm-dt" style={{ background: colorOf(facet, value) }} />{value}</>}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((value, i) => {
                            const people = pick(value), n = counts[i];
                            // صفوف النواقص و«بلا وحدة» لا جدول لها: تفتح الأسماء
                            const listOnly = missing || value === NO_UNIT;
                            const next = { at: [...at, [dim, value]] };
                            const inner = (
                                <>
                                    {colored ? <i className="hm-dt" style={{ background: colorOf(dim, value) }} />
                                        : dim === 'unit' && <span aria-hidden="true">{unitMark(value)} </span>}
                                    {(dim === 'unit' && unit(value)?.shortName) || value}
                                </>
                            );
                            return (
                                <React.Fragment key={value}>
                                    <tr className={[!n && 'hm-z', value === UNSET && 'hm-na', n && 'hm-go'].filter(Boolean).join(' ') || undefined}
                                        onClick={n ? e => (listOnly ? names(people, [[dim, value]]) : openZoom(next, e.currentTarget)) : undefined}>
                                        <th scope="row">
                                            {n ? <button type="button" data-zoom-from={listOnly ? undefined : zoomKey(next)} title={listOnly ? 'اضغط لعرض الأسماء' : undefined}>{inner}</button>
                                                : <span>{inner}</span>}
                                        </th>
                                        <td className="hm-n"><span className="hm-zb"><i style={{ '--w': n / most }} /><b>{n}</b></span></td>
                                        {!missing && <td className="hm-p"><bdi>{percentExact(n, list.length)}</bdi></td>}
                                        {columns.map(c => cell(stats.within(people, [c]), [[dim, value], c]))}
                                    </tr>
                                    {(subs[i] || []).map(([name, group]) => (
                                        <tr key={name} className="hm-sub">
                                            <th scope="row"><span>{name}</span></th>
                                            <td className="hm-n">
                                                <button type="button" title={`${value}، ${name}: ${group.length}، اضغط لعرض الأسماء`} aria-label={`${value}، ${name}: ${group.length}، عرض الأسماء`}
                                                    onClick={() => names(group, [[dim, value]], name)}>{group.length}</button>
                                            </td>
                                            <td className="hm-p"><bdi>{percentExact(group.length, list.length)}</bdi></td>
                                            {columns.map(c => cell(stats.within(group, [c]), [[dim, value], c], name))}
                                        </tr>
                                    ))}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                    {rows.length > 1 && (
                        <tfoot>
                            <tr>
                                <th scope="row">المجموع</th>
                                <td className="hm-n"><b>{missing ? lacking.length : list.length}</b></td>
                                {!missing && <td className="hm-p"><bdi>{percentExact(list.length, list.length)}</bdi></td>}
                                {columns.map(c => cell(stats.within(missing ? lacking : list, [c]), missing ? [c, ['missing', ANY_MISSING]] : [c]))}
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
};

// ملف قيمة (وحدة أو عنوان أو جنس…): دوائرها ثم أشرطتها، وكل منها يكبر أيضاً
const Profile = ({ ctx }) => {
    const { list, openZoom, org, stats, zoom } = ctx;
    const { at } = zoom;
    const used = at.map(a => a[0]);
    const bars = ['unit', 'title', 'edu', 'service', 'site'].filter(d => !used.includes(d));
    const boxRef = useRef(null);
    const max = useFitBars(boxRef, `${zoomKey(zoom)}|${stats.all.length}|${list.length}`);

    return (
        <div className="hm-zp">
            <div className="hm-root">
                {[['work', '⏰'], ['gender', '👫']].filter(([d]) => !used.includes(d)).map(([d, icon]) => (
                    <SplitCard key={d} dim={d} icon={icon} label={ELEMENTS[d][1]} list={list} whole={list} total={list.length} at={at} openZoom={openZoom} stats={stats} />
                ))}
                <CompleteCard list={list} at={at} openZoom={openZoom} />
            </div>
            <div ref={boxRef} className="hm-bls" style={{ '--c': bars.length }}>
                {bars.map(dim => {
                    const counts = new Map(stats.count(list, dim));
                    const rows = rowsOf(stats, org, dim, list).filter(v => counts.get(v));
                    const shown = rows.length > max ? rows.slice(0, max - 1) : rows;
                    const rest = rows.length - shown.length;
                    const most = Math.max(1, ...counts.values());
                    return (
                        <section key={dim} className="hm-card">
                            <h2><button type="button" className="hm-ob" data-zoom-from={zoomKey({ at, dim })}
                                onClick={e => openZoom({ at, dim }, e.currentTarget)}><span aria-hidden="true">{ELEMENTS[dim][0]}</span> {ELEMENTS[dim][1]}</button></h2>
                            {shown.map(value => (
                                <div key={value} className={value === UNSET ? 'hm-bl hm-na' : 'hm-bl'}>
                                    <span title={value}>{(dim === 'unit' && org.units.find(u => u.name === value)?.shortName) || value}</span>
                                    <span className="hm-b"><i style={{ '--w': counts.get(value) / most, '--m': '100%' }} /><b>{counts.get(value)}</b><em><bdi>{percent(counts.get(value), list.length)}</bdi></em></span>
                                </div>
                            ))}
                            {rest > 0 && <div className="hm-bl hm-mo">و{rest === 2 ? 'اثنان' : rest} غيرها</div>}
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

// العنصر المكبَّر وحده: آخر المسار. ليس نافذة (لا dialog)، فالبحث والاختصارات تبقى تعمل
export const ZoomPanel = ({ ctx }) => {
    const { filters, goZoom, openNames, openZoom, org, sideZoom, stats, trail } = ctx;
    const zoom = trail[trail.length - 1];
    const { at, dim } = zoom;
    const filtered = stats.filter(filters);
    const list = stats.within(filtered, at);
    const on = hasFilters(filters);
    const word = (cond) => wordFor(cond[0], cond[1], org);
    const isWholeUnits = (z) => z.dim === 'unit' && !z.at.length;
    const nameOf = (z) => (!z.dim ? word(z.at[z.at.length - 1]) : isWholeUnits(z) ? org.sectionShort : ELEMENTS[z.dim][1]);

    const icon = () => {
        if (dim) return isWholeUnits(zoom) ? '🏛️' : ELEMENTS[dim][0];
        const [facet, value] = at[at.length - 1];
        const unit = facet === 'unit' && org.units.find(u => u.name === value);
        return unit ? unitIcon(unit) : FACETS[facet][0];
    };

    // المجاورات: بقية العناصر في الشاشة نفسها، أو بقية قيم البعد نفسه
    const siblings = () => {
        if (dim) {
            const used = at.map(a => a[0]);
            return Object.keys(ELEMENTS).filter(k => !used.includes(k)).map(k => ({ at, dim: k }));
        }
        const base = at.slice(0, -1), facet = at[at.length - 1][0];
        const from = stats.within(filtered, base);
        const present = new Set(stats.count(from, facet).map(x => x[0]));
        return rowsOf(stats, org, facet, from).filter(v => present.has(v) && v !== NO_UNIT).map(v => ({ at: [...base, [facet, v]] }));
    };
    const sibs = siblings();
    const here = sibs.findIndex(z => zoomKey(z) === zoomKey(zoom));
    const next = (step) => sibs[(here + step + sibs.length) % sibs.length];
    const side = (step) => { if (sibs.length > 1 && here >= 0) sideZoom(next(step)); };

    const sideRef = useRef(side);
    sideRef.current = side;
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || isModalOpen()) return;
            const el = document.activeElement;
            // بعد النقر يعود المؤشر إلى صندوق البحث: السهم فيه وهو فارغ لا عمل له، فينقل إلى المجاور
            const emptySearch = el?.hasAttribute('data-main-search') && !el.value;
            if (el && !emptySearch && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
            e.preventDefault();
            sideRef.current(e.key === 'ArrowLeft' ? 1 : -1);
            window.scrollTo({ top: 0, behavior: 'auto' });
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    // رأس الجدول يلتصق تحت رأس المكبَّر، وارتفاع هذا يتغير بالتفافه
    const cardRef = useRef(null);
    const headRef = useRef(null);
    const [, setHeadHeight] = useState(0);
    useEffect(() => {
        const head = headRef.current, box = cardRef.current;
        const publish = () => {
            // المراقب يُبلَّغ بعد نزع العنصر أيضاً
            if (!head.isConnected) return;
            box.style.setProperty('--hm-zh', `${head.offsetHeight}px`);
            setHeadHeight(head.offsetHeight);
        };
        publish();
        const observer = new ResizeObserver(publish);
        observer.observe(head);
        return () => observer.disconnect();
    }, []);

    const share = () => {
        const n = list.length;
        if (dim === 'missing') return <>{lackOf(completeness(list).missing)} من {n}</>;
        if ((dim && at.length) || (!at.length && !on)) return <><b>{n}</b> {peopleWord(n)}</>;
        const base = at.slice(0, -1);
        const whole = !at.length || (!base.length && !on);
        const from = whole ? stats.all : stats.within(filtered, base);
        const of = whole ? org.terms.the : base.length ? word(base[base.length - 1]) : 'المطابقين للفلاتر';
        return <><b>{n}</b> من {from.length}، <bdi>{percentExact(n, from.length)}</bdi> من {of}</>;
    };

    const names = (people, more = [], label) => openNames(people, { at: [...at, ...more], dim, label });
    const namesList = dim === 'missing' ? stats.within(list, [['missing', ANY_MISSING]]) : list;
    const dark = dim === 'work' || dim === 'gender' || dim === 'missing' || isWholeUnits(zoom);
    const arrow = (step, glyph, label) => (
        <button type="button" data-sib={step} className="hm-za" title={`${label}: ${nameOf(next(step))}`} aria-label={`${label}: ${nameOf(next(step))}`}
            onClick={() => side(step)}>{glyph}</button>
    );

    return (
        <section ref={cardRef} data-zoom-card="" className={dark ? 'hm-zm hm-dk' : 'hm-zm'} aria-labelledby="hm-zoom-title">
            <header ref={headRef} className="hm-zh">
                <span className="hm-zi" aria-hidden="true">{icon()}</span>
                <div className="hm-zx">
                    <nav className="hm-zc" aria-label="ما فُتح منه">
                        {['', ...trail.slice(0, -1)].map((z, depth) => (
                            <React.Fragment key={depth}>
                                <button type="button" onClick={() => goZoom(depth)}>{depth ? nameOf(z) : 'الرئيسية'}</button>
                                <i aria-hidden="true">‹</i>
                            </React.Fragment>
                        ))}
                        {on && <span>ضمن: {describeFilters(filters, org)}</span>}
                    </nav>
                    <h1 id="hm-zoom-title" tabIndex={-1} data-home-title="">{nameOf(zoom)}</h1>
                </div>
                <p className="hm-zn">{share()}</p>
                <span className="hm-zgap" />
                {namesList.length > 0 && (
                    <button type="button" className="hm-btn" onClick={() => names(namesList, dim === 'missing' ? [['missing', ANY_MISSING]] : [])}><span aria-hidden="true">📋</span> <span className="hm-zl1">عرض</span> الأسماء</button>
                )}
                {sibs.length > 1 && here >= 0 && <span className="hm-zg">{arrow(-1, '›', 'السابق')}{arrow(1, '‹', 'التالي')}</span>}
                <button type="button" className="hm-btn hm-zq" onClick={() => goZoom(trail.length - 1)} title="إغلاق (Esc)" aria-label="إغلاق">
                    <span aria-hidden="true">✕</span><span className="hm-zl"> إغلاق</span>
                </button>
            </header>
            {dim
                ? <Table ctx={{ list, names, openZoom, org, stats, zoom }} />
                : <Profile ctx={{ list, openZoom, org, stats, zoom }} />}
        </section>
    );
};
