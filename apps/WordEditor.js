window.CanvasApps['WordEditor'] = `
const { useState, useEffect, useRef } = React;

const notify = (msg, type) => window.CanvasOS ? window.CanvasOS.notify(msg, type) : null;

const Icon = ({ name, size = 16 }) => {
    const paths = {
        bold: <><path d="M14 12a4 4 0 0 0 0-8H6v8"/><path d="M15 20a4 4 0 0 0 0-8H6v8Z"/></>,
        italic: <><line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/></>,
        underline: <><path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/></>,
        alignLeft: <><line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/></>,
        alignCenter: <><line x1="21" x2="3" y1="6" y2="6"/><line x1="17" x2="7" y1="12" y2="12"/><line x1="19" x2="5" y1="18" y2="18"/></>,
        alignRight: <><line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="7" y1="18" y2="18"/></>,
        alignJustify: <><line x1="3" x2="21" y1="6" y2="6"/><line x1="3" x2="21" y1="12" y2="12"/><line x1="3" x2="21" y1="18" y2="18"/></>,
        list: <><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></>,
        listOrdered: <><line x1="10" x2="21" y1="6" y2="6"/><line x1="10" x2="21" y1="12" y2="12"/><line x1="10" x2="21" y1="18" y2="18"/><path d="M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></>,
        indent: <><polyline points="3 8 7 12 3 16"/><line x1="21" x2="11" y1="12" y2="12"/><line x1="21" x2="11" y1="6" y2="6"/><line x1="21" x2="11" y1="18" y2="18"/></>,
        outdent: <><polyline points="7 8 3 12 7 16"/><line x1="21" x2="11" y1="12" y2="12"/><line x1="21" x2="11" y1="6" y2="6"/><line x1="21" x2="11" y1="18" y2="18"/></>,
        highlighter: <><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></>,
        eraser: <><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7M5 11l9 9"/></>,
        upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></>,
        down: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></>,
        undo: <><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></>,
        redo: <><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></>
    };
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
};

const WordEditorApp = ({ data, onUpdate, title }) => {
    const [isReady, setIsReady] = useState(false);
    const [wordCount, setWordCount] = useState(0);
    const [charCount, setCharCount] = useState(0);
    const [highlightColor, setHighlightColor] = useState('#B77E64');
    const [isHighlighting, setIsHighlighting] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [format, setFormat] = useState({
        bold: false, italic: false, underline: false,
        justifyLeft: true, justifyCenter: false, justifyRight: false,
        insertUnorderedList: false, insertOrderedList: false, formatBlock: 'p'
    });

    const editorRef = useRef(null);
    const fileInputRef = useRef(null);
    const exportMenuRef = useRef(null);
    const savedRange = useRef(null);
    const onUpdateRef = useRef(onUpdate);
    onUpdateRef.current = onUpdate;
    const syncTimer = useRef(null);

    useEffect(() => {
        if (typeof window !== 'undefined') window.process = window.process || { env: { NODE_ENV: 'production' } };
        const scripts = [
            'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
            'https://cdnjs.cloudflare.com/ajax/libs/turndown/7.1.2/turndown.min.js',
            'https://unpkg.com/html-docx-js@0.3.1/dist/html-docx.js'
        ];
        Promise.all(scripts.map(src => new Promise(resolve => {
            if (document.querySelector('script[src="' + src + '"]')) return resolve();
            const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous';
            s.onload = resolve; s.onerror = resolve;
            document.head.appendChild(s);
        }))).then(() => setIsReady(true));
    }, []);

    // Restore persisted content on mount
    useEffect(() => {
        if (editorRef.current && !editorRef.current.dataset.init) {
            editorRef.current.dataset.init = '1';
            editorRef.current.innerHTML = (data && data.content && !data.fileData) ? data.content : '<p><br></p>';
            updateCounts();
        }
    }, []);

    // Handle injected .docx
    useEffect(() => {
        if (!isReady || !data || !data.fileData || !window.mammoth) return;
        fetch(data.fileData)
            .then(r => r.arrayBuffer())
            .then(buf => window.mammoth.convertToHtml({ arrayBuffer: buf }))
            .then(res => {
                if (editorRef.current) { editorRef.current.innerHTML = res.value || '<p><br></p>'; updateCounts(); persist(); }
            })
            .catch(() => notify('Failed to parse DOCX file', 'error'));
    }, [isReady, data && data.fileData]);

    useEffect(() => {
        const onDown = (e) => { if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setShowExportMenu(false); };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, []);

    const updateCounts = () => {
        if (!editorRef.current) return;
        const text = editorRef.current.innerText || '';
        setCharCount(text.replace(/\\n/g, '').length);
        setWordCount(text.trim().split(/\\s+/).filter(Boolean).length);
    };

    const persist = () => {
        if (!editorRef.current) return;
        clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(() => {
            if (onUpdateRef.current && editorRef.current) onUpdateRef.current({ content: editorRef.current.innerHTML });
        }, 250);
    };

    const updateFormatState = () => {
        if (!editorRef.current) return;
        const sel = window.getSelection();
        if (sel && sel.rangeCount) savedRange.current = sel.getRangeAt(0);
        updateCounts();
        const next = Object.assign({}, format);
        ['bold', 'italic', 'underline', 'justifyLeft', 'justifyCenter', 'justifyRight', 'insertUnorderedList', 'insertOrderedList'].forEach(c => {
            try { next[c] = document.queryCommandState(c); } catch (e) {}
        });
        try {
            const fb = document.queryCommandValue('formatBlock');
            if (fb) next.formatBlock = fb.replace(/[<>]/g, '').toLowerCase();
        } catch (e) {}
        setFormat(next);
    };

    const exec = (cmd, val = null) => {
        if (editorRef.current) editorRef.current.focus();
        document.execCommand(cmd, false, cmd === 'formatBlock' ? ('<' + val + '>') : val);
        updateFormatState();
        persist();
    };

    const restoreSel = () => {
        if (savedRange.current) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(savedRange.current);
        } else if (editorRef.current) editorRef.current.focus();
    };

    const toggleHighlight = (e) => {
        e.preventDefault();
        restoreSel();
        const next = !isHighlighting;
        setIsHighlighting(next);
        const cmd = document.queryCommandSupported('hiliteColor') ? 'hiliteColor' : 'backColor';
        document.execCommand(cmd, false, next ? highlightColor : 'transparent');
        persist();
    };

    const getName = (ext) => ((title || 'Document').replace(/\\.(docx|pdf|md)$/i, '') || 'Document') + '.' + ext;

    const handleImport = (e) => {
        const f = e.target.files[0];
        if (!f || !window.mammoth) { notify('Importer not ready yet', 'error'); return; }
        const r = new FileReader();
        r.onload = ev => {
            window.mammoth.convertToHtml({ arrayBuffer: ev.target.result })
                .then(res => { editorRef.current.innerHTML = res.value || '<p><br></p>'; updateCounts(); persist(); notify('Imported ' + f.name, 'success'); })
                .catch(() => notify('Could not read DOCX', 'error'));
        };
        r.readAsArrayBuffer(f);
        e.target.value = '';
    };

    const exportDocx = () => {
        if (!window.htmlDocx) { notify('DOCX exporter still loading', 'error'); return; }
        const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Inter,Arial,sans-serif;font-size:11pt;line-height:1.55;}h1{font-size:22pt;}h2{font-size:16pt;}h3{font-size:13pt;}</style></head><body>' + editorRef.current.innerHTML + '</body></html>';
        try {
            const blob = window.htmlDocx.asBlob(html, { margins: { top: 1440, right: 1440, bottom: 1440, left: 1440 } });
            window.CanvasOS.downloadBlob(new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), getName('docx'));
            notify('Exported ' + getName('docx'), 'success');
        } catch (e) { notify('DOCX export failed', 'error'); }
        setShowExportMenu(false);
    };

    const exportMd = () => {
        if (!window.TurndownService) { notify('Markdown converter still loading', 'error'); return; }
        const td = new window.TurndownService({ headingStyle: 'atx' });
        window.CanvasOS.downloadText(td.turndown(editorRef.current.innerHTML), getName('md'), 'text/markdown');
        notify('Exported ' + getName('md'), 'success');
        setShowExportMenu(false);
    };

    // Vector Selectable PDF export via CanvasOS Print Portal
    const exportPdf = () => {
        setShowExportMenu(false);
        const css =
            '.word-print { font-family: "Inter", sans-serif; color: #192126; font-size: 11pt; line-height: 1.62; }' +
            '.word-print h1 { font-size: 21pt; font-weight: 700; margin: 12pt 0 6pt; }' +
            '.word-print h2 { font-size: 16pt; font-weight: 700; margin: 11pt 0 5pt; }' +
            '.word-print h3 { font-size: 13pt; font-weight: 700; margin: 9pt 0 4pt; }' +
            '.word-print p { margin: 0 0 9pt; }' +
            '.word-print ul { list-style: disc; padding-left: 22pt; margin: 0 0 9pt; }' +
            '.word-print ol { list-style: decimal; padding-left: 22pt; margin: 0 0 9pt; }';
        window.CanvasOS.printDocument({
            title: getName('pdf'),
            pageSize: 'A4',
            marginMm: 18,
            html: '<article class="word-print">' + editorRef.current.innerHTML + '</article>',
            extraCss: css
        });
    };

    const TBtn = ({ icon, cmd, val, active }) => (
        <button onMouseDown={e => { e.preventDefault(); exec(cmd, val); }}
                className={'zb-btn zb-btn-ghost !h-7 !w-7 !p-0 shrink-0 ' + (active ? 'active' : '')}
                title={cmd}>
            <Icon name={icon} />
        </button>
    );

    return (
        <div className="flex flex-col h-full w-full bg-zb-bg text-zb-fg overflow-hidden">
            <style dangerouslySetInnerHTML={{ __html: [
                '.zb-word-wrap { container-type: inline-size; }',
                '.zb-word-doc { font-family: var(--font-sans); color: var(--zb-fg-strong); background: var(--zb-surface); outline: none; font-size: 15px; line-height: 1.68; padding: clamp(18px, 6cqi, 52px); max-width: 78ch; min-height: 100%; margin: 0 auto; border-radius: 12px; border: 1px solid var(--zb-border-subtle); }',
                '.zb-word-doc h1 { font-size: 1.9em; font-weight: 700; margin: 0.6em 0 0.35em; line-height: 1.2; color: var(--zb-fg-strong); }',
                '.zb-word-doc h2 { font-size: 1.45em; font-weight: 700; margin: 0.6em 0 0.3em; color: var(--zb-fg-strong); }',
                '.zb-word-doc h3 { font-size: 1.18em; font-weight: 700; margin: 0.55em 0 0.25em; color: var(--zb-fg-strong); }',
                '.zb-word-doc p { margin-bottom: 0.75em; }',
                '.zb-word-doc ul { list-style: disc; padding-left: 1.8em; margin-bottom: 0.75em; }',
                '.zb-word-doc ol { list-style: decimal; padding-left: 1.8em; margin-bottom: 0.75em; }'
            ].join('\\n') }} />

            <header className="flex items-center justify-between gap-2 px-2 py-1.5 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] shrink-0 z-20">
                <div className="flex-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                    <TBtn icon="undo" cmd="undo" />
                    <TBtn icon="redo" cmd="redo" />
                    <span className="w-px h-4 bg-zb-border mx-1 shrink-0" />
                    <select value={format.formatBlock || 'p'} onChange={e => exec('formatBlock', e.target.value)} className="zb-input !h-7 !py-0 !px-2 !text-xs shrink-0 w-24">
                        <option value="p">Normal</option>
                        <option value="h1">Heading 1</option>
                        <option value="h2">Heading 2</option>
                        <option value="h3">Heading 3</option>
                    </select>
                    <span className="w-px h-4 bg-zb-border mx-1 shrink-0" />
                    <TBtn icon="bold" cmd="bold" active={format.bold} />
                    <TBtn icon="italic" cmd="italic" active={format.italic} />
                    <TBtn icon="underline" cmd="underline" active={format.underline} />
                    <span className="w-px h-4 bg-zb-border mx-1 shrink-0" />
                    <button onMouseDown={toggleHighlight} className={'zb-btn zb-btn-ghost !h-7 !w-7 !p-0 shrink-0 ' + (isHighlighting ? 'active' : '')} title="Highlight"><Icon name="highlighter" /></button>
                    <input type="color" value={highlightColor} onChange={e => setHighlightColor(e.target.value)} className="w-6 h-6 rounded cursor-pointer border border-zb-border bg-transparent p-0.5 shrink-0" title="Highlight Color" />
                    <button onMouseDown={e => { e.preventDefault(); restoreSel(); document.execCommand(document.queryCommandSupported('hiliteColor') ? 'hiliteColor' : 'backColor', false, 'transparent'); setIsHighlighting(false); persist(); }} className="zb-btn zb-btn-ghost !h-7 !w-7 !p-0 shrink-0" title="Clear Highlight"><Icon name="eraser" /></button>
                    <span className="w-px h-4 bg-zb-border mx-1 shrink-0" />
                    <TBtn icon="list" cmd="insertUnorderedList" active={format.insertUnorderedList} />
                    <TBtn icon="listOrdered" cmd="insertOrderedList" active={format.insertOrderedList} />
                    <TBtn icon="outdent" cmd="outdent" />
                    <TBtn icon="indent" cmd="indent" />
                    <span className="w-px h-4 bg-zb-border mx-1 shrink-0" />
                    <TBtn icon="alignLeft" cmd="justifyLeft" active={format.justifyLeft} />
                    <TBtn icon="alignCenter" cmd="justifyCenter" active={format.justifyCenter} />
                    <TBtn icon="alignRight" cmd="justifyRight" active={format.justifyRight} />
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-[var(--zb-border-subtle)]" ref={exportMenuRef}>
                    <input type="file" accept=".docx" ref={fileInputRef} onChange={handleImport} className="hidden" />
                    <button onClick={() => fileInputRef.current.click()} className="zb-btn !h-7 !px-2" title="Import DOCX"><Icon name="upload" size={14} /></button>
                    <div className="relative">
                        <button onClick={() => setShowExportMenu(v => !v)} className="zb-btn zb-btn-primary !h-7 !px-2.5"><Icon name="down" size={14} /> <span className="hidden sm:inline">Export</span></button>
                        {showExportMenu && (
                            <div className="animate-zb-pop absolute right-0 top-[calc(100%+6px)] w-36 p-1 rounded-xl bg-zb-surface border border-zb-border shadow-2xl z-50 flex flex-col gap-0.5">
                                <button onClick={exportDocx} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Export .DOCX</button>
                                <button onClick={exportPdf} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Export .PDF</button>
                                <button onClick={exportMd} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Export .MD</button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <div className="zb-word-wrap flex-1 overflow-y-auto p-3 sm:p-6 bg-zb-bg" onClick={e => { if (e.target === e.currentTarget && editorRef.current) editorRef.current.focus(); }}>
                <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyUp={updateFormatState}
                    onMouseUp={updateFormatState}
                    onInput={() => { updateCounts(); persist(); }}
                    className="zb-word-doc"
                />
            </div>

            <footer className="flex items-center justify-between px-3 py-1 bg-zb-surface2 border-t border-[var(--zb-border-subtle)] text-[11px] font-mono text-zb-muted shrink-0">
                <span>Rich Document</span>
                <span>{wordCount} words · {charCount} chars · ~{Math.max(1, Math.round(wordCount / 200))}m read</span>
            </footer>
        </div>
    );
};

return WordEditorApp;
`;