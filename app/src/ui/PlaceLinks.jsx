import React from 'react';

const PLACES = {
    file: ['🧑‍💼', 'الملف'],
    daily: ['🕒', 'الموقف'],
    water: ['💧', 'الماء'],
    safety: ['🦺', 'السلامة'],
};

// روابط الانتقال إلى المنتسب في تبويب آخر، تحت اسمه
export const PlaceLinks = ({ places, emp, openEmployeeIn }) => (
    <span className="dy-links">
        {places.map(place => (
            <button key={place} type="button" onClick={() => openEmployeeIn(place, emp)}>
                <span aria-hidden="true">{PLACES[place][0]}</span> <span className="dy-ul">{PLACES[place][1]}</span>
            </button>
        ))}
    </span>
);
