import { NavLink, Outlet, useLocation } from "react-router-dom";
import "./DONKI.css";
import { useRef, useEffect, useState, type CSSProperties } from "react";
import { FaAnglesUp } from "react-icons/fa6";
import { GiAlienSkull } from "react-icons/gi";
import ScrambleText from "../home/ScrambleText";

const CHANNELS = [
    { to: "cme", code: "CME", label: "Coronal Mass Ejection" },
    { to: "gst", code: "GST", label: "Geomagnetic Storm" },
    { to: "hss", code: "HSS", label: "High Speed Stream" },
    { to: "flr", code: "FLR", label: "Solar Flare" },
    { to: "mpc", code: "MPC", label: "Magnetopause Crossing" },
    { to: "notifications", code: "NTF", label: "Notifications" },
    { to: "rbe", code: "RBE", label: "Radiation Belt Enhancement" },
    { to: "sep", code: "SEP", label: "Solar Energetic Particle" },
    { to: "wsaes", code: "WSA", label: "WSA-Enlil Simulation" },
];

const DONKI = () => {
    const location = useLocation();
    const containerRef = useRef<HTMLDivElement>(null);
    const windowRef = useRef<HTMLDivElement>(null);
    const [showTop, setShowTop] = useState(false);

    const atIndex = /\/donki\/?$/.test(location.pathname);

    // on small screens the window sits below the menu: bring it into view when a channel opens
    useEffect(() => {
        if (atIndex || window.innerWidth > 900) return;
        const t = setTimeout(() => {
            windowRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 150);
        return () => clearTimeout(t);
    }, [location.pathname, atIndex]);

    const scrollToTop = () => {
        containerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div
            className="donki-container"
            ref={containerRef}
            onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 300)}
        >
            <aside className="donki-left-side">
                <div className="donki-text">
                    <p className="donki-eyebrow">// Space Weather Database</p>
                    <h1 className="donki-title">DONKI</h1>
                    <p className="donki-sub">[ Database Of Notifications, Knowledge, Information ]</p>
                </div>

                <nav className="donki-links-container" aria-label="DONKI channels">
                    <div className="donki-links-head">
                        <span>Data Channels</span>
                        <span className="donki-links-count">{CHANNELS.length.toString().padStart(2, "0")}</span>
                    </div>
                    {CHANNELS.map((c, i) => (
                        <NavLink
                            key={c.to}
                            to={c.to}
                            className="donki-link"
                            style={{ "--i": i } as CSSProperties}
                        >
                            <span className="donki-link-label">
                                <ScrambleText text={c.label} />
                            </span>
                            <span className="donki-link-code">{c.code}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="left-side-deco">
                    <img src="/Images/barcode.png" alt="" />
                    <span className="deco-caption">
                        CCMC // NASA GSFC
                        <br />
                        Feed: DONKI-API
                    </span>
                </div>
            </aside>

            <section className="donki-right-side" ref={windowRef}>
                <div className="donki-content">
                    {atIndex ? (
                        <div className="donki-rs-wrapper donki-standby">
                            <div className="donki-title2-container">
                                <h2>Standby</h2>
                                <GiAlienSkull color="black" size={26} />
                            </div>
                            <div className="donki-rs-content">
                                <div className="standby-body">
                                    <span className="standby-ring" aria-hidden="true">
                                        <GiAlienSkull size={42} />
                                    </span>
                                    <p className="standby-title">No channel open</p>
                                    <p className="standby-text">
                                        Select a data channel to open a transmission window.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <Outlet />
                    )}
                </div>
            </section>

            <button
                type="button"
                className={`back-to-top ${showTop ? "show" : ""}`}
                onClick={scrollToTop}
                aria-label="Back to top"
            >
                <FaAnglesUp />
            </button>
        </div>
    );
};

export default DONKI;
