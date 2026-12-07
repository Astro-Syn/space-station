import { useCallback, useEffect, useState } from 'react';
import './APOD.css';

interface APODData {
    title: string;
    date: string;
    explanation: string;
    url: string;
    hdurl?: string;
    media_type: 'image' | 'video' | 'other';
    thumbnail_url?: string;
    copyright?: string;
}

const API_KEY = import.meta.env.VITE_NASA_API_KEY;
const CACHE_KEY = 'apod_last_good';
const TIMEOUT_MS = 15000;        // NASA's APOD service is often slow; 5s was cutting it off
const RETRY_DELAYS = [0, 2500, 6000];

class HttpError extends Error {
    status: number;
    constructor(status: number) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

const sleep = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, ms);
        signal.addEventListener('abort', () => {
            clearTimeout(t);
            reject(new DOMException('Aborted', 'AbortError'));
        }, { once: true });
    });

/** today's date as APOD sees it (US Eastern), YYYY-MM-DD */
const apodToday = () =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

const shiftDate = (iso: string, days: number) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};

const readCache = (): APODData | null => {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? (JSON.parse(raw) as APODData) : null;
    } catch {
        return null;
    }
};

/** one request with its own timeout, also cancelled if the page unmounts */
const requestAPOD = async (date: string | null, signal: AbortSignal): Promise<APODData> => {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
    const onAbort = () => timeout.abort();
    signal.addEventListener('abort', onAbort);

    try {
        const params = new URLSearchParams({ api_key: API_KEY, thumbs: 'true' });
        if (date) params.set('date', date);
        const res = await fetch(`https://api.nasa.gov/planetary/apod?${params}`, {
            signal: timeout.signal,
        });
        if (!res.ok) throw new HttpError(res.status);
        return (await res.json()) as APODData;
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
    }
};

/**
 * Get today's APOD, retrying the temporary failures NASA's service is prone to
 * (503s, timeouts, dropped connections). If today's entry isn't published yet
 * (400/404 just after midnight), fall back to yesterday's.
 */
const fetchAPOD = async (signal: AbortSignal): Promise<APODData> => {
    let lastError: unknown;
    let date: string | null = null;

    for (const delay of RETRY_DELAYS) {
        if (delay) await sleep(delay, signal);
        try {
            return await requestAPOD(date, signal);
        } catch (err) {
            if (signal.aborted) throw err;
            lastError = err;

            if (err instanceof HttpError) {
                if ((err.status === 400 || err.status === 404) && date === null) {
                    date = shiftDate(apodToday(), -1); // today's not posted yet
                    continue;
                }
                if (err.status === 403) throw err;     // bad or missing API key: retrying won't help
                if (err.status === 429) throw err;     // rate limited: retrying makes it worse
            }
            // 5xx, timeouts and network errors fall through to the next retry
        }
    }
    throw lastError;
};

const describe = (err: unknown) => {
    if (err instanceof HttpError) {
        if (err.status === 403) return 'The NASA API key was rejected. Check VITE_NASA_API_KEY in your .env file.';
        if (err.status === 429) return 'Too many requests to NASA for now. Try again in a little while.';
        if (err.status >= 500) return "NASA's Photo of the Day service isn't responding right now.";
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
        return "NASA's Photo of the Day service took too long to respond.";
    }
    return 'Could not reach NASA. Check your connection.';
};

const embedUrl = (url: string) => /youtube\.com|youtu\.be|vimeo\.com/.test(url);

const APOD = () => {
    // if today's photo was already saved, show it straight away without calling NASA
    const [todayCached] = useState(() => {
        const cached = readCache();
        return cached && cached.date === apodToday() ? cached : null;
    });
    const [data, setData] = useState<APODData | null>(todayCached);
    const [stale, setStale] = useState(false); // showing a saved photo because NASA failed
    const [loading, setLoading] = useState(!todayCached);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [loadingText, setLoadingText] = useState('Looking for photo');

    const retry = useCallback(() => {
        setLoading(true);
        setError(null);
        setAttempt((n) => n + 1);
    }, []);

    useEffect(() => {
        if (attempt === 0 && todayCached) return;

        const controller = new AbortController();
        const cached = readCache();

        fetchAPOD(controller.signal)
            .then((json) => {
                setData(json);
                setStale(false);
                try {
                    localStorage.setItem(CACHE_KEY, JSON.stringify(json));
                } catch {
                    /* storage full or blocked: not important */
                }
            })
            .catch((err) => {
                if (controller.signal.aborted) return;
                console.error('APOD fetch failed:', err);
                setError(describe(err));
                if (cached) {
                    setData(cached); // show the last good photo instead of a blank page
                    setStale(true);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [attempt, todayCached]);

    useEffect(() => {
        if (!loading) return;
        let i = 0;
        const interval = setInterval(() => {
            i = (i + 1) % 4;
            setLoadingText('Looking for photo' + '.'.repeat(i));
        }, 400);
        return () => clearInterval(interval);
    }, [loading]);

    if (loading) {
        return (
            <div className="apod-loading">
                <p>{loadingText}</p>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="apod-status">
                <p className="apod-status-label">Signal lost</p>
                <p className="apod-status-text">{error}</p>
                <button type="button" className="apod-retry" onClick={retry}>
                    Retry transmission
                </button>
            </div>
        );
    }

    const isVideo = data.media_type === 'video';
    const thumb = data.media_type === 'image' ? data.url : data.thumbnail_url;

    return (
        <div className="APOD-container">
            {stale && (
                <div className="apod-banner" role="status">
                    <span>
                        {error} Showing the last photo received ({data.date}).
                    </span>
                    <button type="button" className="apod-retry small" onClick={retry}>
                        Retry
                    </button>
                </div>
            )}

            <div className="info-container">
                <div className="date-title">
                    <h2>{data.title}</h2>
                    <p>{data.date}</p>
                </div>
            </div>

            <div className="media-container">
                <div className="explain-container">
                    <p>{data.explanation}</p>
                    {data.copyright && <p className="apod-credit">© {data.copyright.trim()}</p>}
                </div>

                {isVideo && embedUrl(data.url) ? (
                    <iframe
                        className="APOD-video"
                        src={data.url}
                        title={data.title}
                        allow="encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                    />
                ) : isVideo && /\.(mp4|webm|mov)(\?|$)/i.test(data.url) ? (
                    <video className="APOD-video" src={data.url} controls playsInline />
                ) : (
                    <div className="img-wrapper">
                        <div className="img-header-container">
                            <h2>{isVideo ? 'Video' : 'Photo'}</h2>
                        </div>

                        <div className="img-container">
                            {thumb ? (
                                <a href={data.hdurl || data.url} target="_blank" rel="noreferrer">
                                    <img className="APOD-img" src={thumb} alt={data.title} />
                                </a>
                            ) : (
                                <a className="apod-open" href={data.url} target="_blank" rel="noreferrer">
                                    Open today's media on NASA ↗
                                </a>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default APOD;
