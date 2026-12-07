import { useEffect, useRef, useState } from 'react';

const GLYPHS = '▓▒░█<>/\\_#%01';
const DURATION = 320; 
const FRAME = 30;     


const ScrambleText = ({ text }: { text: string }) => {
    const [display, setDisplay] = useState(text);
    const [running, setRunning] = useState(false);
    const ref = useRef<HTMLSpanElement>(null);

    useEffect(() => {
       
        const host = ref.current?.closest<HTMLElement>('a, button') ?? ref.current?.parentElement;
        if (!host) return;
        let timer: number | undefined;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        const run = () => {
            if (reduceMotion.matches) return;
            window.clearInterval(timer);
            const start = performance.now();
            setRunning(true);

            timer = window.setInterval(() => {
                const progress = (performance.now() - start) / DURATION;

                if (progress >= 1) {
                    window.clearInterval(timer);
                    setDisplay(text);
                    setRunning(false);
                    return;
                }

                
                setDisplay(
                    text
                        .split('')
                        .map((char, i) => {
                            if (char === ' ') return ' ';
                            if (i / text.length < progress * 1.15 - 0.15) return char;
                            return Math.random() < 0.35
                                ? ' '
                                : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
                        })
                        .join('')
                );
            }, FRAME);
        };

        host.addEventListener('mouseenter', run);
        host.addEventListener('focus', run);

        return () => {
            window.clearInterval(timer);
            host.removeEventListener('mouseenter', run);
            host.removeEventListener('focus', run);
        };
    }, [text]);

    return (
        <span ref={ref} className={`scramble ${running ? 'is-glitching' : ''}`}>
            <span className='scramble-sizer'>{text}</span>
            <span className='scramble-live' aria-hidden='true'>{display}</span>
        </span>
    );
};

export default ScrambleText;
