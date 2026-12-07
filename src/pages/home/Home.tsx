import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import './Home.css';
import ScrambleText from './ScrambleText';
import { GiAlienSkull } from 'react-icons/gi';
import { useState, useEffect, useRef, type CSSProperties } from 'react';

const NAV_LINKS = [
    { to: '/', label: 'Home', end: true },
    { to: '/apod', label: 'Photo of the Day' },
    { to: '/marsWeather', label: 'Mars Weather' },
    { to: '/nasaimgs', label: 'Images & Video' },
    { to: '/donki', label: 'DONKI' },
];

const Home = () => {
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const navRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (!menuOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        };
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setMenuOpen(false);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, [menuOpen]);

    const closeMenu = () => setMenuOpen(false);

    // Features panel: opens on hover (mouse) or tap (touch)
    const [featuresOpen, setFeaturesOpen] = useState(false);
    const featuresRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (!featuresOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (featuresRef.current && !featuresRef.current.contains(event.target as Node)) {
                setFeaturesOpen(false);
            }
        };
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setFeaturesOpen(false);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, [featuresOpen]);

    return (
        <div className='home-container'>
            <div className='home-wrapper'>

                <nav className={`hud-nav ${menuOpen ? 'menu-open' : ''}`} ref={navRef}>
                    <Link to='/' className='nav-brand' onClick={closeMenu}>
                        <GiAlienSkull className='brand-mark' aria-hidden='true' />
                        <span className='brand-text'>
                            <span className='brand-name'>Space Station</span>
                            
                        </span>
                    </Link>

                    <div className='nav-links' id='nav-links'>
                        {NAV_LINKS.map((link, i) => (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                end={link.end}
                                className='nav-link'
                                onClick={closeMenu}
                                style={{ '--i': i } as CSSProperties}
                            >
                                <span className='nav-label'><ScrambleText text={link.label} /></span>
                            </NavLink>
                        ))}
                    </div>


                    <button
                        type='button'
                        className={`nav-toggle ${menuOpen ? 'open' : ''}`}
                        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={menuOpen}
                        aria-controls='nav-links'
                        onClick={() => setMenuOpen(!menuOpen)}
                    >
                        <span></span>
                        <span></span>
                        <span></span>
                    </button>
                </nav>

                {location.pathname === '/' && (
                    <main className='home-main'>
                        <section className='hero'>
                            <div className='hero-copy'>

                                <h1 className='title-wrapper'>
                                    <span className='title-text1'>Space</span>
                                    <span className='title-text2'>Station</span>
                                </h1>

                                <p className='hero-desc'>
                                    Explore the universe through NASA's public data: astronomical
                                    imagery, planetary weather and live space-weather events,
                                    gathered into one command deck.
                                </p>

                                <div className='hero-actions'>
                                    <Link to='/apod' className='btn btn-primary'>
                                        Launch Today's Photo
                                    </Link>
                                    <Link to='/marsWeather' className='btn btn-ghost'>
                                        Mars Weather
                                    </Link>
                                </div>
                            </div>

                            <div className='hero-hud' aria-hidden='true'>
                                <span className='hud-ring hud-ring-outer'></span>
                                <span className='hud-ring hud-ring-dash'></span>
                                <span className='hud-ring hud-ring-inner'></span>
                                <span className='hud-cross'></span>
                                <span className='hud-core'></span>
                                <span className='hud-label hud-label-tl'>ORBIT // LEO-408KM</span>
                                <span className='hud-label hud-label-br'>TRACKING: ACTIVE</span>
                            </div>

                            <div className='home-side-text-wrapper' aria-hidden='true'>
                                <p className='cyber-line'>Initiating Combat Mode__ <span></span></p>
                                <p className='cyber-line'>System Redefined <span></span></p>
                            </div>
                        </section>

                        <section
                            className={`features ${featuresOpen ? 'open' : ''}`}
                            aria-label='Features'
                            ref={featuresRef}
                        >
                            <div className='features-head'>
                                <button
                                    type='button'
                                    className='desc-banner'
                                    aria-expanded={featuresOpen}
                                    aria-controls='features-panel'
                                    onClick={() => setFeaturesOpen(!featuresOpen)}
                                >
                                    Features
                                    <span className='banner-plus' aria-hidden='true'>+</span>
                                </button>
                                <span className='features-rule'></span>
                            </div>

                            <div className='features-popup' id='features-panel'>
                                <div className='features-panel'>
                                    <div className='mini-orbit' aria-hidden='true'>
                                        <span className='mini-ring mini-ring-outer'></span>
                                        <span className='mini-ring mini-ring-dash'></span>
                                        <span className='mini-ring mini-ring-inner'></span>
                                        <span className='mini-cross'></span>
                                        <span className='mini-core'></span>
                                    </div>

                                    <span className='panel-tag'>// Mission Brief</span>
                                    <p className='features-text'>
                                        This website leverages the power of NASA’s public APIs to deliver an engaging and educational exploration of space. It offers a curated collection of pages featuring astronomical imagery, planetary data, and insights into ongoing space missions. Visitors can navigate through a variety of interactive and visually compelling content designed to inspire curiosity about the universe.
                                    </p>
                                </div>
                            </div>
                        </section>

                        <footer className='home-footer'>
                            <div className='barcode-creds'>
                                <img className='barcode-png' src='/Images/barcode.png' alt='' />
                                <a
                                    className='credits'
                                    href='https://github.com/Astro-Syn'
                                    target='_blank'
                                    rel='noreferrer'
                                >
                                    Github: Astro-Syn
                                </a>
                            </div>
                            <span className='footer-coords' aria-hidden='true'>
                                LAT 28.5729° N // LON 80.6490° W
                            </span>
                        </footer>
                    </main>
                )}

                <Outlet />
            </div>
        </div>
    );
};

export default Home;
