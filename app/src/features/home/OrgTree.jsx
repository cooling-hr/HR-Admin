import React, { useEffect, useState } from 'react';
import { Arch, Ring } from './Ring';
import { zoomKey } from './useHomeStats';
import { completeness, peopleWord, percent, NO_UNIT, UNSET } from '../../domain/staffStats';
import { unitIcon } from '../../domain/org';

// ترتيب الأجزاء ولونها. «غير محدد» يظهر حين يوجد أصحابه، فيبقى المجموع مساوياً للعدد
export const PARTS = {
    work: [['صباحي', 'var(--c-morning)'], ['مناوب', 'var(--c-shift)'], ['عقود', 'var(--c-contract)'], [UNSET, 'var(--c-unset)']],
    gender: [['ذكور', 'var(--c-male)'], ['إناث', 'var(--c-female)'], [UNSET, 'var(--c-unset)']]
};

const unitsWord = (n) => (n === 1 ? 'وحدة واحدة' : n === 2 ? 'وحدتين' : n < 11 ? `${n} وحدات` : `${n} وحدة`);
// عدد السجلات بمعدودها: لا شيء، وواحد، واثنان، ثم 3–10، و11–99، وما بعد المئة
const LACK = ['لا نواقص', 'سجل ناقص واحد', 'سجلان ناقصان', 'سجلات ناقصة', 'سجلاً ناقصاً', 'سجل ناقص'];
const DONE = ['لا سجل مكتمل', 'سجل مكتمل واحد', 'سجلان مكتملان', 'سجلات مكتملة', 'سجلاً مكتملاً', 'سجل مكتمل'];
const recordsText = (n, words) => {
    const r = n % 100;
    return n < 3 ? words[n] : <><b>{n}</b> {words[r >= 3 && r <= 10 ? 3 : r >= 11 ? 4 : 5]}</>;
};
export const lackText = (n) => recordsText(n, LACK);
export const doneText = (n) => recordsText(n, DONE);

const useWide = () => {
    const query = '(min-width: 1181px)';
    const [wide, setWide] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const media = window.matchMedia(query);
        const onChange = () => setWide(media.matches);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, []);
    return wide;
};

const open = (openZoom, zoom) => ({ 'data-zoom-from': zoomKey(zoom), onClick: e => openZoom(zoom, e.currentTarget) });

// دائرة طبيعة العمل أو الجنس بمفتاحها. total مَن تُحسب منه النسبة، وwhole الأعداد الباهتة خلف المطابق
export const SplitCard = ({ dim, icon, label, list, whole, total, on, at = [], openZoom, stats }) => {
    const all = new Map(stats.count(whole, dim)), now = new Map(stats.count(list, dim));
    const rows = PARTS[dim].filter(([value]) => value !== UNSET || all.get(value));
    return (
        <section className="hm-sx">
            <Ring parts={rows.map(([value, color]) => ({ color, matched: now.get(value) || 0, total: all.get(value) || 0 }))}>
                <span className="hm-ce" aria-hidden="true">{icon}</span>
            </Ring>
            <div className="hm-lg">
                <h2><button type="button" className="hm-ob" {...open(openZoom, { at, dim })}>{label}</button></h2>
                {rows.map(([value, color]) => {
                    const m = now.get(value) || 0, n = all.get(value) || 0;
                    return (
                        <div key={value} className={m ? 'hm-lr' : 'hm-lr hm-z'}>
                            <i className="hm-dt" style={{ background: color }} />{value}<b>{m}</b>
                            <em>{on ? `من ${n}` : <bdi>{percent(m, total)}</bdi>}</em>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export const CompleteCard = ({ list, at = [], openZoom }) => {
    const full = completeness(list);
    return (
        <section className={list.length ? 'hm-sx hm-gx' : 'hm-sx hm-gx hm-z'}>
            <h2><button type="button" className="hm-ob" {...open(openZoom, { at, dim: 'missing' })}>اكتمال البيانات</button></h2>
            <Arch percent={list.length ? full.percent : null} />
            <p className={full.missing ? 'hm-hot' : undefined}>{list.length > 0 && lackText(full.missing)}</p>
        </section>
    );
};

// الهيكل يتفرّع بحركة مرة واحدة في الجلسة
let grown = false;

// شريط الشعبة الداكن وتحته وحداتها هيكلاً. list من يطابق الفلاتر، وon هل هناك فلتر
export const OrgTree = ({ ctx }) => {
    const { asked, list, on, openNames, openZoom, org, stats } = ctx;
    const wide = useWide();
    const [grow] = useState(() => !grown);
    useEffect(() => { grown = true; }, []);
    const total = stats.all.length;
    const whole = (dim) => new Map(stats.count(stats.all, dim));
    const some = (l, dim) => new Map(stats.count(l, dim));

    const cards = org.units.map(u => ({ name: u.name, label: u.shortName, icon: unitIcon(u) }));
    if (whole('unit').get(NO_UNIT)) cards.push({ name: NO_UNIT, label: NO_UNIT, icon: '❔' });

    return (
        <>
            <div className="hm-rs">
                <div className="hm-root">
                    <div className="hm-rn">
                        <div>
                            {on ? <small className="hm-asked">{asked}</small>
                                : <small>{org.company}<i aria-hidden="true">‹</i>{org.authority}<i aria-hidden="true">‹</i>{org.department}</small>}
                            <h1 tabIndex={-1} data-home-title=""><button type="button" className="hm-ob" {...open(openZoom, { at: [], dim: 'unit' })}>{org.sectionShort}</button></h1>
                            <p className="hm-hero" aria-live="polite">
                                <b>{list.length}</b> {on
                                    ? <>من {total} {peopleWord(total)}<button type="button" className="hm-nmb" disabled={!list.length} onClick={() => openNames(list)}>عرض الأسماء</button></>
                                    : <>{peopleWord(total)} في {unitsWord(org.units.length)}</>}
                            </p>
                        </div>
                        {on && (
                            <div className="hm-sh">
                                <Ring parts={[{ color: 'var(--day)', matched: list.length, total: list.length }, { color: 'var(--ink-2)', matched: 0, total: total - list.length }]}>
                                    <b><bdi>{percent(list.length, total)}</bdi></b>
                                </Ring>
                                <small>من {org.terms.the}</small>
                            </div>
                        )}
                    </div>
                    <SplitCard dim="work" icon="⏰" label="طبيعة العمل" list={list} whole={stats.all} total={total} on={on} openZoom={openZoom} stats={stats} />
                    <SplitCard dim="gender" icon="👫" label="الجنس" list={list} whole={stats.all} total={total} on={on} openZoom={openZoom} stats={stats} />
                    <CompleteCard list={list} openZoom={openZoom} />
                </div>
            </div>
            <ul className={`hm-br${wide && cards.length <= 7 ? '' : ' hm-list'}${grow ? ' hm-grow' : ''}`} style={{ '--n': cards.length }}>
                {cards.map((card, i) => {
                    const at = [['unit', card.name]];
                    const all = stats.within(stats.all, at), now = stats.within(list, at);
                    const allWork = some(all, 'work'), nowWork = some(now, 'work');
                    const rows = PARTS.work.filter(([value]) => value !== UNSET || allWork.get(value));
                    return (
                        <li key={card.name} style={{ '--i': i }}>
                            {/* من بلا وحدة لا جدول لهم: النقر يفتح أسماءهم */}
                            <button type="button" className={now.length || !on ? 'hm-uc' : 'hm-uc hm-z'} disabled={!now.length}
                                data-zoom-from={zoomKey({ at })}
                                onClick={e => (card.name === NO_UNIT ? openNames(now, { at }) : openZoom({ at }, e.currentTarget))}>
                                <span className="hm-ut"><span aria-hidden="true">{card.icon}</span> {card.label}</span>
                                <Ring parts={rows.map(([value, color]) => ({ color, matched: nowWork.get(value) || 0, total: allWork.get(value) || 0 }))}>
                                    <b>{now.length}{on && <small>من {all.length}</small>}</b>
                                </Ring>
                                <span className="hm-ul">
                                    {rows.map(([value, color]) => (
                                        <span key={value} className={nowWork.get(value) ? undefined : 'hm-z'}>
                                            <i className="hm-dt" style={{ background: color }} />{value}<b>{nowWork.get(value) || 0}</b>
                                        </span>
                                    ))}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </>
    );
};
