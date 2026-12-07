import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import './NASAImgs.css';

type MediaType = 'image' | 'video';
type Filter = 'all' | MediaType;

interface NasaItem {
    nasa_id: string;
    title: string;
    description: string;
    media_type: MediaType;
    center?: string;
    date?: string;
    thumb: string;  // small preview for the grid
    large: string;  // bigger image for the viewer
    assets?: string; // collection.json (lists a video's mp4 files)
}

interface ApiLink {
    href: string;
    rel: string;
}

interface ApiItem {
    href?: string;
    data?: {
        nasa_id: string;
        title?: string;
        description?: string;
        media_type: MediaType;
        center?: string;
        date_created?: string;
    }[];
    links?: ApiLink[];
}

const PAGE_SIZE = 24;
const QUICK_TAGS = ['Mars', 'Nebula', 'Apollo', 'Saturn', 'Hubble', 'Earth'];
const FILTERS: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'image', label: 'Images' },
    { id: 'video', label: 'Video' },
];

const https = (url = '') => url.replace(/^http:/, 'https:');
const year = (iso?: string) => (iso ? new Date(iso).getFullYear() : '—');

const toItem = (raw: ApiItem): NasaItem | null => {
    const data = raw.data?.[0];
    if (!data) return null;
    const links = raw.links ?? [];
    const thumb = links.find((l) => l.rel === 'preview')?.href ?? links[0]?.href;
    if (!thumb) return null;
    const large = links.find((l) => l.href.includes('~medium.jpg') || l.href.includes('~large.jpg'))?.href ?? thumb;

    return {
        nasa_id: data.nasa_id,
        title: data.title || 'Untitled',
        description: data.description || 'No description available.',
        media_type: data.media_type,
        center: data.center,
        date: data.date_created,
        thumb: https(thumb),
        large: https(large),
        assets: raw.href ? https(raw.href) : undefined,
    };
};

/* ─────────────── draggable retro viewer window ─────────────── */

interface ViewerProps {
    item: NasaItem;
    index: number;
    total: number;
    onClose: () => void;
    onStep: (dir: -1 | 1) => void;
}

const Viewer = ({ item, index, total, onClose, onStep }: ViewerProps) => {
    const winRef = useRef<HTMLDivElement>(null);
    const drag = useRef<{ dx: number; dy: number } | null>(null);
    const [pos, setPos] = useState<{ x: number; y: number } | null>(null); // null = centered
    const [shaded, setShaded] = useState(false);  // "minimize" rolls the window up to its title bar
    const [maxed, setMaxed] = useState(false);
    const [video, setVideo] = useState<{ id: string; src: string | null } | null>(null);

    // videos: look up an mp4 from the item's asset list
    useEffect(() => {
        if (item.media_type !== 'video' || !item.assets) return;
        let cancelled = false;
        fetch(item.assets)
            .then((r) => r.json())
            .then((files: string[]) => {
                const pick = ['~medium.mp4', '~mobile.mp4', '~small.mp4', '~orig.mp4']
                    .map((s) => files.find((f) => f.endsWith(s)))
                    .find(Boolean);
                if (!cancelled) setVideo({ id: item.nasa_id, src: pick ? https(pick) : null });
            })
            .catch(() => !cancelled && setVideo({ id: item.nasa_id, src: null }));
        return () => {
            cancelled = true;
        };
    }, [item]);

    const videoState = video?.id === item.nasa_id ? video : null;

    // keyboard: Esc closes, arrows step through results
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowLeft') onStep(-1);
            if (e.key === 'ArrowRight') onStep(1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, onStep]);

    const onPointerDown = (e: PointerEvent) => {
        if (maxed || window.innerWidth < 700 || (e.target as HTMLElement).closest('button')) return;
        const rect = winRef.current!.getBoundingClientRect();
        drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
        if (!drag.current || !winRef.current) return;
        const { width } = winRef.current.getBoundingClientRect();
        // keep at least the title bar on screen
        const x = Math.min(Math.max(e.clientX - drag.current.dx, 8 - width + 120), window.innerWidth - 120);
        const y = Math.min(Math.max(e.clientY - drag.current.dy, 8), window.innerHeight - 48);
        setPos({ x, y });
    };

    const onPointerUp = () => {
        drag.current = null;
    };

    const style: CSSProperties | undefined =
        pos && !maxed ? { left: pos.x, top: pos.y, transform: 'none' } : undefined;

    return createPortal(
        <div className='nv-overlay' onMouseDown={onClose}>
            <div
                ref={winRef}
                className={`nv-window ${shaded ? 'shaded' : ''} ${maxed ? 'maxed' : ''}`}
                style={style}
                role='dialog'
                aria-modal='true'
                aria-label={item.title}
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div
                    className='nv-titlebar'
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onDoubleClick={() => setMaxed(!maxed)}
                >
                    <span className='nv-titlebar-icon' aria-hidden='true'></span>
                    <span className='nv-titlebar-text'>
                        <span className='nv-exe'>{item.media_type === 'video' ? 'PLAYER.EXE' : 'VIEWER.EXE'}</span>
                        {item.title}
                    </span>
                    <div className='nv-controls'>
                        <button type='button' aria-label={shaded ? 'Restore' : 'Minimize'} onClick={() => setShaded(!shaded)}>
                            <span className='ico-min'></span>
                        </button>
                        <button type='button' aria-label={maxed ? 'Restore size' : 'Maximize'} onClick={() => setMaxed(!maxed)}>
                            <span className={maxed ? 'ico-restore' : 'ico-max'}></span>
                        </button>
                        <button type='button' className='nv-close' aria-label='Close' onClick={onClose}>
                            <span className='ico-close'></span>
                        </button>
                    </div>
                </div>

                <div className='nv-body'>
                    <div className='nv-media'>
                        {item.media_type === 'video' ? (
                            videoState?.src ? (
                                <video key={videoState.src} src={videoState.src} poster={item.large} controls playsInline />
                            ) : (
                                <div className='nv-media-status'>
                                    <img src={item.large} alt='' />
                                    <span>{videoState ? 'Video file unavailable' : 'Buffering stream…'}</span>
                                </div>
                            )
                        ) : (
                            <img key={item.large} src={item.large} alt={item.title} />
                        )}
                    </div>

                    <div className='nv-info'>
                        <dl className='nv-meta'>
                            <div><dt>Center</dt><dd>{item.center ?? '—'}</dd></div>
                            <div><dt>Year</dt><dd>{year(item.date)}</dd></div>
                            <div><dt>Type</dt><dd>{item.media_type}</dd></div>
                            <div className='wide'><dt>NASA ID</dt><dd title={item.nasa_id}>{item.nasa_id}</dd></div>
                        </dl>
                        <p className='nv-desc'>{item.description}</p>
                    </div>
                </div>

                <div className='nv-statusbar'>
                    <button type='button' onClick={() => onStep(-1)} aria-label='Previous item'>◀ Prev</button>
                    <span>{index + 1} / {total}</span>
                    <button type='button' onClick={() => onStep(1)} aria-label='Next item'>Next ▶</button>
                </div>
            </div>
        </div>,
        document.body
    );
};

/* ─────────────── page ─────────────── */

const NASAImgs = () => {
    const [query, setQuery] = useState('mars');
    const [lastQuery, setLastQuery] = useState('mars');
    const [filter, setFilter] = useState<Filter>('all');
    const [items, setItems] = useState<NasaItem[]>([]);
    const [hits, setHits] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [active, setActive] = useState<number | null>(null);
    const requestId = useRef(0);

    const search = useCallback(async (q: string, f: Filter) => {
        const term = q.trim();
        if (!term) return;
        const id = ++requestId.current;
        setLoading(true);
        setError(null);
        setLastQuery(term);

        try {
            const type = f === 'all' ? 'image,video' : f;
            const res = await fetch(
                `https://images-api.nasa.gov/search?q=${encodeURIComponent(term)}&media_type=${type}`
            );
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (id !== requestId.current) return; // a newer search started

            const list = (data.collection.items as ApiItem[])
                .map(toItem)
                .filter((x): x is NasaItem => x !== null)
                .slice(0, PAGE_SIZE);

            setItems(list);
            setHits(data.collection.metadata?.total_hits ?? list.length);
        } catch {
            if (id === requestId.current) setError('Transmission failed. Could not reach the NASA archive.');
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        search('mars', 'all');
    }, [search]);

    const pickFilter = (f: Filter) => {
        setFilter(f);
        search(lastQuery, f);
    };

    const pickTag = (tag: string) => {
        setQuery(tag);
        search(tag, filter);
    };

    const close = useCallback(() => setActive(null), []);
    const step = useCallback(
        (dir: -1 | 1) => setActive((i) => (i === null ? i : (i + dir + items.length) % items.length)),
        [items.length]
    );

    return (
        <div className='nv-page'>
            <header className='nv-header'>
                <div className='nv-heading'>
                    <p className='nv-eyebrow'>// NASA Image &amp; Video Library</p>
                    <h1 className='nv-title'>Media Archive</h1>
                </div>

                <form
                    className='nv-search'
                    role='search'
                    onSubmit={(e) => {
                        e.preventDefault();
                        search(query, filter);
                    }}
                >
                    <label className='nv-input'>
                        <span className='nv-prompt' aria-hidden='true'>&gt;_</span>
                        <input
                            type='search'
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder='Search the archive…'
                            aria-label='Search NASA media'
                        />
                    </label>
                    <button type='submit' className='nv-search-btn'>Search</button>
                </form>
            </header>

            <div className='nv-toolbar'>
                <div className='nv-filters' role='group' aria-label='Media type'>
                    {FILTERS.map((f) => (
                        <button
                            key={f.id}
                            type='button'
                            className={filter === f.id ? 'active' : ''}
                            aria-pressed={filter === f.id}
                            onClick={() => pickFilter(f.id)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                <div className='nv-tags'>
                    {QUICK_TAGS.map((t) => (
                        <button key={t} type='button' className='nv-tag' onClick={() => pickTag(t)}>
                            #{t}
                        </button>
                    ))}
                </div>

                <span className='nv-count' aria-live='polite'>
                    {loading
                        ? 'Scanning…'
                        : hits !== null && `${hits.toLocaleString()} records · “${lastQuery}”`}
                </span>
            </div>

            <section className='nv-grid' aria-busy={loading}>
                {loading &&
                    Array.from({ length: 8 }, (_, i) => <div key={i} className='nv-skeleton' />)}

                {!loading && error && <p className='nv-empty'>{error}</p>}

                {!loading && !error && items.length === 0 && (
                    <p className='nv-empty'>No records found for “{lastQuery}”. Try another search.</p>
                )}

                {!loading &&
                    items.map((item, i) => (
                        <button
                            key={item.nasa_id}
                            type='button'
                            className='nv-card'
                            style={{ '--i': i } as CSSProperties}
                            onClick={() => setActive(i)}
                        >
                            <span className='nv-thumb'>
                                <img src={item.thumb} alt='' loading='lazy' />
                                {item.media_type === 'video' && (
                                    <span className='nv-play' aria-hidden='true'></span>
                                )}
                            </span>
                            <span className='nv-card-info'>
                                <span className='nv-card-meta'>
                                    <span className={`nv-badge ${item.media_type}`}>{item.media_type}</span>
                                    <span>{item.center ?? 'NASA'} · {year(item.date)}</span>
                                </span>
                                <span className='nv-card-title'>{item.title}</span>
                            </span>
                        </button>
                    ))}
            </section>

            {active !== null && items[active] && (
                <Viewer
                    item={items[active]}
                    index={active}
                    total={items.length}
                    onClose={close}
                    onStep={step}
                />
            )}
        </div>
    );
};

export default NASAImgs;
