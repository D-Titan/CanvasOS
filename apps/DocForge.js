window.CanvasApps['DocForge'] = `
const { useState, useEffect, useRef, useMemo } = React;

const TICK = String.fromCharCode(96);
const FENCE = TICK + TICK + TICK;

const SAMPLE_MD = [
    '# Project Atlas — Research Summary',
    '',
    'A clean report compiled with **DocForge**, supporting Mermaid diagrams, tables, syntax-highlighted code, and **all LaTeX delimiters**.',
    '',
    '## Architecture Overview',
    '',
    FENCE + 'mermaid',
    'graph TD',
    '    A[Raw Markdown & Notes] --> B[DocForge Engine]',
    '    B --> C{Processing Pipeline}',
    '    C -->|Typeset| D[KaTeX Math]',
    '    C -->|Highlight| E[Prism Code Blocks]',
    '    C -->|Render| F[Mermaid Diagrams]',
    '    D & E & F --> G[Interactive Preview]',
    '    G --> H[Vector PDF / DOCX / MD]',
    FENCE,
    '',
    '## Key Findings',
    '',
    '1. Model accuracy improved by *14.2%* after fine-tuning.',
    '2. Inference latency dropped to ' + TICK + '42ms' + TICK + ' on average.',
    '3. Inline parenthetical math: \\\\( \\\\Delta G = \\\\Delta H - T\\\\Delta S \\\\) and bracket display math:',
    '',
    '\\\\[',
    'E = mc^2 \\\\quad \\\\text{and} \\\\quad \\\\sigma(z)_i = \\\\frac{e^{z_i}}{\\\\sum_j e^{z_j}}',
    '\\\\]',
    '',
    '## Implementation Logic',
    '',
    FENCE + 'python',
    'def softmax(x):',
    '    e_x = np.exp(x - np.max(x))',
    '    return e_x / e_x.sum(axis=0)',
    FENCE,
    '',
    '## Performance Benchmarks',
    '',
    '| Metric | Baseline | Improved | Delta |',
    '| --- | --- | --- | --- |',
    '| Accuracy | 81.3% | 95.5% | +14.2% |',
    '| Latency | 120ms | 42ms | -65.0% |',
    '| Memory | 4.2 GB | 1.8 GB | -57.1% |',
    '',
    '> Exported PDFs use native vector text so every word, equation, and code line stays crisp and selectable on desktop and Android.'
].join('\\n');

const THEMES = [
    { id: 'zenbones-light', name: 'Zenbones Light', swatch: '#286486', vars: {
        '--doc-font': '"Newsreader", "Lora", serif', '--doc-heading-font': '"Inter", sans-serif',
        '--doc-bg': '#F7F5F4', '--doc-text': '#2C363C', '--doc-heading': '#192126',
        '--doc-accent': '#286486', '--doc-quote-bg': '#ECE7E5', '--doc-quote-text': '#5C6B73',
        '--doc-border': '#CFC1BA', '--doc-table-head': '#ECE7E5', '--doc-code-bg': '#ECE7E5'
    }},
    { id: 'zenbones-dark', name: 'Zenbones Dark', swatch: '#6099C0', vars: {
        '--doc-font': '"Newsreader", "Lora", serif', '--doc-heading-font': '"Inter", sans-serif',
        '--doc-bg': '#1C1917', '--doc-text': '#B4BDC3', '--doc-heading': '#D7DCE0',
        '--doc-accent': '#6099C0', '--doc-quote-bg': '#2B2622', '--doc-quote-text': '#888F94',
        '--doc-border': '#403833', '--doc-table-head': '#2B2622', '--doc-code-bg': '#151210'
    }},
    { id: 'classic', name: 'Classic Paper', swatch: '#2563eb', vars: {
        '--doc-font': '"Inter", sans-serif', '--doc-heading-font': '"Inter", sans-serif',
        '--doc-bg': '#FFFFFF', '--doc-text': '#1e293b', '--doc-heading': '#0f172a',
        '--doc-accent': '#2563eb', '--doc-quote-bg': '#f8fafc', '--doc-quote-text': '#475569',
        '--doc-border': '#e2e8f0', '--doc-table-head': '#f1f5f9', '--doc-code-bg': '#f8fafc'
    }},
    { id: 'academic', name: 'Academic Serif', swatch: '#7c2d12', vars: {
        '--doc-font': '"Lora", serif', '--doc-heading-font': '"Playfair Display", serif',
        '--doc-bg': '#FFFFFF', '--doc-text': '#292524', '--doc-heading': '#1c1917',
        '--doc-accent': '#7c2d12', '--doc-quote-bg': '#fafaf9', '--doc-quote-text': '#57534e',
        '--doc-border': '#e7e5e4', '--doc-table-head': '#f5f5f4', '--doc-code-bg': '#f5f5f4'
    }},
    { id: 'sepia', name: 'Sepia Book', swatch: '#9a6a3a', vars: {
        '--doc-font': '"Lora", serif', '--doc-heading-font': '"Lora", serif',
        '--doc-bg': '#faf6ee', '--doc-text': '#4a3f35', '--doc-heading': '#3a2e22',
        '--doc-accent': '#9a6a3a', '--doc-quote-bg': '#f3ebd9', '--doc-quote-text': '#6b5b4b',
        '--doc-border': '#e5d9bf', '--doc-table-head': '#f0e6d0', '--doc-code-bg': '#f3ebd9'
    }},
    { id: 'technical', name: 'Technical Spec', swatch: '#3B8992', vars: {
        '--doc-font': '"Open Sans", sans-serif', '--doc-heading-font': '"JetBrains Mono", monospace',
        '--doc-bg': '#FFFFFF', '--doc-text': '#1e293b', '--doc-heading': '#0f172a',
        '--doc-accent': '#3B8992', '--doc-quote-bg': '#ecfeff', '--doc-quote-text': '#155e63',
        '--doc-border': '#cbd5e1', '--doc-table-head': '#eef6f7', '--doc-code-bg': '#f4f7f8'
    }}
];

const PAGE_SIZES = {
    a4: { label: 'A4', printSize: 'A4', pxWidth: 794 },
    letter: { label: 'US Letter', printSize: 'letter', pxWidth: 816 },
    legal: { label: 'Legal', printSize: 'legal', pxWidth: 816 }
};

const MARGINS = {
    narrow: { label: 'Narrow', mm: 12, px: 44 },
    normal: { label: 'Normal', mm: 18, px: 68 },
    wide: { label: 'Wide', mm: 26, px: 96 }
};

const extractHeadings = (mdText) => {
    if (!mdText) return [];
    const lines = mdText.split('\\n');
    const out = [];
    let inCode = false;
    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (trimmed.startsWith(FENCE)) { inCode = !inCode; continue; }
        if (inCode) continue;
        const m = trimmed.match(/^(#{1,6})\\s+(.+)$/);
        if (m) {
            const plain = m[2].trim()
                .replace(/\\*\\*(.*?)\\*\\*/g, '$1')
                .replace(/\\*(.*?)\\*/g, '$1')
                .replace(new RegExp(TICK + '([^' + TICK + ']+)' + TICK, 'g'), '$1')
                .replace(/\\[([^\\]]+)\\]\\([^)]+\\)/g, '$1');
            out.push({
                level: m[1].length,
                title: plain,
                slug: 'df-h-' + (idx++) + '-' + plain.toLowerCase().replace(/[^\\w]+/g, '-').slice(0, 28)
            });
        }
    }
    return out;
};

const DocForgeApp = ({ data, onUpdate, title }) => {
    const [content, setContent] = useState((data && typeof data.content === 'string') ? data.content : '');
    const [htmlContent, setHtmlContent] = useState('');
    const [mermaidReady, setMermaidReady] = useState(!!window.mermaid);
    const [docxReady, setDocxReady] = useState(!!window.docx);
    const [isCompact, setIsCompact] = useState(false);
    const [viewMode, setViewMode] = useState('split');
    const [splitRatio, setSplitRatio] = useState(44);
    const [themeId, setThemeId] = useState('zenbones-light');
    const [pageSizeId, setPageSizeId] = useState('a4');
    const [marginId, setMarginId] = useState('normal');
    const [zoom, setZoom] = useState(95);
    const [includeHeader, setIncludeHeader] = useState(true);
    const [includeDocToc, setIncludeDocToc] = useState(false);
    const [showTocSidebar, setShowTocSidebar] = useState(false);
    const [showDesign, setShowDesign] = useState(false);
    const [lastLoadedFile, setLastLoadedFile] = useState(null);

    const containerRef = useRef(null);
    const pageRef = useRef(null);
    const fileInputRef = useRef(null);
    const designRef = useRef(null);
    const draggingSplit = useRef(false);
    const onUpdateRef = useRef(onUpdate);
    onUpdateRef.current = onUpdate;

    const notify = (msg, type) => window.CanvasOS ? window.CanvasOS.notify(msg, type) : null;
    const docTheme = useMemo(() => THEMES.find(t => t.id === themeId) || THEMES[0], [themeId]);
    const pageSize = PAGE_SIZES[pageSizeId] || PAGE_SIZES.a4;
    const margin = MARGINS[marginId] || MARGINS.normal;
    const headings = useMemo(() => extractHeadings(content), [content]);

    const stats = useMemo(() => {
        const trimmed = (content || '').trim();
        const words = trimmed ? trimmed.split(/\\s+/).length : 0;
        const eqs = window.CanvasOS ? window.CanvasOS.countMath(content) : 0;
        return { words, pages: Math.max(1, Math.ceil(words / 400)), readMin: Math.max(1, Math.round(words / 200)), eqs };
    }, [content]);

    // Lazy load Mermaid + docx
    useEffect(() => {
        const load = (src, cb) => {
            if (document.querySelector('script[src="' + src + '"]')) return cb && cb();
            const s = document.createElement('script');
            s.src = src; s.async = true;
            s.onload = () => cb && cb();
            document.head.appendChild(s);
        };
        if (!window.mermaid) load('https://cdn.jsdelivr.net/npm/mermaid@10.9.0/dist/mermaid.min.js', () => setMermaidReady(true));
        if (!window.docx) load('https://cdn.jsdelivr.net/npm/docx@7.8.2/build/index.js', () => setDocxReady(true));
    }, []);

    // Persist content
    useEffect(() => {
        const t = setTimeout(() => { if (onUpdateRef.current) onUpdateRef.current({ content }); }, 150);
        return () => clearTimeout(t);
    }, [content]);

    useEffect(() => {
        if (data && data.fileData && data.fileData !== lastLoadedFile) {
            setContent(data.fileData);
            setLastLoadedFile(data.fileData);
        }
    }, [data && data.fileData]);

    // Container-responsive layout
    useEffect(() => {
        if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) setIsCompact(entry.contentRect.width < 740);
        });
        ro.observe(containerRef.current);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        const onDown = (e) => { if (designRef.current && !designRef.current.contains(e.target)) setShowDesign(false); };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, []);

    // Compile Markdown with shared bulletproof math engine + Mermaid placeholders
    useEffect(() => {
        if (!window.marked || !window.DOMPurify || !window.CanvasOS) return;
        try {
            let hIdx = 0;
            const renderer = new window.marked.Renderer();
            const origCode = renderer.code.bind(renderer);

            renderer.code = function (tokenOrText, lang, isEsc) {
                const text = typeof tokenOrText === 'object' && tokenOrText !== null ? tokenOrText.text : tokenOrText;
                const language = typeof tokenOrText === 'object' && tokenOrText !== null ? tokenOrText.lang : lang;
                const cleanLang = (language || '').trim().split(/\\s+/)[0].toLowerCase();
                if (cleanLang === 'mermaid') {
                    return '<div class="mermaid-block" data-mermaid="' + encodeURIComponent(text) + '">' +
                           '<div class="mermaid-output text-xs opacity-60 py-4 text-center">Rendering diagram...</div>' +
                           '</div>';
                }
                return origCode.call(this, tokenOrText, lang, isEsc);
            };

            renderer.heading = function (tokenOrText, level) {
                const text = typeof tokenOrText === 'object' && tokenOrText !== null ? tokenOrText.text : tokenOrText;
                const depth = typeof tokenOrText === 'object' && tokenOrText !== null ? tokenOrText.depth : level;
                const plain = String(text || '').replace(/<[^>]+>/g, '').trim();
                const slug = 'df-h-' + (hIdx++) + '-' + plain.toLowerCase().replace(/[^\\w]+/g, '-').slice(0, 28);
                return '<h' + depth + ' id="' + slug + '">' + text + '</h' + depth + '>';
            };

            const { text: safeMd, mathTokens } = window.CanvasOS.extractMath(
                (content || '').replace(/^[ \\t]*\\\\pagebreak[ \\t]*$/gm, '<div class="pdf-pagebreak"></div>')
            );
            const rawHtml = window.marked.parse(safeMd, { renderer, gfm: true, breaks: false });
            const cleanHtml = window.DOMPurify.sanitize(rawHtml, {
                ADD_ATTR: ['target', 'class', 'style', 'data-mermaid', 'id']
            });
            setHtmlContent(window.CanvasOS.restoreMath(cleanHtml, mathTokens));
        } catch (err) {
            console.error('DocForge parse error:', err);
        }
    }, [content]);

    // Scoped Prism + Theme-Aware Mermaid rendering
    useEffect(() => {
        if (!pageRef.current) return;
        const t = setTimeout(async () => {
            if (window.Prism && window.Prism.highlightAllUnder && pageRef.current) {
                try { window.Prism.highlightAllUnder(pageRef.current); } catch (e) {}
            }
            if (!mermaidReady || !window.mermaid || !pageRef.current) return;
            const blocks = pageRef.current.querySelectorAll('.mermaid-block');
            if (!blocks.length) return;

            const isDarkPaper = themeId === 'zenbones-dark';
            try {
                window.mermaid.initialize({
                    startOnLoad: false,
                    securityLevel: 'loose',
                    theme: 'base',
                    themeVariables: {
                        darkMode: isDarkPaper,
                        fontFamily: 'Inter, sans-serif',
                        fontSize: '13px',
                        primaryColor: docTheme.vars['--doc-quote-bg'],
                        primaryTextColor: docTheme.vars['--doc-text'],
                        primaryBorderColor: docTheme.vars['--doc-accent'],
                        lineColor: docTheme.vars['--doc-accent'],
                        secondaryColor: docTheme.vars['--doc-table-head'],
                        tertiaryColor: docTheme.vars['--doc-bg'],
                        nodeBorder: docTheme.vars['--doc-accent'],
                        nodeTextColor: docTheme.vars['--doc-text'],
                        edgeLabelBackground: docTheme.vars['--doc-bg']
                    },
                    flowchart: { useMaxWidth: true, htmlLabels: true, curve: 'basis' }
                });
            } catch (e) {}

            for (let i = 0; i < blocks.length; i++) {
                const blk = blocks[i];
                const out = blk.querySelector('.mermaid-output');
                const code = decodeURIComponent(blk.getAttribute('data-mermaid') || '');
                if (!out || !code) continue;
                const rid = 'df-mmd-' + Date.now() + '-' + i;
                try {
                    const res = await window.mermaid.render(rid, code);
                    out.innerHTML = res.svg;
                    const svg = out.querySelector('svg');
                    if (svg) { svg.style.maxWidth = '92%'; svg.style.height = 'auto'; svg.style.margin = '0 auto'; }
                } catch (err) {
                    out.innerHTML = '<div style="padding:10px;border:1px solid #DE6E7C;border-radius:8px;color:#DE6E7C;font-size:12px;font-family:monospace;">Mermaid syntax error</div>';
                    const stray = document.getElementById(rid);
                    if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
                }
            }
        }, 60);
        return () => clearTimeout(t);
    }, [htmlContent, themeId, mermaidReady, docTheme]);

    const scrollToHeading = (slug) => {
        if (!pageRef.current) return;
        const el = pageRef.current.querySelector('#' + slug);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (isCompact) setShowTocSidebar(false);
    };

    const getFilename = (ext) => ((title || 'Document').trim().replace(/\\.(md|txt|docx|pdf)$/i, '') || 'Document') + '.' + ext;

    const exportMD = () => {
        window.CanvasOS.downloadText(content, getFilename('md'), 'text/markdown;charset=utf-8');
        notify('Exported ' + getFilename('md'), 'success');
    };

    // TRUE VECTOR SELECTABLE PDF EXPORT (Android, iOS, Desktop safe!)
    const exportPDF = () => {
        if (!pageRef.current || !content.trim()) { notify('Nothing to export yet', 'error'); return; }
        const cloneHtml = pageRef.current.innerHTML;
        const printBg = themeId === 'zenbones-dark' ? '#FFFFFF' : docTheme.vars['--doc-bg'];
        const printText = themeId === 'zenbones-dark' ? '#192126' : docTheme.vars['--doc-text'];
        const printHead = themeId === 'zenbones-dark' ? '#0F172A' : docTheme.vars['--doc-heading'];
        const printAccent = themeId === 'zenbones-dark' ? '#286486' : docTheme.vars['--doc-accent'];
        const printBorder = themeId === 'zenbones-dark' ? '#CFC1BA' : docTheme.vars['--doc-border'];
        const printQuote = themeId === 'zenbones-dark' ? '#F3F0EE' : docTheme.vars['--doc-quote-bg'];

        const extraCss =
            '.df-print { font-family: ' + docTheme.vars['--doc-font'] + '; color: ' + printText + '; font-size: 10.8pt; line-height: 1.66; }' +
            '.df-print h1, .df-print h2, .df-print h3, .df-print h4 { font-family: ' + docTheme.vars['--doc-heading-font'] + '; color: ' + printHead + '; font-weight: 700; margin: 1.3em 0 0.45em; line-height: 1.25; }' +
            '.df-print h1 { font-size: 20pt; margin-top: 0; }' +
            '.df-print h2 { font-size: 14.5pt; }' +
            '.df-print h3 { font-size: 12pt; }' +
            '.df-print p { margin: 0 0 9pt; }' +
            '.df-print ul { list-style: disc; padding-left: 1.5em; margin: 0 0 9pt; }' +
            '.df-print ol { list-style: decimal; padding-left: 1.5em; margin: 0 0 9pt; }' +
            '.df-print li { margin-bottom: 3pt; }' +
            '.df-print blockquote { margin: 10pt 0; padding: 6pt 12pt; border-left: 3px solid ' + printAccent + '; background: ' + printQuote + '; color: ' + printText + '; font-style: italic; }' +
            '.df-print code { font-family: "JetBrains Mono", monospace; font-size: 8.6pt; background: ' + printQuote + '; padding: 1px 4px; border-radius: 3px; color: ' + printHead + '; }' +
            '.df-print pre { background: ' + printQuote + ' !important; border: 1px solid ' + printBorder + '; border-radius: 6px; padding: 10pt; margin: 10pt 0; font-size: 8.6pt; }' +
            '.df-print pre code { background: none; padding: 0; }' +
            '.df-print table { width: 100%; border-collapse: collapse; margin: 12pt 0; font-family: "Inter", sans-serif; font-size: 9.4pt; }' +
            '.df-print th, .df-print td { border: 1px solid ' + printBorder + '; padding: 6pt 8pt; text-align: left; }' +
            '.df-print th { background: ' + printQuote + '; font-weight: 600; }' +
            '.df-print .mermaid-block { display: flex; justify-content: center; margin: 14pt 0; }' +
            '.df-print .mermaid-block svg { max-width: 90% !important; height: auto !important; }' +
            '.df-print .doc-toc-container { border: 1px solid ' + printBorder + '; background: ' + printQuote + '; padding: 10pt 12pt; border-radius: 6px; margin-bottom: 16pt; break-inside: avoid; }';

        window.CanvasOS.printDocument({
            title: getFilename('pdf'),
            pageSize: pageSize.printSize,
            marginMm: margin.mm,
            background: printBg,
            color: printText,
            html: '<article class="df-print">' + cloneHtml + '</article>',
            extraCss
        });
    };

    const exportDOCX = async () => {
        if (!window.docx || !window.marked) { notify('DOCX engine still loading', 'error'); return; }
        try {
            const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, BorderStyle } = window.docx;
            const accentHex = docTheme.vars['--doc-accent'].replace('#', '').toUpperCase();
            const tokens = window.marked.lexer(window.CanvasOS.normalizeMathForDocx(content));
            const tex2u = window.CanvasOS.texToUnicode;

            const buildRuns = (inlines, fmt = {}) => {
                if (!inlines) return [];
                const runs = [];
                inlines.forEach(t => {
                    const o = Object.assign({}, fmt);
                    if (t.type === 'strong') o.bold = true;
                    if (t.type === 'em') o.italics = true;
                    if (t.type === 'del') o.strike = true;
                    if (t.type === 'codespan') {
                        runs.push(new TextRun({ text: t.text, font: 'JetBrains Mono', size: 18, color: accentHex, shading: { type: 'clear', color: 'auto', fill: 'ECE7E5' } }));
                        return;
                    }
                    if (t.type === 'link') { o.color = accentHex; o.underline = { type: 'single' }; }
                    if (t.tokens && t.tokens.length) runs.push(...buildRuns(t.tokens, o));
                    else {
                        const raw = (t.text || t.raw || '').replace(/\\$([^$\\n]+)\\$/g, (m, ex) => tex2u(ex));
                        runs.push(new TextRun(Object.assign({ text: raw }, o)));
                    }
                });
                return runs;
            };

            const blocks = [];
            if (includeHeader && title) {
                blocks.push(new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 48 })], spacing: { after: 80 } }));
                blocks.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: accentHex } }, spacing: { after: 240 } }));
            }
            if (includeDocToc && headings.length) {
                blocks.push(new Paragraph({ children: [new TextRun({ text: 'Table of Contents', bold: true, size: 26 })], spacing: { after: 100 } }));
                headings.forEach(h => blocks.push(new Paragraph({ children: [new TextRun({ text: (h.level === 1 ? '• ' : '– ') + h.title, size: 20 })], indent: { left: (h.level - 1) * 320 }, spacing: { after: 50 } })));
                blocks.push(new Paragraph({ thematicBreak: true, spacing: { before: 120, after: 200 } }));
            }

            const walk = (arr, lvl = 0) => {
                arr.forEach(tok => {
                    if (tok.type === 'heading') blocks.push(new Paragraph({ children: buildRuns(tok.tokens), heading: HeadingLevel['HEADING_' + Math.min(tok.depth, 6)], spacing: { before: 220, after: 100 } }));
                    else if (tok.type === 'paragraph') {
                        const raw = (tok.raw || '').trim();
                        if (/^\\$\\$[\\s\\S]+\\$\\$$/.test(raw)) {
                            blocks.push(new Paragraph({ children: [new TextRun({ text: tex2u(raw.replace(/^\\$\\$|\\$\\$$/g, '')), italics: true, font: 'Cambria Math', color: accentHex })], alignment: 'center', spacing: { before: 110, after: 150 } }));
                        } else {
                            blocks.push(new Paragraph({ children: buildRuns(tok.tokens), spacing: { after: 160 } }));
                        }
                    } else if (tok.type === 'blockquote') {
                        blocks.push(new Paragraph({ children: buildRuns(tok.tokens, { italics: true, color: '5C6B73' }), indent: { left: 420 }, border: { left: { style: BorderStyle.SINGLE, size: 16, color: accentHex, space: 10 } }, spacing: { after: 150 } }));
                    } else if (tok.type === 'list') {
                        tok.items.forEach(item => {
                            let runs = [];
                            item.tokens.forEach(it => { if (it.type === 'text') runs.push(...buildRuns(it.tokens || [{ type: 'text', raw: it.text }])); });
                            blocks.push(new Paragraph({ children: runs, numbering: { reference: tok.ordered ? 'ord' : 'unord', level: lvl }, spacing: { after: 70 } }));
                        });
                    } else if (tok.type === 'table') {
                        const rows = [new TableRow({ children: tok.header.map(c => new TableCell({ children: [new Paragraph({ children: buildRuns(c.tokens, { bold: true }) })], shading: { fill: 'ECE7E5' }, margins: { top: 80, bottom: 80, left: 100, right: 100 } })) })];
                        tok.rows.forEach(r => rows.push(new TableRow({ children: r.map(c => new TableCell({ children: [new Paragraph({ children: buildRuns(c.tokens) })], margins: { top: 80, bottom: 80, left: 100, right: 100 } })) })));
                        blocks.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
                        blocks.push(new Paragraph({ text: '' }));
                    } else if (tok.type === 'code') {
                        tok.text.split('\\n').forEach(ln => blocks.push(new Paragraph({ children: [new TextRun({ text: ln, font: 'JetBrains Mono', size: 18 })], shading: { type: 'clear', color: 'auto', fill: 'F0EDEC' }, spacing: { before: 0, after: 0 } })));
                        blocks.push(new Paragraph({ text: '' }));
                    } else if (tok.type === 'hr') {
                        blocks.push(new Paragraph({ thematicBreak: true, spacing: { before: 160, after: 160 } }));
                    }
                });
            };
            walk(tokens);

            const doc = new Document({
                numbering: { config: [
                    { reference: 'unord', levels: Array.from({ length: 6 }).map((_, i) => ({ level: i, format: 'bullet', text: '\\u2022', alignment: 'start', style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } } })) },
                    { reference: 'ord', levels: Array.from({ length: 6 }).map((_, i) => ({ level: i, format: 'decimal', text: '%' + (i + 1) + '.', alignment: 'start', style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } } })) }
                ]},
                sections: [{ properties: {}, children: blocks.length ? blocks : [new Paragraph('')] }]
            });
            const blob = await Packer.toBlob(doc);
            window.CanvasOS.downloadBlob(blob, getFilename('docx'));
            notify('Exported ' + getFilename('docx'), 'success');
        } catch (err) {
            console.error(err);
            notify('DOCX generation failed', 'error');
        }
    };

    const startSplit = (e) => { draggingSplit.current = true; e.preventDefault(); };
    useEffect(() => {
        const onMove = (e) => {
            if (!draggingSplit.current || !containerRef.current) return;
            const cx = e.touches ? e.touches[0].clientX : e.clientX;
            const cy = e.touches ? e.touches[0].clientY : e.clientY;
            const r = containerRef.current.getBoundingClientRect();
            const ratio = isCompact ? ((cy - r.top) / r.height) * 100 : ((cx - r.left) / r.width) * 100;
            if (ratio < 15) { draggingSplit.current = false; setViewMode('preview'); setSplitRatio(44); return; }
            if (ratio > 85) { draggingSplit.current = false; setViewMode('edit'); setSplitRatio(44); return; }
            setSplitRatio(ratio);
        };
        const onUp = () => { draggingSplit.current = false; };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onUp);
        };
    }, [isCompact]);

    return (
        <div ref={containerRef} className="df-zb flex flex-col h-full w-full bg-zb-bg text-zb-fg overflow-hidden relative">
            <style dangerouslySetInnerHTML={{ __html: [
                '.df-zb .doc-markdown { line-height: 1.7; color: var(--doc-text); font-family: var(--doc-font); }',
                '.df-zb .doc-markdown h1, .df-zb .doc-markdown h2, .df-zb .doc-markdown h3 { font-family: var(--doc-heading-font); color: var(--doc-heading); font-weight: 700; margin: 1.3em 0 0.45em; line-height: 1.25; }',
                '.df-zb .doc-markdown h1 { font-size: 1.9em; }',
                '.df-zb .doc-markdown h2 { font-size: 1.45em; }',
                '.df-zb .doc-markdown h3 { font-size: 1.2em; }',
                '.df-zb .doc-markdown p { margin: 0 0 13px; }',
                '.df-zb .doc-markdown a { color: var(--doc-accent); text-decoration: underline; }',
                '.df-zb .doc-markdown ul { list-style: disc; padding-left: 1.5em; margin: 0 0 13px; }',
                '.df-zb .doc-markdown ol { list-style: decimal; padding-left: 1.5em; margin: 0 0 13px; }',
                '.df-zb .doc-markdown blockquote { margin: 0 0 14px; padding: 8px 14px; border-left: 3.5px solid var(--doc-accent); background: var(--doc-quote-bg); color: var(--doc-quote-text); border-radius: 0 6px 6px 0; font-style: italic; }',
                '.df-zb .doc-markdown code { font-family: var(--font-mono); font-size: 0.85em; background: var(--doc-code-bg); padding: 0.14em 0.36em; border-radius: 4px; color: var(--doc-heading); }',
                '.df-zb .doc-markdown pre { background: var(--doc-code-bg); border: 1px solid var(--doc-border); border-radius: 8px; padding: 12px 14px; margin: 14px 0; overflow-x: auto; font-size: 12.5px; }',
                '.df-zb .doc-markdown pre code { background: none; padding: 0; }',
                '.df-zb .doc-markdown table { width: 100%; border-collapse: collapse; margin: 14px 0; font-family: var(--font-sans); font-size: 13px; }',
                '.df-zb .doc-markdown th, .df-zb .doc-markdown td { border: 1px solid var(--doc-border); padding: 8px 11px; text-align: left; }',
                '.df-zb .doc-markdown th { background: var(--doc-table-head); font-weight: 600; color: var(--doc-heading); }',
                '.df-zb .doc-markdown hr { border: none; border-top: 1px solid var(--doc-border); margin: 20px 0; }',
                '.df-zb .doc-markdown .zb-math-display { background: var(--doc-quote-bg); border-color: var(--doc-border); }',
                '.df-zb .mermaid-block { display: flex; justify-content: center; margin: 18px 0; overflow-x: auto; }',
                '.df-zb .pdf-pagebreak { border-top: 1px dashed var(--doc-border); margin: 26px 0; position: relative; }'
            ].join('\\n') }} />

            <input
                type="file"
                ref={fileInputRef}
                accept=".md,.txt,.markdown"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = (ev) => { setContent(ev.target.result); notify('Imported ' + f.name, 'success'); };
                    r.readAsText(f);
                    e.target.value = '';
                }}
            />

            {/* Header Toolbar */}
            <header className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] shrink-0 overflow-x-auto no-scrollbar z-30">
                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center bg-zb-bg p-0.5 rounded-lg border border-zb-border">
                        {['edit', 'split', 'preview'].map(m => (
                            <button key={m} onClick={() => setViewMode(m)} className={'px-2 py-1 rounded-md text-xs font-medium capitalize flex items-center gap-1 ' + (viewMode === m ? 'bg-zb-surface3 text-zb-strong' : 'text-zb-muted hover:text-zb-strong')}>
                                <i className={'fa-solid ' + (m === 'edit' ? 'fa-pen' : m === 'split' ? 'fa-columns' : 'fa-eye')}></i>
                                {!isCompact && <span>{m}</span>}
                            </button>
                        ))}
                    </div>
                    <button onClick={() => setShowTocSidebar(v => !v)} className={'zb-btn !h-[28px] !px-2 ' + (showTocSidebar ? 'border-[var(--zb-accent)] text-[var(--zb-accent-bright)] bg-[var(--zb-accent-soft)]' : '')} title="Toggle Outline">
                        <i className="fa-solid fa-list-ul text-[11px]"></i>
                        {!isCompact && <span>Outline</span>}
                        {headings.length > 0 && <span className="text-[10px] font-mono opacity-75">{headings.length}</span>}
                    </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative" ref={designRef}>
                        <button onClick={() => setShowDesign(v => !v)} className={'zb-btn !h-[28px] !px-2 ' + (showDesign ? 'border-[var(--zb-accent)] text-[var(--zb-accent-bright)] bg-[var(--zb-accent-soft)]' : '')}>
                            <i className="fa-solid fa-palette text-[11px]"></i>
                            {!isCompact && <span>Design</span>}
                        </button>
                        {showDesign && (
                            <div className="animate-zb-pop fixed sm:absolute right-2 sm:right-0 top-12 sm:top-[calc(100%+6px)] w-[min(290px,calc(100vw-24px))] bg-zb-surface border border-zb-border rounded-xl shadow-2xl p-3 z-[200] flex flex-col gap-3">
                                <div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-zb-muted mb-1.5">Paper Theme</div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {THEMES.map(t => (
                                            <button key={t.id} onClick={() => setThemeId(t.id)} className={'flex items-center gap-2 p-1.5 rounded-lg border text-left text-[11.5px] font-medium transition-colors ' + (themeId === t.id ? 'border-[var(--zb-accent)] bg-[var(--zb-accent-soft)] text-zb-strong' : 'border-zb-border hover:bg-zb-surface2 text-zb-fg')}>
                                                <span className="w-3 h-3 rounded-full shrink-0 border border-black/15" style={{ background: t.swatch }} />
                                                <span className="truncate">{t.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-zb-muted mb-1">Page</div>
                                        <select value={pageSizeId} onChange={e => setPageSizeId(e.target.value)} className="zb-input w-full !py-1 !text-xs">
                                            {Object.keys(PAGE_SIZES).map(k => <option key={k} value={k}>{PAGE_SIZES[k].label}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-zb-muted mb-1">Margins</div>
                                        <select value={marginId} onChange={e => setMarginId(e.target.value)} className="zb-input w-full !py-1 !text-xs">
                                            {Object.keys(MARGINS).map(k => <option key={k} value={k}>{MARGINS[k].label}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-zb-muted mb-1">Zoom: {zoom}%</div>
                                    <input type="range" min="60" max="135" step="5" value={zoom} onChange={e => setZoom(Number(e.target.value))} className="w-full accent-[var(--zb-accent)]" />
                                </div>
                                <div className="flex flex-col gap-1.5 pt-1 border-t border-[var(--zb-border-subtle)] text-xs text-zb-fg">
                                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={includeHeader} onChange={e => setIncludeHeader(e.target.checked)} /> Title header block</label>
                                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={includeDocToc} onChange={e => setIncludeDocToc(e.target.checked)} /> Table of Contents</label>
                                </div>
                            </div>
                        )}
                    </div>

                    <button onClick={() => fileInputRef.current.click()} className="zb-btn !h-[28px] !px-2" title="Import File"><i className="fa-solid fa-upload text-[11px]"></i></button>
                    <button onClick={exportMD} className="zb-btn !h-[28px] !px-2">MD</button>
                    <button onClick={exportPDF} className="zb-btn !h-[28px] !px-2" title="Vector Selectable PDF">
                        <i className="fa-solid fa-file-pdf text-[var(--zb-red)] text-[11px]"></i> PDF
                    </button>
                    <button onClick={exportDOCX} disabled={!docxReady} className="zb-btn zb-btn-primary !h-[28px] !px-2.5">DOCX</button>
                </div>
            </header>

            {/* Body */}
            <main className={'flex-1 flex min-h-0 min-w-0 relative overflow-hidden ' + (isCompact ? 'flex-col' : 'flex-row')}>
                {/* Outline Sidebar (overlay on compact widths) */}
                {showTocSidebar && (
                    <aside className={'bg-zb-dim border-zb-border flex flex-col shrink-0 z-20 ' + (isCompact ? 'w-full max-h-44 border-b' : 'w-56 border-r')}>
                        <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--zb-border-subtle)] text-xs font-semibold text-zb-strong">
                            <span>Outline</span>
                            <button onClick={() => setShowTocSidebar(false)} className="text-zb-muted hover:text-zb-strong"><i className="fa-solid fa-xmark"></i></button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-xs">
                            {headings.length === 0 ? (
                                <div className="p-3 text-center text-zb-muted text-[11px]">Add # headings to populate outline.</div>
                            ) : headings.map((h, i) => (
                                <button key={h.slug + '-' + i} onClick={() => scrollToHeading(h.slug)}
                                    style={{ paddingLeft: Math.max(8, (h.level - 1) * 12 + 8) }}
                                    className="w-full text-left py-1.5 pr-2 rounded-md hover:bg-zb-surface2 text-zb-fg truncate transition-colors">
                                    {h.title}
                                </button>
                            ))}
                        </div>
                    </aside>
                )}

                {/* Source Editor */}
                <div style={{ flexBasis: viewMode === 'split' ? (splitRatio + '%') : '100%', display: viewMode === 'preview' ? 'none' : 'flex' }}
                     className="flex-col min-h-0 min-w-0 bg-zb-bg border-[var(--zb-border-subtle)] shrink-0">
                    <textarea
                        value={content}
                        onChange={e => setContent(e.target.value)}
                        spellCheck="false"
                        placeholder="Write or paste Markdown, Mermaid diagrams, and \\\\( LaTeX \\\\) equations..."
                        className="flex-1 w-full p-4 sm:p-5 bg-transparent text-zb-strong font-mono text-[13px] leading-[1.66] resize-none outline-none overflow-y-auto min-h-0 placeholder:text-zb-muted/60"
                    />
                </div>

                {viewMode === 'split' && (
                    <div onMouseDown={startSplit} onTouchStart={startSplit}
                         className={'flex-none flex items-center justify-center bg-zb-border/50 hover:bg-[var(--zb-accent)] transition-colors z-10 ' + (isCompact ? 'w-full h-2 cursor-row-resize' : 'w-1.5 h-full cursor-col-resize')}>
                        <div className={'rounded-full bg-zb-muted/60 ' + (isCompact ? 'w-8 h-0.5' : 'w-0.5 h-8')} />
                    </div>
                )}

                {/* Paper Preview Canvas */}
                <div style={{ flexBasis: viewMode === 'split' ? ((100 - splitRatio) + '%') : '100%', display: viewMode === 'edit' ? 'none' : 'flex' }}
                     className="flex-1 flex-col min-h-0 min-w-0 bg-zb-dim overflow-auto p-4 sm:p-7">
                    {!content.trim() ? (
                        <div className="m-auto flex flex-col items-center gap-3 text-center text-zb-muted max-w-xs">
                            <i className="fa-regular fa-file-lines text-3xl opacity-50"></i>
                            <p className="text-sm">Import Markdown or load a sample with Mermaid diagrams & equations.</p>
                            <div className="flex gap-2">
                                <button onClick={() => fileInputRef.current.click()} className="zb-btn">Import</button>
                                <button onClick={() => setContent(SAMPLE_MD)} className="zb-btn zb-btn-primary">Load Sample</button>
                            </div>
                        </div>
                    ) : (
                        <div className="mx-auto" style={{ width: '100%', maxWidth: pageSize.pxWidth + 'px', transform: zoom === 100 ? 'none' : ('scale(' + (zoom / 100) + ')'), transformOrigin: 'top center' }}>
                            <div
                                ref={pageRef}
                                className="rounded-md shadow-xl border border-black/10 transition-colors"
                                style={Object.assign({ padding: 'clamp(20px, 5%, ' + margin.px + 'px)', background: docTheme.vars['--doc-bg'], minHeight: '600px' }, docTheme.vars)}
                            >
                                {includeHeader && (
                                    <div style={{ marginBottom: 22 }}>
                                        <h1 style={{ fontFamily: docTheme.vars['--doc-heading-font'], color: docTheme.vars['--doc-heading'], fontSize: '2em', fontWeight: 700, margin: 0 }}>{title || 'Untitled Document'}</h1>
                                        <div style={{ height: 3, width: 52, background: docTheme.vars['--doc-accent'], marginTop: 8, borderRadius: 2 }} />
                                    </div>
                                )}

                                {includeDocToc && headings.length > 0 && (
                                    <nav className="doc-toc-container my-4 p-3.5 rounded-lg border" style={{ background: docTheme.vars['--doc-quote-bg'], borderColor: docTheme.vars['--doc-border'] }}>
                                        <div className="text-xs font-bold mb-2" style={{ color: docTheme.vars['--doc-heading'] }}>Table of Contents</div>
                                        <div className="flex flex-col gap-1 text-xs">
                                            {headings.map((h, i) => (
                                                <a key={i} href={'#' + h.slug} onClick={e => { e.preventDefault(); scrollToHeading(h.slug); }}
                                                   style={{ paddingLeft: (h.level - 1) * 14, color: docTheme.vars['--doc-text'] }}
                                                   className="no-underline hover:underline truncate">
                                                    {h.title}
                                                </a>
                                            ))}
                                        </div>
                                    </nav>
                                )}

                                <div className="doc-markdown" dangerouslySetInnerHTML={{ __html: htmlContent }} />
                            </div>
                        </div>
                    )}
                </div>
            </main>

            <footer className="flex items-center justify-between gap-2 px-3 py-1 bg-zb-surface2 border-t border-[var(--zb-border-subtle)] text-[11px] font-mono text-zb-muted shrink-0">
                <span>{docTheme.name} · {pageSize.label}</span>
                <span>{stats.words} words · {stats.eqs} eq · ~{stats.pages}p · ~{stats.readMin}m</span>
            </footer>
        </div>
    );
};

return DocForgeApp;
`;