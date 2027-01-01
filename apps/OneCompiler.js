window.CanvasApps['OneCompiler'] = `
const { useState } = React;

const OneCompilerApp = () => {
    const [loading, setLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);

    return (
        <div className="w-full h-full flex flex-col bg-zb-bg text-zb-fg overflow-hidden">
            <header className="flex items-center justify-between gap-2 px-3 py-1.5 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] shrink-0 text-xs">
                <span className="font-mono text-zb-muted">OneCompiler IDE</span>
                <div className="flex items-center gap-1.5">
                    <button onClick={() => { setLoading(true); setReloadKey(k => k + 1); }} className="zb-btn !h-7 !px-2">Reload</button>
                    <button onClick={() => window.open('https://onecompiler.com/', '_blank', 'noopener')} className="zb-btn !h-7 !px-2">Open Tab ↗</button>
                </div>
            </header>
            <div className="flex-1 relative min-h-0">
                {loading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-zb-bg text-zb-muted gap-3 z-10">
                        <div className="w-7 h-7 border-2 border-[var(--zb-green)] border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-medium">Connecting to OneCompiler...</span>
                    </div>
                )}
                <iframe
                    key={reloadKey}
                    src="https://onecompiler.com/"
                    className="w-full h-full border-0 relative z-20"
                    title="OneCompiler IDE"
                    onLoad={() => setLoading(false)}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
                />
            </div>
        </div>
    );
};

return OneCompilerApp;
`;