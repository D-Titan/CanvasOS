window.CanvasApps['Note'] = `
const { useState, useEffect, useRef } = React;

const TINTS = [
    { id: 'surface', bg: 'var(--zb-surface)', dot: 'var(--zb-border-strong)', label: 'Stone' },
    { id: 'yellow', bg: 'var(--zb-yellow-soft)', dot: 'var(--zb-yellow)', label: 'Wood' },
    { id: 'accent', bg: 'var(--zb-accent-soft)', dot: 'var(--zb-accent)', label: 'Water' },
    { id: 'green', bg: 'var(--zb-green-soft)', dot: 'var(--zb-green)', label: 'Moss' },
    { id: 'magenta', bg: 'var(--zb-magenta-soft)', dot: 'var(--zb-magenta)', label: 'Blossom' },
    { id: 'red', bg: 'var(--zb-red-soft)', dot: 'var(--zb-red)', label: 'Rose' }
];

const NoteApp = ({ data, onUpdate, title }) => {
    const [text, setText] = useState((data && typeof data.content === 'string') ? data.content : '');
    const [tintId, setTintId] = useState((data && data.tint) || 'yellow');
    const [confirmClear, setConfirmClear] = useState(false);
    const onUpdateRef = useRef(onUpdate);
    onUpdateRef.current = onUpdate;

    useEffect(() => {
        const t = setTimeout(() => {
            if (onUpdateRef.current) onUpdateRef.current({ content: text, tint: tintId });
        }, 250);
        return () => clearTimeout(t);
    }, [text, tintId]);

    useEffect(() => {
        if (data && data.fileData && !text) setText(data.fileData);
    }, [data && data.fileData]);

    const tint = TINTS.find(t => t.id === tintId) || TINTS[1];
    const words = text.trim() ? text.trim().split(/\\s+/).length : 0;

    const download = () => {
        const base = (title || 'note').replace(/\\.txt$/i, '') || 'note';
        window.CanvasOS.downloadText(text, base + '.txt', 'text/plain;charset=utf-8');
        window.CanvasOS.notify('Saved ' + base + '.txt', 'success');
    };

    const handleClear = () => {
        if (!confirmClear) { setConfirmClear(true); setTimeout(() => setConfirmClear(false), 2500); return; }
        setText(''); setConfirmClear(false);
        window.CanvasOS.notify('Note cleared', 'info');
    };

    return (
        <div className="flex flex-col h-full w-full bg-zb-surface text-zb-strong transition-colors" style={{ backgroundImage: 'linear-gradient(' + tint.bg + ', ' + tint.bg + ')' }}>
            <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--zb-border-subtle)] shrink-0">
                <div className="flex items-center gap-1.5">
                    {TINTS.map(t => (
                        <button
                            key={t.id}
                            onClick={() => setTintId(t.id)}
                            title={t.label}
                            className={'w-4 h-4 rounded-full border transition-transform hover:scale-110 ' + (tintId === t.id ? 'border-zb-strong scale-110' : 'border-black/20')}
                            style={{ background: t.dot }}
                        />
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={() => window.CanvasOS.copyText(text, 'Note copied')} className="zb-btn zb-btn-ghost !h-7 !px-2 !text-[11px]" title="Copy">Copy</button>
                    <button onClick={download} className="zb-btn zb-btn-ghost !h-7 !px-2 !text-[11px]" title="Download .txt">Save</button>
                    {text && (
                        <button onClick={handleClear} className={'zb-btn !h-7 !px-2 !text-[11px] ' + (confirmClear ? 'zb-btn-danger' : 'zb-btn-ghost')}>
                            {confirmClear ? 'Tap again' : 'Clear'}
                        </button>
                    )}
                </div>
            </header>

            <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Jot down a thought, snippet, or reminder..."
                className="flex-1 min-h-0 w-full p-4 bg-transparent resize-none outline-none text-[14.5px] leading-[1.7] text-zb-strong placeholder:text-zb-muted/70"
            />

            <footer className="flex items-center justify-between px-3 py-1 border-t border-[var(--zb-border-subtle)] text-[11px] font-mono text-zb-muted shrink-0">
                <span>{tint.label}</span>
                <span>{words} words · {text.length} chars</span>
            </footer>
        </div>
    );
};

return NoteApp;
`;