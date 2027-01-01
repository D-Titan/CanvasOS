window.CanvasApps['Browser'] = `
const { useState, useEffect, useMemo } = React;

const DEFAULT_BOOKMARKS = [
    { id: 'wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', color: 'accent', icon: 'book' },
    { id: 'archive', name: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/', color: 'cyan', icon: 'code' },
    { id: 'google', name: 'Google', url: 'https://www.google.com/search?igu=1', color: 'green', icon: 'search' },
    { id: 'signal', name: 'MIDI Studio', url: 'https://signalmidi.app/edit', color: 'magenta', icon: 'music' },
    { id: 'tools', name: 'Dev Tools', url: 'https://onecompiler.com/tools', color: 'yellow', icon: 'tool' }
];

const ENGINES = {
    wiki: { label: 'Wiki', build: (q) => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(q) },
    google: { label: 'Google', build: (q) => 'https://www.google.com/search?igu=1&q=' + encodeURIComponent(q) }
};

const Glyph = ({ name, className = 'w-4 h-4' }) => {
    const map = {
        book: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15z"/>,
        code: <><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></>,
        search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
        music: <><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></>,
        tool: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>,
        globe: <><circle cx="12" cy="12" r="9.5"/><path d="M12 2.5a14 14 0 0 0 0 19 14 14 0 0 0 0-19M2.5 12h19"/></>,
        home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></>,
        back: <path d="m15 18-6-6 6-6"/>,
        fwd: <path d="m9 18 6-6-6-6"/>,
        reload: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><polyline points="21 3 21 8 16 8"/></>,
        ext: <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></>,
        copy: <><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></>,
        plus: <path d="M12 5v14M5 12h14"/>,
        x: <path d="M18 6 6 18M6 6l12 12"/>
    };
    return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{map[name] || map.globe}</svg>;
};

const TINT = {
    accent: 'app-tint-blue',
    cyan: 'app-tint-cyan',
    green: 'app-tint-green',
    magenta: 'app-tint-magenta',
    yellow: 'app-tint-yellow'
};

const BrowserApp = ({ data, onUpdate }) => {
    const [history, setHistory] = useState((data && data.url) ? [data.url] : []);
    const [hIdx, setHIdx] = useState((data && data.url) ? 0 : -1);
    const [reloadKey, setReloadKey] = useState(0);
    const [inputVal, setInputVal] = useState((data && data.url) ? data.url : '');
    const [engine, setEngine] = useState('wiki');
    const [showAdd, setShowAdd] = useState(false);
    const [newName, setNewName] = useState('');
    const [newUrl, setNewUrl] = useState('');
    const [bookmarks, setBookmarks] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('canvasos-bookmarks') || 'null');
            return Array.isArray(saved) && saved.length ? saved : DEFAULT_BOOKMARKS;
        } catch (e) { return DEFAULT_BOOKMARKS; }
    });
    const [recents, setRecents] = useState(() => {
        try { return JSON.parse(localStorage.getItem('canvasos-browser-recents') || '[]'); } catch (e) { return []; }
    });

    const currentUrl = hIdx >= 0 ? (history[hIdx] || '') : '';

    useEffect(() => {
        setInputVal(currentUrl);
    }, [currentUrl]);

    const saveBookmarks = (list) => {
        setBookmarks(list);
        try { localStorage.setItem('canvasos-bookmarks', JSON.stringify(list)); } catch (e) {}
    };

    const greeting = useMemo(() => {
        const h = new Date().getHours();
        if (h < 12) return 'Good morning';
        if (h < 17) return 'Good afternoon';
        return 'Good evening';
    }, []);

    // Smart URL processor (fixes YouTube ?list= query bug!)
    const processQuery = (raw) => {
        const q = String(raw || '').trim();
        if (!q) return '';

        const ytVideoRe = /(?:youtube\\.com\\/(?:[^\\/]+\\/.+\\/|(?:v|e(?:mbed)?)\\/|.*[?&]v=)|youtu\\.be\\/)([^"&?\\/\\s]{11})/i;
        const ytListRe = /[?&]list=([a-zA-Z0-9_-]+)/i;
        const vm = q.match(ytVideoRe);
        const lm = q.match(ytListRe);

        if (vm && vm[1]) {
            let embed = 'https://www.youtube.com/embed/' + vm[1];
            if (lm && lm[1]) embed += '?list=' + lm[1];
            return embed;
        }
        if (lm && lm[1]) {
            return 'https://www.youtube.com/embed/videoseries?list=' + lm[1];
        }

        const urlRe = /^(https?:\\/\\/)?([\\da-z.-]+)\\.([a-z.]{2,12})([\\/\\w .%-]*)*\\/?(\\?.*)?(#.*)?$/i;
        if (urlRe.test(q) && !q.includes(' ')) {
            return /^https?:\\/\\//i.test(q) ? q : ('https://' + q);
        }
        return (ENGINES[engine] || ENGINES.wiki).build(q);
    };

    const navigate = (raw) => {
        const target = processQuery(raw);
        if (!target) return;
        const nextHist = [...history.slice(0, hIdx + 1), target];
        setHistory(nextHist);
        setHIdx(nextHist.length - 1);
        const nextRecents = [target, ...recents.filter(r => r !== target)].slice(0, 6);
        setRecents(nextRecents);
        try { localStorage.setItem('canvasos-browser-recents', JSON.stringify(nextRecents)); } catch (e) {}
        if (onUpdate) onUpdate({ url: target });
    };

    const goHome = () => {
        setHistory([]); setHIdx(-1); setInputVal('');
        if (onUpdate) onUpdate({ url: '' });
    };

    const addBookmark = (e) => {
        e.preventDefault();
        const url = processQuery(newUrl);
        if (!newName.trim() || !url) return;
        const palette = ['accent', 'cyan', 'green', 'magenta', 'yellow'];
        saveBookmarks([...bookmarks, {
            id: 'b' + Date.now(),
            name: newName.trim(),
            url,
            color: palette[bookmarks.length % palette.length],
            icon: 'globe',
            custom: true
        }]);
        setNewName(''); setNewUrl(''); setShowAdd(false);
        if (window.CanvasOS) window.CanvasOS.notify('Bookmark added', 'success');
    };

    const hostLabel = (u) => {
        try { return new URL(u).hostname.replace(/^www\\./, ''); } catch (e) { return u; }
    };

    return (
        <div className="zb-browser flex flex-col h-full w-full bg-zb-bg text-zb-fg overflow-hidden">
            {/* Container Queries make homepage adapt cleanly to TAB width (never breaks in narrow splits!) */}
            <style dangerouslySetInnerHTML={{ __html: [
                '.zb-browser-home { container-type: inline-size; container-name: bhome; }',
                '.zb-bm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(108px, 1fr)); gap: 10px; width: 100%; }',
                '@container bhome (max-width: 360px) { .zb-bm-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; } .zb-home-hero h1 { font-size: 1.55rem; } }'
            ].join('\\n') }} />

            {/* Navigation Bar */}
            <header className="flex items-center gap-1.5 px-2 py-1.5 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] shrink-0">
                <div className="flex items-center gap-0.5 shrink-0">
                    <button onClick={() => setHIdx(i => Math.max(-1, i - 1))} disabled={hIdx < 0} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0" title="Back"><Glyph name="back" /></button>
                    <button onClick={() => setHIdx(i => Math.min(history.length - 1, i + 1))} disabled={hIdx >= history.length - 1} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0" title="Forward"><Glyph name="fwd" /></button>
                    <button onClick={() => currentUrl ? setReloadKey(k => k + 1) : null} disabled={!currentUrl} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0 hidden sm:inline-flex" title="Reload"><Glyph name="reload" className="w-3.5 h-3.5" /></button>
                    <button onClick={goHome} disabled={!currentUrl} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0" title="Home"><Glyph name="home" className="w-3.5 h-3.5" /></button>
                </div>

                <div className="flex-1 flex items-center bg-zb-bg border border-zb-border focus-within:border-[var(--zb-accent)] rounded-lg px-2.5 h-8 min-w-0 transition-colors">
                    <Glyph name="search" className="w-3.5 h-3.5 text-zb-muted mr-2 shrink-0" />
                    <input
                        type="text"
                        value={inputVal}
                        onChange={e => setInputVal(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { navigate(inputVal); e.target.blur(); } }}
                        placeholder="Search or enter URL / YouTube link..."
                        className="w-full bg-transparent outline-none text-xs text-zb-strong placeholder:text-zb-muted/70 min-w-0"
                        autoComplete="off"
                        spellCheck="false"
                    />
                    {inputVal && (
                        <button onClick={() => setInputVal('')} className="text-zb-muted hover:text-zb-strong ml-1 shrink-0"><Glyph name="x" className="w-3 h-3" /></button>
                    )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                    {currentUrl && (
                        <button onClick={() => window.CanvasOS.copyText(currentUrl, 'URL copied')} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0 hidden sm:inline-flex" title="Copy URL"><Glyph name="copy" className="w-3.5 h-3.5" /></button>
                    )}
                    <button onClick={() => currentUrl && window.open(currentUrl, '_blank', 'noopener')} disabled={!currentUrl} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0" title="Open in browser tab"><Glyph name="ext" className="w-3.5 h-3.5" /></button>
                </div>
            </header>

            {/* Content Area */}
            <main className="flex-1 relative min-h-0 overflow-hidden">
                {!currentUrl ? (
                    <div className="zb-browser-home absolute inset-0 overflow-y-auto px-4 py-6 sm:px-8 flex flex-col items-center">
                        <div className="w-full max-w-xl my-auto flex flex-col items-center gap-5">
                            <div className="zb-home-hero text-center">
                                <span className="inline-block font-mono text-[10.5px] uppercase tracking-widest text-zb-muted mb-1.5">{greeting}</span>
                                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zb-strong tracking-tight">Zen Web</h1>
                            </div>

                            {/* Centered Search Card */}
                            <div className="w-full flex flex-col gap-2">
                                <div className="flex items-center gap-2 bg-zb-surface border border-zb-border focus-within:border-[var(--zb-accent)] rounded-2xl px-3.5 py-2.5 shadow-sm transition-colors">
                                    <Glyph name="search" className="w-4 h-4 text-zb-muted shrink-0" />
                                    <input
                                        type="text"
                                        value={inputVal}
                                        onChange={e => setInputVal(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') navigate(inputVal); }}
                                        placeholder="Type a query, URL, or YouTube link..."
                                        className="flex-1 bg-transparent outline-none text-sm text-zb-strong placeholder:text-zb-muted/70 min-w-0"
                                    />
                                    <button onClick={() => navigate(inputVal)} className="zb-btn zb-btn-primary !h-7 !px-3 !rounded-lg shrink-0">Go</button>
                                </div>
                                <div className="flex items-center justify-center flex-wrap gap-1.5">
                                    {Object.keys(ENGINES).map(k => (
                                        <button key={k} onClick={() => setEngine(k)} className={'px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ' + (engine === k ? 'bg-[var(--zb-accent-soft)] border-[var(--zb-accent)] text-[var(--zb-accent-bright)]' : 'border-zb-border text-zb-muted hover:text-zb-strong')}>
                                            {ENGINES[k].label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Container-Responsive Shortcut Grid */}
                            <div className="w-full">
                                <div className="flex items-center justify-between mb-2 px-0.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zb-muted">Quick Access</span>
                                    <button onClick={() => setShowAdd(v => !v)} className="text-[11px] font-medium text-[var(--zb-accent-bright)] hover:underline flex items-center gap-1">
                                        <Glyph name={showAdd ? 'x' : 'plus'} className="w-3 h-3" /> {showAdd ? 'Cancel' : 'Add'}
                                    </button>
                                </div>

                                {showAdd && (
                                    <form onSubmit={addBookmark} className="mb-3 p-3 rounded-xl bg-zb-surface border border-zb-border flex flex-col gap-2">
                                        <input type="text" placeholder="Site name" value={newName} onChange={e => setNewName(e.target.value)} className="zb-input w-full" required />
                                        <input type="text" placeholder="https://example.com" value={newUrl} onChange={e => setNewUrl(e.target.value)} className="zb-input w-full" required />
                                        <button type="submit" className="zb-btn zb-btn-primary w-full">Save Bookmark</button>
                                    </form>
                                )}

                                <div className="zb-bm-grid">
                                    {bookmarks.map(b => (
                                        <div key={b.id} className="group relative">
                                            <button
                                                onClick={() => navigate(b.url)}
                                                className="w-full h-full flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl bg-zb-surface border border-zb-border hover:border-zb-border-strong hover:bg-zb-surface2 transition-all active:scale-[0.97]"
                                            >
                                                <span className={'w-9 h-9 rounded-xl flex items-center justify-center ' + (TINT[b.color] || TINT.accent)}>
                                                    <Glyph name={b.icon} className="w-4 h-4" />
                                                </span>
                                                <span className="text-xs font-semibold text-zb-strong truncate max-w-full">{b.name}</span>
                                                <span className="text-[10px] text-zb-muted truncate max-w-full">{hostLabel(b.url)}</span>
                                            </button>
                                            {b.custom && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); saveBookmarks(bookmarks.filter(x => x.id !== b.id)); }}
                                                    className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-zb-surface2 border border-zb-border text-zb-muted hover:text-[var(--zb-red)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                                    title="Remove"
                                                >
                                                    <Glyph name="x" className="w-2.5 h-2.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Recent Sites */}
                            {recents.length > 0 && (
                                <div className="w-full">
                                    <div className="flex items-center justify-between mb-1.5 px-0.5">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zb-muted">Recent</span>
                                        <button onClick={() => { setRecents([]); try { localStorage.removeItem('canvasos-browser-recents'); } catch (e) {} }} className="text-[11px] text-zb-muted hover:text-[var(--zb-red)]">Clear</button>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {recents.map(r => (
                                            <button key={r} onClick={() => navigate(r)} className="px-2.5 py-1 rounded-lg bg-zb-surface border border-zb-border hover:bg-zb-surface2 text-[11px] text-zb-fg truncate max-w-[180px]">
                                                {hostLabel(r)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="absolute inset-0 flex flex-col">
                        <iframe
                            key={currentUrl + '-' + reloadKey}
                            src={currentUrl}
                            className="w-full flex-1 border-0 bg-white"
                            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads"
                            title="Browser View"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />
                        <div className="flex items-center justify-between gap-2 px-3 py-1 bg-zb-surface2 border-t border-[var(--zb-border-subtle)] text-[11px] text-zb-muted shrink-0">
                            <span className="truncate">Viewing {hostLabel(currentUrl)} · If blocked by site policy, open externally.</span>
                            <button onClick={() => window.open(currentUrl, '_blank', 'noopener')} className="text-[var(--zb-accent-bright)] font-medium hover:underline shrink-0">Open tab ↗</button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

return BrowserApp;
`;