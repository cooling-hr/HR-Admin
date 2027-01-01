import React from 'react';
import { ModalHeader } from '../../ui/ModalHeader';
import { tabHref } from '../shell/navSections';
import { helpGroups, helpTopicOf } from './helpTopics';

// أسماء الأزرار بين «» غامقة
const rich = (text) => String(text).split(/(«[^»]+»)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

const Answer = ({ task }) => (
    <section className="hp-q">
        <h4>{rich(task.q)}</h4>
        {task.a && <p>{rich(task.a)}</p>}
        {task.steps && <ol>{task.steps.map((s, i) => <li key={i}>{rich(s)}</li>)}</ol>}
        {task.list && <ul>{task.list.map((s, i) => <li key={i}>{rich(s)}</li>)}</ul>}
    </section>
);

// دليل النظام و«حول النظام». تفتحه «مساعدة» في الشريط العلوي على موضوع الشاشة المفتوحة. نصوصه في helpTopics.js.
// الموضوع المعروض حالة محلية: لا يحتاجه غير هذه النافذة.
export const HelpWindow = ({ ctx }) => {
    const { AuthViews, appVersion, buildLabel, canCourses, currentUserRole, navTab, onClose, org } = ctx;
    const { help, editionLabel } = AuthViews.editionTexts;
    const groups = React.useMemo(() => helpGroups(org, help, canCourses), [org, help, canCourses]);
    const [topicId, setTopicId] = React.useState(() => helpTopicOf(groups, navTab));
    // انتهاء الجلسة والنافذة مفتوحة يُسقط مواضيع المدير، فيُعرض الأول بدل موضوع غير موجود
    const topics = groups.flatMap(g => g.topics);
    const topic = topics.find(t => t.id === topicId) || topics[0];
    const openId = topic.open || topic.tabs?.[0];
    const windowRef = React.useRef(null);
    const bodyRef = React.useRef(null);

    // التركيز يدخل النافذة ويعود إلى زرها. وعلى الهاتف يختفي بند «حسابي» الذي فتحها، فيعود إلى زر «حسابي»
    React.useEffect(() => {
        const opener = document.activeElement;
        windowRef.current?.focus({ preventScroll: true });
        return () => {
            const back = opener?.isConnected && opener !== document.body ? opener : document.querySelector('[data-account-button]');
            back?.focus({ preventScroll: true });
        };
    }, []);
    // Tab يدور داخل النافذة ولا يخرج إلى الصفحة خلفها
    const keepTabInside = (e) => {
        if (e.key !== 'Tab') return;
        const items = [...windowRef.current.querySelectorAll('button, select, a[href], [tabindex="0"]')].filter(el => el.getClientRects().length);
        const first = items[0], last = items[items.length - 1], at = document.activeElement;
        if (e.shiftKey ? (at === first || at === windowRef.current) : at === last) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
        }
    };
    const show = (id) => { setTopicId(id); if (bodyRef.current) bodyRef.current.scrollTop = 0; };

    return (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[120] flex items-center justify-center p-2 md:p-5 animate-fadeIn no-print"
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div ref={windowRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="دليل النظام" onKeyDown={keepTabInside} className="hp-win">
                <ModalHeader icon="📖" title="دليل النظام" onClose={onClose} />
                {/* على الهاتف قائمة اختيار بدل العمود */}
                <select className="hp-pick" value={topic.id} onChange={(e) => show(e.target.value)} aria-label="الموضوع">
                    {groups.map(g => (
                        <optgroup key={g.label} label={g.label}>
                            {g.topics.map(t => <option key={t.id} value={t.id}>{t.icon} {t.label}</option>)}
                        </optgroup>
                    ))}
                </select>
                <div className="hp-cols">
                    <nav className="hp-nav" aria-label="مواضيع الدليل">
                        {groups.map(g => (
                            <div key={g.label} role="group" aria-label={g.label}>
                                <div className="hp-g" aria-hidden="true">{g.label}</div>
                                {g.topics.map(t => (
                                    <button key={t.id} type="button" aria-current={t.id === topic.id ? 'true' : undefined} onClick={() => show(t.id)}>
                                        <span aria-hidden="true">{t.icon}</span> {t.label}
                                    </button>
                                ))}
                            </div>
                        ))}
                    </nav>
                    <div ref={bodyRef} className="hp-body" tabIndex={0} role="region" aria-label={topic.label}>
                        <div className="hp-top">
                            <h3><span aria-hidden="true">{topic.icon}</span> {topic.label}</h3>
                            {openId && <a href={tabHref(openId)} onClick={onClose}>افتح الشاشة ←</a>}
                        </div>
                        <p className="hp-lead">{rich(topic.lead)}</p>
                        {topic.moved && (
                            <table className="hp-moved">
                                <thead><tr><th scope="col">كان</th><th scope="col">صار</th></tr></thead>
                                <tbody>
                                    {topic.moved.map(([was, now, tab]) => (
                                        <tr key={was}>
                                            <td>{was}</td>
                                            <td>{tab ? <a href={tabHref(tab)} onClick={onClose}>{now}</a> : now}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        {topic.tasks.map(t => <Answer key={t.q} task={t} />)}
                        {topic.about && (
                            <dl className="hp-about">
                                <div><dt>إعداد</dt><dd>المهندس أسامة خليل هاشم</dd></div>
                                <div><dt>الجهة</dt><dd>{org.company}، {org.authority}</dd></div>
                                <div><dt>الإصدار</dt><dd><bdi dir="ltr">{appVersion}</bdi></dd></div>
                                <div><dt>النسخة</dt><dd><bdi dir="ltr">{editionLabel}</bdi></dd></div>
                                <div><dt>البناء</dt><dd><bdi dir="ltr">{buildLabel}</bdi></dd></div>
                            </dl>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
