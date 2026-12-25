import { useEffect, useRef } from 'react';
import { hasLatinLetters } from '../core/arabic';
import { isModalOpen } from './SearchBox';

// Esc خطوة في كل ضغطة: القائمة أو النافذة (تتولاه بنفسها)، ثم ما تقرره الشاشة في step.
// في طور الالتقاط ليسبق مسح البحث. step ترجع true إن أخذت خطوة
export const useEscapeSteps = (step) => {
    const stepRef = useRef(step);
    stepRef.current = step;
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isModalOpen()) return;
            const el = document.activeElement;
            // اختيار السبب المفتوح في صف يغلق نفسه
            if (el?.closest('[data-picking]')) return;
            // صندوق البحث الرئيسي يعود إليه التركيز بعد كل نقرة فلا يوقف Esc، إلا بحروف لاتينية: Esc يخفي اقتراحها
            const inSearch = !!el && el.matches('[data-main-search]') && !hasLatinLetters(el.value);
            if (el && !inSearch && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
            if (stepRef.current()) e.preventDefault();
        };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, []);
};
