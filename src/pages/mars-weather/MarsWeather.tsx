import { useEffect, useState, type CSSProperties } from 'react';
import './MarsWeather.css';

interface Range {
    av: number;
    mn: number;
    mx: number;
}

interface WindPoint {
    compass_degrees: number;
    compass_point: string;
    ct: number;
}

interface SolData {
    AT?: Range;  // atmospheric temperature, °C
    HWS?: Range; // horizontal wind speed, m/s
    PRE?: Range; // pressure, Pa
    WD?: { most_common?: WindPoint | null };
    First_UTC?: string;
    Last_UTC?: string;
    Season?: string;
}

interface WeatherResponse {
    sol_keys: string[];
    [sol: string]: unknown;
}

interface Sol {
    id: string;
    data: SolData;
}

type Unit = 'C' | 'F';

const API_KEY = import.meta.env.VITE_NASA_API_KEY;

const toUnit = (c: number, unit: Unit) => (unit === 'C' ? c : c * 1.8 + 32);
const fmt = (n: number, digits = 1) => n.toFixed(digits);

const earthDate = (iso?: string, long = false) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', long
        ? { month: 'long', day: 'numeric', year: 'numeric' }
        : { month: 'short', day: 'numeric' });
};

/** horizontal min–max bar with a marker at the average */
const RangeBar = ({ range }: { range: Range }) => {
    const span = range.mx - range.mn || 1;
    const pos = ((range.av - range.mn) / span) * 100;
    return (
        <div className='mw-range' aria-hidden='true'>
            <span className='mw-range-track'></span>
            <span className='mw-range-marker' style={{ left: `${pos}%` }}></span>
        </div>
    );
};

/** 16-point compass with an arrow pointing at the most common wind direction */
const Compass = ({ degrees }: { degrees: number | null }) => (
    <svg className='mw-compass' viewBox='0 0 100 100' aria-hidden='true'>
        <circle cx='50' cy='50' r='46' className='mw-compass-ring' />
        <circle cx='50' cy='50' r='34' className='mw-compass-ring dashed' />
        {Array.from({ length: 16 }, (_, i) => (
            <line
                key={i}
                x1='50' y1={i % 4 === 0 ? 4 : 7}
                x2='50' y2='12'
                className={i % 4 === 0 ? 'mw-tick major' : 'mw-tick'}
                transform={`rotate(${i * 22.5} 50 50)`}
            />
        ))}
        <text x='50' y='22' className='mw-compass-label'>N</text>
        <text x='80' y='53' className='mw-compass-label'>E</text>
        <text x='50' y='84' className='mw-compass-label'>S</text>
        <text x='20' y='53' className='mw-compass-label'>W</text>
        {degrees !== null && (
            <g className='mw-needle' style={{ transform: `rotate(${degrees}deg)` }}>
                <polygon points='50,14 54,50 50,46 46,50' className='mw-needle-head' />
                <polygon points='50,86 53,50 50,54 47,50' className='mw-needle-tail' />
            </g>
        )}
        <circle cx='50' cy='50' r='3' className='mw-compass-core' />
    </svg>
);

const MarsWeather = () => {
    const [sols, setSols] = useState<Sol[]>([]);
    const [selected, setSelected] = useState(0);
    const [unit, setUnit] = useState<Unit>('C');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        const load = async () => {
            try {
                const res = await fetch(
                    `https://api.nasa.gov/insight_weather/?api_key=${API_KEY}&feedtype=json&ver=1.0`,
                    { signal: controller.signal }
                );
                if (!res.ok) throw new Error('Failed to fetch Mars weather');

                const data: WeatherResponse = await res.json();
                if (!data.sol_keys?.length) throw new Error('No weather data available');

                const list = data.sol_keys.map((id) => ({ id, data: data[id] as SolData }));
                setSols(list);
                setSelected(list.length - 1); // latest sol
            } catch (err) {
                if (controller.signal.aborted) return;
                setError(err instanceof Error ? err.message : 'Something went wrong');
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        };

        load();
        return () => controller.abort();
    }, []);

    if (loading) {
        return (
            <div className='mw-page mw-status'>
                <span className='mw-status-label'>Establishing uplink to InSight</span>
                <span className='mw-loader'><span></span></span>
            </div>
        );
    }

    if (error || !sols.length) {
        return (
            <div className='mw-page mw-status'>
                <span className='mw-status-label mw-error'>Signal lost</span>
                <p className='mw-status-text'>{error ?? 'No data available'}</p>
            </div>
        );
    }

    const sol = sols[selected];
    const { AT, PRE, HWS, WD } = sol.data;
    const wind = WD?.most_common ?? null;
    const deg = unit === 'C' ? '°C' : '°F';

    return (
        <div className='mw-page'>
            {/* ── header ── */}
            <header className='mw-header'>
                <div>
                    <p className='mw-eyebrow'>// InSight Lander · Elysium Planitia</p>
                    <h1 className='mw-title'>Mars Weather</h1>
                    <p className='mw-sub'>
                        <span className='mw-sol-tag'>Sol {sol.id}</span>
                        <span>{earthDate(sol.data.Last_UTC, true)}</span>
                        {sol.data.Season && <span>Season: {sol.data.Season}</span>}
                    </p>
                </div>

                <div className='mw-header-side'>
                    <div className='mw-unit' role='group' aria-label='Temperature unit'>
                        {(['C', 'F'] as Unit[]).map((u) => (
                            <button
                                key={u}
                                type='button'
                                className={unit === u ? 'active' : ''}
                                aria-pressed={unit === u}
                                onClick={() => setUnit(u)}
                            >
                                °{u}
                            </button>
                        ))}
                    </div>
                    <span className='mw-feed'>
                        <span className='mw-feed-dot'></span>
                        Archived feed
                    </span>
                </div>
            </header>

            {/* ── main grid ── */}
            <section className='mw-grid'>
                <div className='mw-visual'>
                    <div className='mw-visual-grid' aria-hidden='true'></div>
                    <div className='mw-reticle' aria-hidden='true'>
                        <span></span>
                    </div>
                    <div className='mw-visual-readout'>
                        <span>Target // Mars</span>
                        <span>4.5° N · 135.9° E</span>
                    </div>
                    <div className='mw-visual-readout bottom'>
                        <span>Uplink: Sol {sol.id}</span>
                        <span>{earthDate(sol.data.First_UTC)} – {earthDate(sol.data.Last_UTC)}</span>
                    </div>
                </div>

                <div className='mw-stats' key={sol.id}>
                    <article className='mw-card' style={{ '--d': '0ms' } as CSSProperties}>
                        <span className='mw-card-code'>AT-01</span>
                        <h2 className='mw-card-title'>Temperature</h2>
                        {AT ? (
                            <>
                                <p className='mw-value'>
                                    {fmt(toUnit(AT.av, unit))}<span>{deg} avg</span>
                                </p>
                                <RangeBar range={AT} />
                                <p className='mw-minmax'>
                                    <span>Low {fmt(toUnit(AT.mn, unit))}{deg}</span>
                                    <span>High {fmt(toUnit(AT.mx, unit))}{deg}</span>
                                </p>
                            </>
                        ) : <p className='mw-nodata'>No data</p>}
                    </article>

                    <article className='mw-card' style={{ '--d': '80ms' } as CSSProperties}>
                        <span className='mw-card-code'>PRE-02</span>
                        <h2 className='mw-card-title'>Pressure</h2>
                        {PRE ? (
                            <>
                                <p className='mw-value'>
                                    {fmt(PRE.av, 1)}<span>Pa avg</span>
                                </p>
                                <RangeBar range={PRE} />
                                <p className='mw-minmax'>
                                    <span>Low {fmt(PRE.mn, 1)}</span>
                                    <span>High {fmt(PRE.mx, 1)}</span>
                                </p>
                            </>
                        ) : <p className='mw-nodata'>No data</p>}
                    </article>

                    <article className='mw-card mw-card-wind' style={{ '--d': '160ms' } as CSSProperties}>
                        <span className='mw-card-code'>WD-03</span>
                        <h2 className='mw-card-title'>Wind</h2>
                        <div className='mw-wind'>
                            <Compass degrees={wind ? wind.compass_degrees : null} />
                            <div className='mw-wind-info'>
                                <p className='mw-value small'>
                                    {wind ? wind.compass_point : '—'}
                                    <span>{wind ? `${wind.compass_degrees}°` : 'no direction data'}</span>
                                </p>
                                <p className='mw-minmax column'>
                                    <span>Avg speed {HWS ? `${fmt(HWS.av)} m/s` : '—'}</span>
                                    <span>Gusts to {HWS ? `${fmt(HWS.mx)} m/s` : '—'}</span>
                                </p>
                            </div>
                        </div>
                    </article>
                </div>
            </section>

            {/* ── sol history ── */}
            <section className='mw-history' aria-label='Recent sols'>
                <div className='mw-history-head'>
                    <span className='mw-history-label'>7-Sol Log</span>
                    <span className='mw-history-rule'></span>
                </div>
                <div className='mw-sols'>
                    {sols.map((s, i) => (
                        <button
                            key={s.id}
                            type='button'
                            className={`mw-sol ${i === selected ? 'active' : ''}`}
                            aria-pressed={i === selected}
                            onClick={() => setSelected(i)}
                        >
                            <span className='mw-sol-id'>Sol {s.id}</span>
                            <span className='mw-sol-date'>{earthDate(s.data.Last_UTC)}</span>
                            <span className='mw-sol-temps'>
                                <span className='hi'>
                                    {s.data.AT ? `${fmt(toUnit(s.data.AT.mx, unit), 0)}°` : '—'}
                                </span>
                                <span className='lo'>
                                    {s.data.AT ? `${fmt(toUnit(s.data.AT.mn, unit), 0)}°` : '—'}
                                </span>
                            </span>
                        </button>
                    ))}
                </div>
            </section>
        </div>
    );
};

export default MarsWeather;
