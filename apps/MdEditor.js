window.CanvasApps['MdEditor'] = `
const { useState, useEffect, useRef, useMemo } = React;

const TICK = String.fromCharCode(96);
const FENCE = TICK + TICK + TICK;

const SAMPLE_MD = [
    '# Zenbones Notes',
    '',
    'Write cleanly in Markdown with **true vector PDF export**, Mermaid diagrams, interactive tables, and full LaTeX support.',
    '',
    '## Architecture Diagram (Vector SVG)',
    '',
    FENCE + 'mermaid',
    'graph LR',
    '    A[Markdown] --> B[Math Tokenizer]',
    '    B --> C[Marked + Mermaid]',
    '    C --> D[Live Preview]',
    '    D --> E[Vector PDF / DOCX]',
    FENCE,
    '',
    '## Equations (All Delimiters Supported)',
    '',
    'Inline with parens: \\\\( E = mc^2 \\\\) and with dollar signs: $ \\\\nabla \\\\cdot \\\\mathbf{E} = \\\\frac{\\\\rho}{\\\\varepsilon_0} $.',
    '',
    'Display block with brackets:',
    '',
    '\\\\[',
    '\\\\int_{-\\\\infty}^{\\\\infty} e^{-x^2} \\\\, dx = \\\\sqrt{\\\\pi}',
    '\\\\]',
    '',
    'Display block with double dollars:',
    '',
    '$$',
    'f(x) = \\\\sum_{n=0}^{\\\\infty} \\\\frac{f^{(n)}(a)}{n!}(x - a)^n',
    '$$',
    '',
    '## Code Block (Math delimiters inside code stay literal)',
    '',
    FENCE + 'javascript',
    '// Literally preserved: \\\\(x + y\\\\) and $price',
    'const softmax = (xs) => {',
    '    const m = Math.max(...xs);',
    '    const exps = xs.map(x => Math.exp(x - m));',
    '    const sum = exps.reduce((a, b) => a + b, 0);',
    '    return exps.map(v => v / sum);',
    '};',
    FENCE,
    '',
    '## Interactive Table (Click any cell to edit)',
    '',
    '| Feature | Status | Notes |',
    '| --- | --- | --- |',
    '| \\\\( \\\\LaTeX \\\\) delimiters | Ready | Parens, brackets, and dollars |',
    '| Vector PDF Export | Fixed | Android & Desktop selectable text |',
    '| Zenbones Theme | Synced | Dark & Light palettes |',
    ''
].join('\\n');

const MDEditorApp = ({ data, onUpdate, title }) => {
    const [markdown, setMarkdown] = useState((data && typeof data.content === 'string') ? data.content : '');
    const [htmlContent, setHtmlContent] = useState('');
    const [viewMode, setViewMode] = useState('split');
    const [splitRatio, setSplitRatio] = useState(50);
    const [isCompact, setIsCompact] = useState(false);

    const [previewFont, setPreviewFont] = useState('"Newsreader", "Lora", Georgia, serif');
    const [pdfOrientation, setPdfOrientation] = useState('auto');
    const [showFindReplace, setShowFindReplace] = useState(false);
    const [showFmtBar, setShowFmtBar] = useState(false);
    const [findText, setFindText] = useState('');
    const [replaceText, setReplaceText] = useState('');
    const [matchMode, setMatchMode] = useState('exact');
    const [docxReady, setDocxReady] = useState(!!window.docx);
    const [mermaidReady, setMermaidReady] = useState(!!window.mermaid);
    const [uiTheme, setUiTheme] = useState(window.CanvasOS ? window.CanvasOS.theme : 'dark');
    const [lastLoadedFile, setLastLoadedFile] = useState(null);
    const [activeCell, setActiveCell] = useState(null);

    const fileInputRef = useRef(null);
    const containerRef = useRef(null);
    const previewRef = useRef(null);
    const editorRef = useRef(null);
    const isDragging = useRef(false);
    const onUpdateRef = useRef(onUpdate);
    onUpdateRef.current = onUpdate;

    const notify = (msg, type) => {
        if (window.CanvasOS) window.CanvasOS.notify(msg, type);
    };

    // Sync live Zenbones theme so Mermaid diagrams recolor automatically
    useEffect(() => {
        if (!window.CanvasOS || !window.CanvasOS.onThemeChange) return;
        return window.CanvasOS.onThemeChange((next) => setUiTheme(next));
    }, []);

    // Lazy-load docx & mermaid engines once per session
    useEffect(() => {
        const loadScript = (src, isAvailable, onReady) => {
            if (isAvailable()) { onReady(); return; }
            const existing = document.querySelector('script[src="' + src + '"]');
            if (existing) {
                existing.addEventListener('load', () => { if (isAvailable()) onReady(); }, { once: true });
                return;
            }
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = () => { if (isAvailable()) onReady(); };
            document.head.appendChild(s);
        };

        loadScript('https://cdn.jsdelivr.net/npm/docx@7.8.2/build/index.js', () => !!window.docx, () => setDocxReady(true));
        loadScript('https://cdn.jsdelivr.net/npm/mermaid@10.9.0/dist/mermaid.min.js', () => !!window.mermaid, () => setMermaidReady(true));
    }, []);

    // Zenbones-themed Mermaid initializer (htmlLabels:false across all diagram types + solid opaque print colors)
    const initMermaid = (isDarkPaper, forPrint) => {
        if (!window.mermaid) return;
        const dark = Boolean(isDarkPaper && !forPrint);
        const labelFont = forPrint ? 'Arial, Helvetica, sans-serif' : 'Inter, system-ui, sans-serif';
        const useMax = !forPrint;
        window.mermaid.initialize({
            startOnLoad: false,
            securityLevel: 'loose',
            theme: 'base',
            htmlLabels: false,
            flowchart: {
                useMaxWidth: useMax,
                htmlLabels: false,
                curve: 'basis',
                nodeSpacing: 36,
                rankSpacing: 38,
                padding: 12
            },
            sequence: { useMaxWidth: useMax, htmlLabels: false },
            class: { useMaxWidth: useMax, htmlLabels: false },
            state: { useMaxWidth: useMax, htmlLabels: false },
            er: { useMaxWidth: useMax, htmlLabels: false },
            gantt: { useMaxWidth: useMax, htmlLabels: false },
            mindmap: { useMaxWidth: useMax, htmlLabels: false },
            themeVariables: {
                darkMode: dark,
                fontFamily: labelFont,
                fontSize: '13px',
                background: dark ? '#1C1917' : '#FFFFFF',
                primaryColor: dark ? '#2B2622' : (forPrint ? '#F2F0EE' : '#F0EDEC'),
                primaryTextColor: dark ? '#D7DCE0' : '#192126',
                primaryBorderColor: dark ? '#6099C0' : '#286486',
                lineColor: dark ? '#6099C0' : '#286486',
                secondaryColor: dark ? '#231F1C' : '#ECE7E5',
                tertiaryColor: dark ? '#1C1917' : '#F7F5F4',
                mainBkg: dark ? '#2B2622' : (forPrint ? '#F2F0EE' : '#F0EDEC'),
                nodeBorder: dark ? '#6099C0' : '#286486',
                nodeTextColor: dark ? '#D7DCE0' : '#192126',
                clusterBkg: dark ? '#231F1C' : (forPrint ? '#F7F5F4' : '#F7F5F4'),
                clusterBorder: dark ? '#403833' : '#CFC1BA',
                titleColor: dark ? '#D7DCE0' : '#192126',
                edgeLabelBackground: dark ? '#1C1917' : '#FFFFFF'
            }
        });
    };

    const hslToRgb = (h, s, l) => {
        const hh = ((h % 360) + 360) % 360;
        const ss = Math.max(0, Math.min(1, s));
        const ll = Math.max(0, Math.min(1, l));
        const c = (1 - Math.abs(2 * ll - 1)) * ss;
        const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
        const m = ll - c / 2;
        let r = 0, g = 0, b = 0;
        if (hh < 60) { r = c; g = x; }
        else if (hh < 120) { r = x; g = c; }
        else if (hh < 180) { g = c; b = x; }
        else if (hh < 240) { g = x; b = c; }
        else if (hh < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
    };

    const parseSvgColor = (raw) => {
        const s = String(raw || '').trim().toLowerCase();
        if (!s || s === 'none' || s === 'currentcolor' || s === 'inherit' || s.startsWith('url(')) return null;
        if (s === 'transparent') return { r: 255, g: 255, b: 255, a: 0 };
        if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
        if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };

        if (s[0] === '#') {
            const hex = s.slice(1);
            if (hex.length === 3 || hex.length === 4) {
                const r = parseInt(hex[0] + hex[0], 16);
                const g = parseInt(hex[1] + hex[1], 16);
                const b = parseInt(hex[2] + hex[2], 16);
                const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
                return isNaN(r) ? null : { r, g, b, a };
            }
            if (hex.length === 6 || hex.length === 8) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
                return isNaN(r) ? null : { r, g, b, a };
            }
            return null;
        }

        const rgbM = s.match(/^rgba?\\(([^)]+)\\)$/i);
        if (rgbM) {
            const parts = rgbM[1].replace(/\\//g, ' ').split(/[\\s,]+/).filter(Boolean);
            if (parts.length < 3) return null;
            const ch = (v) => v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v);
            const r = ch(parts[0]), g = ch(parts[1]), b = ch(parts[2]);
            const a = parts[3] !== undefined ? (parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3])) : 1;
            return (isNaN(r) || isNaN(g) || isNaN(b) || isNaN(a)) ? null : { r, g, b, a };
        }

        const hslM = s.match(/^hsla?\\(([^)]+)\\)$/i);
        if (hslM) {
            const parts = hslM[1].replace(/\\//g, ' ').split(/[\\s,]+/).filter(Boolean);
            if (parts.length < 3) return null;
            const rgb = hslToRgb(parseFloat(parts[0]), parseFloat(parts[1]) / 100, parseFloat(parts[2]) / 100);
            const a = parts[3] !== undefined ? (parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3])) : 1;
            return isNaN(a) ? null : { r: rgb.r, g: rgb.g, b: rgb.b, a };
        }
        return null;
    };

    const blendColorOnWhite = (r, g, b, a) => {
        const alpha = Math.max(0, Math.min(1, a));
        const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
        const h2 = (n) => clamp(n).toString(16).padStart(2, '0');
        return '#' + h2(r * alpha + 255 * (1 - alpha)) + h2(g * alpha + 255 * (1 - alpha)) + h2(b * alpha + 255 * (1 - alpha));
    };

    const toOpaqueSvgPaint = (rawColor, extraAlpha) => {
        const parsed = parseSvgColor(rawColor);
        if (!parsed) return null;
        const a = parsed.a * (typeof extraAlpha === 'number' ? extraAlpha : 1);
        if (a <= 0.01) return 'none';
        return blendColorOnWhite(parsed.r, parsed.g, parsed.b, a);
    };

    const extractFoLines = (fo) => {
        const lines = [''];
        const walk = (node) => {
            if (node.nodeType === 3) {
                lines[lines.length - 1] += node.nodeValue || '';
                return;
            }
            if (node.nodeType !== 1) return;
            const tag = node.tagName.toUpperCase();
            if (tag === 'BR') { lines.push(''); return; }
            const isBlock = /^(DIV|P|LI|H[1-6]|TR)$/.test(tag);
            if (isBlock && lines[lines.length - 1].trim() !== '') lines.push('');
            Array.from(node.childNodes).forEach(walk);
            if (isBlock && lines[lines.length - 1].trim() !== '') lines.push('');
        };
        Array.from(fo.childNodes).forEach(walk);
        return lines.map(l => l.replace(/\\s+/g, ' ').trim()).filter(Boolean);
    };

    const readSvgViewBox = (svg) => {
        const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\\s,]+/).map(Number);
        if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) return { vbW: vb[2], vbH: vb[3] };
        const w = parseFloat(svg.getAttribute('width') || '0');
        const h = parseFloat(svg.getAttribute('height') || '0');
        if (w > 0 && h > 0) {
            svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
            return { vbW: w, vbH: h };
        }
        return { vbW: 0, vbH: 0 };
    };

    // Strip filters/masks/clip-paths/opacity/rgba and convert every <foreignObject> (incl. multi-line) to native SVG <text>/<tspan>
    const sanitizeSvgForVectorPdf = (svg, maxW, maxH) => {
        if (!svg) return;
        const limitW = maxW || 650;
        const limitH = maxH || 820;

        svg.querySelectorAll('filter, feDropShadow, feGaussianBlur, feOffset, feBlend, feColorMatrix, mask, clipPath').forEach(el => {
            if (el.parentNode) el.parentNode.removeChild(el);
        });

        svg.querySelectorAll('style').forEach(st => {
            let css = st.textContent || '';
            css = css.replace(/filter\\s*:[^;}]+;?/gi, '');
            css = css.replace(/box-shadow\\s*:[^;}]+;?/gi, '');
            css = css.replace(/text-shadow\\s*:[^;}]+;?/gi, '');
            css = css.replace(/mask(?:-image)?\\s*:[^;}]+;?/gi, '');
            css = css.replace(/clip-path\\s*:[^;}]+;?/gi, '');
            css = css.replace(/drop-shadow\\([^)]*\\)/gi, 'none');
            css = css.replace(/(?:fill-|stroke-)?opacity\\s*:[^;}]+;?/gi, '');
            css = css.replace(/(?:rgba?|hsla?)\\(\\s*[^)]+\\)/gi, (m) => {
                const opaque = toOpaqueSvgPaint(m, 1);
                return opaque || '#ECE7E5';
            });
            css = css.replace(/(fill|stroke)\\s*:\\s*transparent/gi, '$1:none');
            st.textContent = css;
        });

        // 1) Convert every <foreignObject> (incl. multi-line <br/> / <div> labels & edge labels) to native vector <text> + <tspan>
        const svgNS = 'http://www.w3.org/2000/svg';
        Array.from(svg.querySelectorAll('foreignObject')).forEach(fo => {
            const lines = extractFoLines(fo);
            if (!lines.length) {
                if (fo.parentNode) fo.parentNode.removeChild(fo);
                return;
            }
            const w = parseFloat(fo.getAttribute('width') || '0') || 0;
            const h = parseFloat(fo.getAttribute('height') || '0') || 0;
            const x = parseFloat(fo.getAttribute('x') || '0') || 0;
            const y = parseFloat(fo.getAttribute('y') || '0') || 0;
            const cx = +(x + w / 2).toFixed(2);
            const cy = +(y + h / 2).toFixed(2);

            const foHtml = fo.innerHTML || '';
            const isBold = Boolean(fo.querySelector('b, strong, h1, h2, h3, th')) || /font-weight\\s*:\\s*(bold|[6-9]00)/i.test(fo.getAttribute('style') || foHtml);
            const fsMatch = (fo.getAttribute('style') || foHtml).match(/font-size\\s*:\\s*([\\d.]+)px/i);
            const fontSize = fsMatch ? Math.max(9, Math.min(20, parseFloat(fsMatch[1]))) : 12;

            const t = document.createElementNS(svgNS, 'text');
            t.setAttribute('x', String(cx));
            t.setAttribute('y', String(cy));
            t.setAttribute('text-anchor', 'middle');
            t.setAttribute('dominant-baseline', 'central');
            t.setAttribute('fill', '#192126');
            t.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
            t.setAttribute('font-size', String(fontSize));
            if (isBold) t.setAttribute('font-weight', '700');

            if (lines.length === 1) {
                t.textContent = lines[0];
            } else {
                const lineH = fontSize * 1.25;
                const startY = cy - ((lines.length - 1) * lineH) / 2;
                lines.forEach((line, idx) => {
                    const ts = document.createElementNS(svgNS, 'tspan');
                    ts.setAttribute('x', String(cx));
                    ts.setAttribute('y', String(+(startY + idx * lineH).toFixed(2)));
                    ts.setAttribute('text-anchor', 'middle');
                    ts.setAttribute('dominant-baseline', 'central');
                    ts.textContent = line;
                    t.appendChild(ts);
                });
            }
            if (fo.parentNode) fo.parentNode.replaceChild(t, fo);
        });

        // 2) Recursively flatten opacity/fill-opacity/stroke-opacity/rgba/hsla into solid opaque hex paints & strip raster triggers
        const walkEl = (el, parentOpacity) => {
            if (!el || el.nodeType !== 1) return;
            const tag = el.tagName.toLowerCase();
            if (tag === 'style' || tag === 'defs' || tag === 'marker') return;

            el.removeAttribute('filter');
            el.removeAttribute('mask');
            el.removeAttribute('clip-path');

            const styleMap = {};
            const rawStyle = el.getAttribute('style') || '';
            if (rawStyle) {
                rawStyle.split(';').forEach(decl => {
                    const col = decl.indexOf(':');
                    if (col === -1) return;
                    const k = decl.slice(0, col).trim().toLowerCase();
                    const v = decl.slice(col + 1).trim();
                    if (k && v) styleMap[k] = v;
                });
            }

            const parseOp = (v) => {
                if (v === null || v === undefined || v === '') return 1;
                const n = parseFloat(v);
                return isNaN(n) ? 1 : Math.max(0, Math.min(1, n));
            };

            const localOp = styleMap['opacity'] !== undefined
                ? parseOp(styleMap['opacity'])
                : (el.hasAttribute('opacity') ? parseOp(el.getAttribute('opacity')) : 1);
            const effOp = parentOpacity * localOp;

            // Remove completely invisible elements instead of exposing solid black fills when stripping opacity
            if (tag !== 'svg' && effOp <= 0.01) {
                if (el.parentNode) el.parentNode.removeChild(el);
                return;
            }

            const fillOp = styleMap['fill-opacity'] !== undefined
                ? parseOp(styleMap['fill-opacity'])
                : (el.hasAttribute('fill-opacity') ? parseOp(el.getAttribute('fill-opacity')) : 1);
            const strokeOp = styleMap['stroke-opacity'] !== undefined
                ? parseOp(styleMap['stroke-opacity'])
                : (el.hasAttribute('stroke-opacity') ? parseOp(el.getAttribute('stroke-opacity')) : 1);

            const fillVal = styleMap['fill'] !== undefined ? styleMap['fill'] : el.getAttribute('fill');
            if (fillVal !== null && fillVal !== undefined) {
                const opaqueFill = toOpaqueSvgPaint(fillVal, effOp * fillOp);
                if (opaqueFill) {
                    if (styleMap['fill'] !== undefined) styleMap['fill'] = opaqueFill;
                    else el.setAttribute('fill', opaqueFill);
                }
            }

            const strokeVal = styleMap['stroke'] !== undefined ? styleMap['stroke'] : el.getAttribute('stroke');
            if (strokeVal !== null && strokeVal !== undefined) {
                const opaqueStroke = toOpaqueSvgPaint(strokeVal, effOp * strokeOp);
                if (opaqueStroke) {
                    if (styleMap['stroke'] !== undefined) styleMap['stroke'] = opaqueStroke;
                    else el.setAttribute('stroke', opaqueStroke);
                }
            }

            if (tag === 'text' || tag === 'tspan') {
                if (styleMap['font-family']) styleMap['font-family'] = 'Arial, Helvetica, sans-serif';
                else el.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
            }

            el.removeAttribute('opacity');
            el.removeAttribute('fill-opacity');
            el.removeAttribute('stroke-opacity');

            ['filter', 'mask', 'clip-path', 'box-shadow', 'text-shadow', 'opacity', 'fill-opacity', 'stroke-opacity', 'mix-blend-mode', 'will-change'].forEach(k => {
                delete styleMap[k];
            });

            const nextStyle = Object.keys(styleMap).map(k => k + ':' + styleMap[k]).join(';');
            if (nextStyle) el.setAttribute('style', nextStyle);
            else el.removeAttribute('style');

            Array.from(el.children).forEach(child => walkEl(child, effOp));
        };
        walkEl(svg, 1);

        // 3) Scale proportionally against BOTH width & height WITHOUT upscaling small diagrams
        const { vbW, vbH } = readSvgViewBox(svg);
        if (vbW > 0 && vbH > 0) {
            const fitScale = Math.min(1, limitW / vbW, limitH / vbH);
            const targetW = Math.max(1, Math.round(vbW * fitScale));
            const targetH = Math.max(1, Math.round(vbH * fitScale));
            svg.setAttribute('width', String(targetW));
            svg.setAttribute('height', String(targetH));
            svg.style.width = targetW + 'px';
            svg.style.height = targetH + 'px';
        } else {
            svg.removeAttribute('height');
            svg.style.height = 'auto';
        }
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.style.maxWidth = '100%';
        svg.style.display = 'block';
        svg.style.margin = '0 auto';
        svg.style.overflow = 'visible';
    };

    const mapPrintFont = (fontVal) => {
        const f = String(fontVal || '').toLowerCase();
        if (f.includes('mono') || f.includes('courier')) return '"Courier New", Consolas, monospace';
        if (f.includes('inter') || f.includes('sans')) return 'Arial, Helvetica, sans-serif';
        return 'Georgia, "Times New Roman", serif';
    };

    const makeMdRenderer = () => {
        const renderer = new window.marked.Renderer();
        const origCode = renderer.code.bind(renderer);
        renderer.code = function (tokenOrText, lang, isEsc) {
            const text = (typeof tokenOrText === 'object' && tokenOrText !== null) ? tokenOrText.text : tokenOrText;
            const language = (typeof tokenOrText === 'object' && tokenOrText !== null) ? tokenOrText.lang : lang;
            const cleanLang = String(language || '').trim().split(/\\s+/)[0].toLowerCase();
            if (cleanLang === 'mermaid') {
                return '<div class="mermaid-block" data-mermaid="' + encodeURIComponent(String(text || '')) + '">' +
                       '<div class="mermaid-output">Rendering diagram...</div>' +
                       '</div>';
            }
            return origCode.call(this, tokenOrText, lang, isEsc);
        };
        return renderer;
    };

    // Persist markdown back to OS shell
    useEffect(() => {
        const timer = setTimeout(() => {
            if (onUpdateRef.current) onUpdateRef.current({ content: markdown });
        }, 120);
        return () => clearTimeout(timer);
    }, [markdown]);

    // Handle file opened from dock
    useEffect(() => {
        if (data && data.fileData && data.fileData !== lastLoadedFile) {
            setMarkdown(data.fileData);
            setLastLoadedFile(data.fileData);
        }
    }, [data && data.fileData]);

    useEffect(() => {
        if (viewMode === 'edit') setActiveCell(null);
    }, [viewMode]);

    // Container-based responsiveness (adapts to pane width, not viewport)
    useEffect(() => {
        if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(entries => {
            for (const entry of entries) {
                setIsCompact(entry.contentRect.width < 660);
            }
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    // Document stats
    const stats = useMemo(() => {
        const trimmed = (markdown || '').trim();
        const words = trimmed ? trimmed.split(/\\s+/).length : 0;
        const lines = markdown ? markdown.split('\\n').length : 1;
        const readMin = Math.max(1, Math.round(words / 200));
        const equations = window.CanvasOS ? window.CanvasOS.countMath(markdown) : 0;
        return { words, chars: markdown.length, lines, readMin, equations };
    }, [markdown]);

    // Convert editable table cell HTML back to compact markdown
    const htmlToMd = (html) => {
        let text = String(html || '');
        text = text.replace(/<strong[^>]*>([\\s\\S]*?)<\\/strong>/gi, '**$1**');
        text = text.replace(/<b[^>]*>([\\s\\S]*?)<\\/b>/gi, '**$1**');
        text = text.replace(/<em[^>]*>([\\s\\S]*?)<\\/em>/gi, '*$1*');
        text = text.replace(/<i[^>]*>([\\s\\S]*?)<\\/i>/gi, '*$1*');
        text = text.replace(/<code[^>]*>([\\s\\S]*?)<\\/code>/gi, TICK + '$1' + TICK);
        text = text.replace(/<br\\s*\\/?>/gi, ' ');
        text = text.replace(/<[^>]*>?/gm, '');
        const ta = document.createElement('textarea');
        ta.innerHTML = text;
        return ta.value.replace(/\\r?\\n/g, ' ').replace(/\\|/g, '\\\\|').trim() || ' ';
    };

    const syncTableToMarkdown = (tableNode, tableIndex) => {
        const headers = Array.from(tableNode.querySelectorAll('thead th')).map(th => htmlToMd(th.innerHTML));
        const rows = Array.from(tableNode.querySelectorAll('tbody tr')).map(tr =>
            Array.from(tr.querySelectorAll('td')).map(td => htmlToMd(td.innerHTML))
        );

        setMarkdown(prevMd => {
            try {
                if (!window.marked) return prevMd;
                const tokens = window.marked.lexer(prevMd);
                const tableTokens = tokens.filter(t => t.type === 'table');
                if (tableIndex >= tableTokens.length) return prevMd;

                let newMd = prevMd;
                let cursor = 0;
                for (let i = 0; i <= tableIndex; i++) {
                    const tok = tableTokens[i];
                    const idx = newMd.indexOf(tok.raw, cursor);
                    if (idx !== -1) {
                        if (i === tableIndex) {
                            const m = tok.raw.match(/^(\\s*)([\\s\\S]*?)(\\s*)$/);
                            const lead = m ? m[1] : '';
                            const trail = m ? m[3] : '\\n\\n';
                            let md = lead + '| ' + headers.join(' | ') + ' |\\n';
                            md += '| ' + headers.map(() => '---').join(' | ') + ' |\\n';
                            rows.forEach(r => { md += '| ' + r.join(' | ') + ' |\\n'; });
                            md = md.trimEnd() + trail;
                            newMd = newMd.slice(0, idx) + md + newMd.slice(idx + tok.raw.length);
                            break;
                        }
                        cursor = idx + tok.raw.length;
                    }
                }
                return newMd;
            } catch (e) {
                return prevMd;
            }
        });
    };

    const modifyTable = (action) => {
        if (!activeCell) return;
        const { tableNode, tableIndex, rowIndex, colIndex } = activeCell;
        if (!tableNode || !document.body.contains(tableNode)) {
            setActiveCell(null);
            return;
        }

        const thead = tableNode.querySelector('thead');
        const tbody = tableNode.querySelector('tbody');
        if (!thead || !tbody) return;
        const headRow = thead.querySelector('tr');
        if (!headRow) return;
        const allTrs = [headRow, ...Array.from(tbody.querySelectorAll('tr'))];
        let modified = false;

        if (action === 'deleteRow') {
            if (rowIndex === -1) { notify('Cannot delete header row', 'error'); return; }
            const tr = tbody.querySelectorAll('tr')[rowIndex];
            if (tr) { tr.remove(); modified = true; }
            setActiveCell(null);
        } else if (action === 'insertRowAbove' || action === 'insertRowBelow') {
            const newTr = document.createElement('tr');
            for (let i = 0; i < allTrs[0].children.length; i++) {
                const td = document.createElement('td');
                td.innerText = ' ';
                newTr.appendChild(td);
            }
            if (rowIndex === -1) {
                tbody.insertBefore(newTr, tbody.firstChild);
            } else {
                const refTr = tbody.querySelectorAll('tr')[rowIndex];
                if (refTr) {
                    if (action === 'insertRowAbove') tbody.insertBefore(newTr, refTr);
                    else refTr.after(newTr);
                }
            }
            modified = true;
        } else if (action === 'deleteCol') {
            if (allTrs[0].children.length <= 1) { notify('Cannot delete last column', 'error'); return; }
            allTrs.forEach(tr => { if (tr.children[colIndex]) tr.children[colIndex].remove(); });
            modified = true;
            setActiveCell(null);
        } else if (action === 'insertColLeft' || action === 'insertColRight') {
            allTrs.forEach((tr, ri) => {
                const cell = document.createElement(ri === 0 ? 'th' : 'td');
                cell.innerText = ' ';
                const refCell = tr.children[colIndex];
                if (refCell) {
                    if (action === 'insertColLeft') tr.insertBefore(cell, refCell);
                    else refCell.after(cell);
                }
            });
            modified = true;
        }

        if (modified) syncTableToMarkdown(tableNode, tableIndex);
    };

    // Bulletproof Markdown + Math + Mermaid Placeholder Rendering
    useEffect(() => {
        if (!window.marked || !window.DOMPurify || !window.CanvasOS) return;
        try {
            const { text: protectedMd, mathTokens } = window.CanvasOS.extractMath(markdown);
            const rawHtml = window.marked.parse(protectedMd, { renderer: makeMdRenderer(), gfm: true, breaks: false });
            const cleanHtml = window.DOMPurify.sanitize(rawHtml, {
                ADD_ATTR: ['target', 'class', 'style', 'data-mermaid']
            });
            const finalHtml = window.CanvasOS.restoreMath(cleanHtml, mathTokens);
            setHtmlContent(finalHtml);
        } catch (err) {
            console.error('Markdown parse error:', err);
        }
    }, [markdown]);

    // Theme-aware Vector Mermaid Rendering (reacts to Zenbones Dark / Light toggle!)
    useEffect(() => {
        const root = previewRef.current;
        if (!root || !htmlContent) return;
        const blocks = root.querySelectorAll('.mermaid-block');
        if (!blocks.length) return;
        if (!mermaidReady || !window.mermaid) return;

        let cancelled = false;
        const run = async () => {
            try { initMermaid(uiTheme === 'dark', false); } catch (e) {}
            for (let i = 0; i < blocks.length; i++) {
                if (cancelled) return;
                const blk = blocks[i];
                const out = blk.querySelector('.mermaid-output');
                const code = decodeURIComponent(blk.getAttribute('data-mermaid') || '');
                if (!out || !code.trim()) continue;
                const rid = 'md-mmd-' + Date.now() + '-' + i;
                try {
                    const res = await window.mermaid.render(rid, code);
                    if (!cancelled && out) {
                        out.innerHTML = res.svg;
                        const svg = out.querySelector('svg');
                        if (svg) {
                            svg.removeAttribute('height');
                            svg.style.maxWidth = '100%';
                            svg.style.height = 'auto';
                            svg.style.display = 'block';
                            svg.style.margin = '0 auto';
                        }
                    }
                } catch (err) {
                    if (!cancelled && out) {
                        out.innerHTML = '<div class="mermaid-err">Mermaid syntax error: ' +
                            window.CanvasOS.escapeHtml(err && err.message ? err.message : 'Check diagram syntax') + '</div>';
                    }
                    const stray = document.getElementById(rid) || document.getElementById('d' + rid);
                    if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
                }
            }
        };
        const t = setTimeout(run, 40);
        return () => { cancelled = true; clearTimeout(t); };
    }, [htmlContent, mermaidReady, uiTheme]);

    // Scoped DOM enhancement strictly inside previewRef (fixes multi-instance collisions!)
    useEffect(() => {
        const root = previewRef.current;
        if (!root) return;
        const timer = setTimeout(() => {
            if (window.Prism && window.Prism.highlightAllUnder) {
                try { window.Prism.highlightAllUnder(root); } catch (e) {}
            }

            // Enhance code blocks with Zenbones header + copy + collapse
            root.querySelectorAll('pre').forEach(pre => {
                if (pre.parentElement && pre.parentElement.classList.contains('code-content')) return;
                let lang = 'Text';
                const codeNode = pre.querySelector('code');
                if (codeNode && codeNode.className) {
                    const m = codeNode.className.match(/language-([\\w+-]+)/);
                    if (m) lang = m[1];
                }
                const wrapper = document.createElement('div');
                wrapper.className = 'code-block-wrapper';
                pre.parentNode.insertBefore(wrapper, pre);

                const header = document.createElement('div');
                header.className = 'code-block-header';
                const left = document.createElement('div');
                left.className = 'flex items-center gap-2';
                left.innerHTML = '<i class="fa-solid fa-chevron-down toggle-icon text-[10px]"></i><span class="font-mono text-[11px] font-semibold uppercase tracking-wider">' + lang + '</span>';

                const copyBtn = document.createElement('button');
                copyBtn.className = 'code-copy-btn';
                copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy';
                copyBtn.onclick = (e) => {
                    e.stopPropagation();
                    window.CanvasOS.copyText(codeNode ? codeNode.innerText : '', 'Code copied');
                };

                header.onclick = () => {
                    const c = wrapper.querySelector('.code-content');
                    const ic = header.querySelector('.toggle-icon');
                    if (c) c.classList.toggle('hidden');
                    if (ic) { ic.classList.toggle('fa-chevron-right'); ic.classList.toggle('fa-chevron-down'); }
                };

                header.appendChild(left);
                header.appendChild(copyBtn);

                const contentWrap = document.createElement('div');
                contentWrap.className = 'code-content';
                contentWrap.appendChild(pre);
                wrapper.appendChild(header);
                wrapper.appendChild(contentWrap);
            });

            // Make tables editable with scoped listener
            root.querySelectorAll('table').forEach((table, tableIndex) => {
                if (table.parentElement && table.parentElement.classList.contains('interactive-table-wrapper')) return;
                const wrap = document.createElement('div');
                wrap.className = 'interactive-table-wrapper';
                table.parentNode.insertBefore(wrap, table);
                wrap.appendChild(table);

                const bind = (cell, isHeader, rIdx, cIdx) => {
                    cell.contentEditable = 'true';
                    cell.classList.add('cursor-text');
                    cell.addEventListener('focus', () => {
                        setActiveCell({ tableIndex, tableNode: table, rowIndex: isHeader ? -1 : rIdx, colIndex: cIdx });
                    });
                    cell.addEventListener('focusout', (e) => {
                        const wNode = table.closest('.interactive-table-wrapper');
                        if (e.relatedTarget && ((wNode && wNode.contains(e.relatedTarget)) || (e.relatedTarget.closest && e.relatedTarget.closest('.table-toolbar')))) {
                            return;
                        }
                        setTimeout(() => { if (table.isConnected) syncTableToMarkdown(table, tableIndex); }, 100);
                    });
                };

                const headTr = table.querySelector('thead tr');
                if (headTr) Array.from(headTr.children).forEach((th, ci) => bind(th, true, -1, ci));
                table.querySelectorAll('tbody tr').forEach((tr, ri) => {
                    Array.from(tr.children).forEach((td, ci) => bind(td, false, ri, ci));
                });
            });
        }, 12);
        return () => clearTimeout(timer);
    }, [htmlContent]);

    useEffect(() => {
        const onDocDown = (e) => {
            if (!e.target.closest || (!e.target.closest('.interactive-table-wrapper') && !e.target.closest('.table-toolbar'))) {
                setActiveCell(null);
            }
        };
        document.addEventListener('mousedown', onDocDown);
        return () => document.removeEventListener('mousedown', onDocDown);
    }, []);

    // Formatting insert helper
    const insertWrap = (before, after, fallback) => {
        const ta = editorRef.current;
        if (!ta) return;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const sel = markdown.slice(start, end) || fallback || '';
        const next = markdown.slice(0, start) + before + sel + after + markdown.slice(end);
        setMarkdown(next);
        setTimeout(() => {
            ta.focus();
            ta.selectionStart = start + before.length;
            ta.selectionEnd = start + before.length + sel.length;
        }, 0);
    };

    const handleKeyDown = (e) => {
        const ta = e.target;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const pairs = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

        if (e.key === 'Tab') {
            e.preventDefault();
            const next = markdown.slice(0, start) + '    ' + markdown.slice(end);
            setMarkdown(next);
            setTimeout(() => { ta.selectionStart = ta.selectionEnd = start + 4; }, 0);
            return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault(); insertWrap('**', '**', 'bold'); return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
            e.preventDefault(); insertWrap('*', '*', 'italic'); return;
        }
        if (pairs[e.key] && start !== end) {
            e.preventDefault();
            const sel = markdown.slice(start, end);
            setMarkdown(markdown.slice(0, start) + e.key + sel + pairs[e.key] + markdown.slice(end));
            setTimeout(() => { ta.selectionStart = start + 1; ta.selectionEnd = start + 1 + sel.length; }, 0);
        }
    };

    // Find & Replace
    const executeReplaceAll = () => {
        if (!findText) return;
        try {
            if (matchMode === 'exact') {
                const parts = markdown.split(findText);
                if (parts.length === 1) { notify('No matches found', 'error'); return; }
                setMarkdown(parts.join(replaceText));
                notify('Replaced ' + (parts.length - 1) + ' match(es)', 'success');
                return;
            }
            let pattern = findText;
            let wildcards = [];
            if (matchMode === 'smart') {
                wildcards = pattern.match(/\\{(ANY|WORD|NUMBER)\\}/g) || [];
                pattern = pattern
                    .split('{NUMBER}').join('__NUM__')
                    .split('{WORD}').join('__WRD__')
                    .split('{ANY}').join('__ANY__')
                    .replace(/[.*+?^\\$\\{\\}()|[\\]\\\\]/g, '\\\\$&')
                    .split('__NUM__').join('(\\\\d+)')
                    .split('__WRD__').join('([A-Za-z]+)')
                    .split('__ANY__').join('(.*?)')
                    .replace(/ /g, '\\\\s*');
            }
            const regex = new RegExp(pattern, 'g');
            const matches = markdown.match(regex) || [];
            if (matches.length === 0) { notify('No matches found', 'error'); return; }

            let next = markdown;
            if (matchMode === 'regex') next = markdown.replace(regex, replaceText);
            else {
                next = markdown.replace(regex, (...args) => {
                    let res = replaceText;
                    const used = { '{ANY}': 0, '{WORD}': 0, '{NUMBER}': 0 };
                    res = res.replace(/\\{(ANY|WORD|NUMBER)\\}/g, (m) => {
                        let occ = 0;
                        for (let i = 0; i < wildcards.length; i++) {
                            if (wildcards[i] === m) {
                                if (occ === used[m]) { used[m]++; return args[i + 1] !== undefined ? args[i + 1] : m; }
                                occ++;
                            }
                        }
                        return m;
                    });
                    res = res.replace(/\\{(\\d+)\\}/g, (m, idx) => args[parseInt(idx, 10)] !== undefined ? args[parseInt(idx, 10)] : m);
                    return res;
                });
            }
            setMarkdown(next);
            notify('Replaced ' + matches.length + ' match(es)', 'success');
        } catch (e) {
            notify('Invalid search pattern', 'error');
        }
    };

    // Split pane drag handlers (mouse + touch)
    const startDrag = (e) => {
        isDragging.current = true;
        e.preventDefault();
    };

    useEffect(() => {
        const stopDrag = () => { isDragging.current = false; };
        const onDrag = (e) => {
            if (!isDragging.current || !containerRef.current) return;
            const cx = e.touches ? e.touches[0].clientX : e.clientX;
            const cy = e.touches ? e.touches[0].clientY : e.clientY;
            const r = containerRef.current.getBoundingClientRect();
            const ratio = isCompact
                ? ((cy - r.top) / r.height) * 100
                : ((cx - r.left) / r.width) * 100;
            if (ratio < 12) { stopDrag(); setViewMode('preview'); setSplitRatio(50); return; }
            if (ratio > 88) { stopDrag(); setViewMode('edit'); setSplitRatio(50); return; }
            setSplitRatio(ratio);
        };
        window.addEventListener('mousemove', onDrag);
        window.addEventListener('mouseup', stopDrag);
        window.addEventListener('touchmove', onDrag, { passive: false });
        window.addEventListener('touchend', stopDrag);
        return () => {
            window.removeEventListener('mousemove', onDrag);
            window.removeEventListener('mouseup', stopDrag);
            window.removeEventListener('touchmove', onDrag);
            window.removeEventListener('touchend', stopDrag);
        };
    }, [isCompact]);

    const getFilename = (ext) => ((title || 'Document').trim().replace(/\\.(md|txt|markdown|docx|pdf)$/i, '') || 'Document') + '.' + ext;

    const exportMD = () => {
        window.CanvasOS.downloadText(markdown, getFilename('md'), 'text/markdown;charset=utf-8');
        notify('Exported ' + getFilename('md'), 'success');
    };

    const getPrintThemeCss = (fontVal) => {
        const f = String(fontVal || '').toLowerCase();
        if (f.includes('mono') || f.includes('courier')) {
            return 'body { font-family: "Menlo", "Consolas", "Courier New", monospace; font-size: 9pt; line-height: 1.5; color: #1f1f1f; background: #ffffff; }' +
                   'h1, h2, h3, h4 { font-family: "Menlo", "Consolas", "Courier New", monospace; color: #171717; font-weight: 700; }' +
                   'h1 { border-bottom: 1pt solid #1f1f1f; padding-bottom: 4pt; }' +
                   'blockquote { border-left: 2pt solid #1f1f1f; background: #f8f8f8; }';
        }
        if (f.includes('lora')) {
            return 'body { font-family: "Georgia", "Cambria", "Times New Roman", serif; font-size: 10pt; line-height: 1.6; color: #1a1a1a; background: #ffffff; }' +
                   'h1, h2, h3, h4 { font-family: "Georgia", "Cambria", "Times New Roman", serif; color: #0d0d0d; font-weight: 700; }' +
                   'h1 { border-bottom: 1.5pt solid #1a1a1a; padding-bottom: 4pt; }' +
                   'h2 { border-bottom: 0.75pt solid #cccccc; padding-bottom: 2pt; }' +
                   'blockquote { border-left: 3pt solid #333333; background: #f7f7f7; }';
        }
        if (f.includes('inter') || f.includes('sans')) {
            return 'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9.5pt; line-height: 1.55; color: #171717; background: #ffffff; }' +
                   'h1, h2, h3, h4 { color: #0a0a0a; font-weight: 700; }' +
                   'h1 { border-bottom: 2pt solid #4f6b5b; padding-bottom: 4pt; }' +
                   'blockquote { border-left: 3pt solid #4f6b5b; background: #f4f6f5; }';
        }
        // Default: Zenbones Light (matches md2pdf.html crisp static font stack)
        return 'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9.5pt; line-height: 1.58; color: #2c363c; background: #ffffff; }' +
               'h1, h2, h3, h4 { color: #1e2429; font-weight: 600; }' +
               'h1 { border-bottom: 1pt solid #ded7c8; padding-bottom: 4pt; }' +
               'h2 { border-bottom: 0.75pt solid #e6dfd1; padding-bottom: 2pt; }' +
               'blockquote { border-left: 2.5pt solid #4f6b5b; background: #f7f5f0; }';
    };

    // TRUE VECTOR SELECTABLE PDF EXPORT (Uses isolated #canvasos-print-frame matching md2pdf.html!)
    const exportPDF = async () => {
        if (!markdown.trim()) { notify('Nothing to export yet', 'error'); return; }
        const { text: protectedMd, mathTokens } = window.CanvasOS.extractMath(markdown);
        const rawHtml = window.marked.parse(protectedMd, { renderer: makeMdRenderer(), gfm: true, breaks: false });
        const cleanHtml = window.DOMPurify.sanitize(rawHtml, { ADD_ATTR: ['target', 'class', 'style', 'data-mermaid'] });
        const finalHtml = window.CanvasOS.restoreMath(cleanHtml, mathTokens);

        const printWrap = document.createElement('div');
        printWrap.innerHTML = finalHtml;

        // Highlight every code block with Prism.highlightElement (adds language-* class to <pre> just like md2pdf.html)
        if (window.Prism) {
            printWrap.querySelectorAll('pre code').forEach((block) => {
                try { window.Prism.highlightElement(block); } catch (e) {}
            });
        }

        let isLandscape = pdfOrientation === 'landscape';

        // Re-render Mermaid blocks in Zenbones Light pure vector mode & detect ultra-wide diagrams for A4 Auto
        const mmdBlocks = printWrap.querySelectorAll('.mermaid-block');
        if (mmdBlocks.length && window.mermaid) {
            const renderedSvgs = [];
            try {
                initMermaid(false, true);
                for (let i = 0; i < mmdBlocks.length; i++) {
                    const blk = mmdBlocks[i];
                    const code = decodeURIComponent(blk.getAttribute('data-mermaid') || '');
                    const rid = 'md-pdf-mmd-' + Date.now() + '-' + i;
                    try {
                        const res = await window.mermaid.render(rid, code);
                        blk.innerHTML = res.svg;
                        const svg = blk.querySelector('svg');
                        if (svg) {
                            const dims = readSvgViewBox(svg);
                            renderedSvgs.push({ svg, vbW: dims.vbW, vbH: dims.vbH });
                        }
                    } catch (err) {
                        blk.innerHTML = '<pre><code>' + window.CanvasOS.escapeHtml(code) + '</code></pre>';
                        const stray = document.getElementById(rid) || document.getElementById('d' + rid);
                        if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
                    }
                }
            } finally {
                // Restore global Mermaid palette for live editor theme
                try { initMermaid(uiTheme === 'dark', false); } catch (e) {}
            }

            if (pdfOrientation === 'auto') {
                isLandscape = renderedSvgs.some(({ vbW, vbH }) => vbH > 0 && (vbW / vbH) > 1.45 && vbW > 680);
            }

            const MAX_PDF_W = isLandscape ? 980 : 650;
            const MAX_PDF_H = isLandscape ? 560 : 820;
            renderedSvgs.forEach(({ svg }) => sanitizeSvgForVectorPdf(svg, MAX_PDF_W, MAX_PDF_H));
        }

        const extraCss =
            getPrintThemeCss(previewFont) +
            'h1, h2, h3, h4 { margin-top: 1.3em; margin-bottom: 0.45em; break-after: avoid; page-break-after: avoid; line-height: 1.3; }' +
            'h1:first-child { margin-top: 0; }' +
            'p, ul, ol, blockquote { margin: 0 0 0.85em; }' +
            'p { text-align: justify; }' +
            'ul { list-style: disc; padding-left: 1.4em; }' +
            'ol { list-style: decimal; padding-left: 1.4em; }' +
            'li { margin-bottom: 0.25em; }' +
            'a { color: #286486; text-decoration: underline; }' +
            'blockquote { margin: 0.9em 0; padding: 5pt 10pt; border-radius: 0 3pt 3pt 0; }' +
            'code:not([class*="language-"]) { font-family: "Menlo", "Consolas", "Courier New", monospace; font-size: 0.88em; background: #ebe6da; padding: 1pt 3pt; border-radius: 2pt; border: 0.5pt solid #d9d2c2; color: #1f272c; }' +
            'pre, pre[class*="language-"] { background: #f7f5ef !important; border: 0.75pt solid #dcd5c7 !important; border-radius: 3pt; padding: 7pt 9pt; font-family: "Menlo", "Consolas", "Courier New", monospace; font-size: 7.8pt; line-height: 1.45; margin: 0.9em 0; white-space: pre-wrap; word-break: break-word; break-inside: avoid; page-break-inside: avoid; }' +
            'pre code, pre[class*="language-"] code { background: none !important; border: none !important; padding: 0 !important; font-size: inherit; }' +
            'table { width: 100%; border-collapse: collapse; margin: 0.9em 0; font-size: 8.5pt; break-before: auto !important; page-break-before: auto !important; break-inside: auto !important; page-break-inside: auto !important; }' +
            'thead { display: table-header-group; }' +
            'tr { break-inside: avoid !important; page-break-inside: avoid !important; }' +
            'th, td { border: 0.75pt solid #cec7b9; padding: 5pt 7pt; text-align: left; }' +
            'th { background: #ede8dc !important; font-weight: 600; color: #171d21; }' +
            'tbody tr:nth-child(even) { background: #faf8f5 !important; }' +
            'hr { border: none; border-top: 0.75pt solid #ded7c8; margin: 1.2em 0; }' +
            'img { max-width: 100%; height: auto; }' +
            '.zb-math-display, .katex-display { margin: 0.8em 0; text-align: center; break-inside: avoid; page-break-inside: avoid; }' +
            '.zb-math-display { padding: 4pt 0; }' +
            '.mermaid-block { display: flex; justify-content: center; align-items: center; margin: 1em 0; padding: 6pt; background: #ffffff; border: 0.75pt solid #ded7c8; border-radius: 3pt; break-inside: avoid; page-break-inside: avoid; }' +
            '.mermaid-block svg { max-width: 100% !important; height: auto !important; display: block; margin: 0 auto; }';

        window.CanvasOS.printDocument({
            title: getFilename('pdf'),
            pageSize: isLandscape ? 'A4 landscape' : 'A4 portrait',
            margin: isLandscape ? '14mm 14mm 14mm 14mm' : '18mm 16mm 18mm 16mm',
            pageNumber: true,
            background: '#ffffff',
            color: '#2c363c',
            html: printWrap.innerHTML,
            extraCss
        });
    };

    const exportDOCX = async () => {
        if (!window.docx || !window.marked) { notify('DOCX engine is loading, try again in a second', 'error'); return; }
        try {
            const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, BorderStyle } = window.docx;
            const normMd = window.CanvasOS.normalizeMathForDocx(markdown);
            const tokens = window.marked.lexer(normMd);
            const tex2u = window.CanvasOS.texToUnicode;

            const buildInline = (inlineTokens, fmt = {}) => {
                if (!inlineTokens) return [];
                const runs = [];
                inlineTokens.forEach(t => {
                    const o = Object.assign({}, fmt);
                    if (t.type === 'strong') o.bold = true;
                    if (t.type === 'em') o.italics = true;
                    if (t.type === 'del') o.strike = true;
                    if (t.type === 'codespan') {
                        runs.push(new TextRun({ text: t.text, font: 'JetBrains Mono', size: 19, color: '286486', shading: { type: 'clear', color: 'auto', fill: 'ECE7E5' } }));
                        return;
                    }
                    if (t.type === 'link') { o.color = '286486'; o.underline = { type: 'single' }; }
                    if (t.tokens && t.tokens.length) runs.push(...buildInline(t.tokens, o));
                    else {
                        let raw = t.text || t.raw || '';
                        raw = raw.replace(/\\$([^$\\n]+)\\$/g, (m, expr) => tex2u(expr));
                        runs.push(new TextRun(Object.assign({ text: raw }, o)));
                    }
                });
                return runs;
            };

            const walkBlocks = (arr, level = 0) => {
                let blocks = [];
                arr.forEach(tok => {
                    if (tok.type === 'heading') {
                        blocks.push(new Paragraph({ children: buildInline(tok.tokens), heading: HeadingLevel['HEADING_' + Math.min(tok.depth, 6)], spacing: { before: 240, after: 110 } }));
                    } else if (tok.type === 'paragraph') {
                        const txt = (tok.raw || '').trim();
                        if (/^\\$\\$[\\s\\S]+\\$\\$$/.test(txt)) {
                            const expr = txt.replace(/^\\$\\$|\\$\\$$/g, '').trim();
                            blocks.push(new Paragraph({ children: [new TextRun({ text: tex2u(expr), italics: true, font: 'Cambria Math', color: '286486' })], alignment: 'center', spacing: { before: 120, after: 160 } }));
                        } else {
                            blocks.push(new Paragraph({ children: buildInline(tok.tokens), spacing: { after: 180 } }));
                        }
                    } else if (tok.type === 'blockquote') {
                        blocks.push(new Paragraph({
                            children: buildInline(tok.tokens, { italics: true, color: '5C6B73' }),
                            indent: { left: 480 },
                            border: { left: { style: BorderStyle.SINGLE, size: 16, color: '286486', space: 10 } },
                            spacing: { after: 160 }
                        }));
                    } else if (tok.type === 'list') {
                        tok.items.forEach(item => {
                            let runs = [];
                            let nested = [];
                            item.tokens.forEach(it => {
                                if (it.type === 'text') runs.push(...buildInline(it.tokens || [{ type: 'text', raw: it.text }]));
                                else nested.push(...walkBlocks([it], level + 1));
                            });
                            blocks.push(new Paragraph({ children: runs, numbering: { reference: tok.ordered ? 'ord' : 'unord', level }, spacing: { after: 80 } }));
                            blocks.push(...nested);
                        });
                    } else if (tok.type === 'table') {
                        const rows = [new TableRow({ children: tok.header.map(c => new TableCell({ children: [new Paragraph({ children: buildInline(c.tokens, { bold: true }) })], shading: { fill: 'ECE7E5' }, margins: { top: 90, bottom: 90, left: 100, right: 100 } })) })];
                        tok.rows.forEach(row => rows.push(new TableRow({ children: row.map(c => new TableCell({ children: [new Paragraph({ children: buildInline(c.tokens) })], margins: { top: 90, bottom: 90, left: 100, right: 100 } })) })));
                        blocks.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
                        blocks.push(new Paragraph({ text: '' }));
                    } else if (tok.type === 'code') {
                        const lang = String(tok.lang || '').trim().toLowerCase();
                        if (lang === 'mermaid') {
                            blocks.push(new Paragraph({ children: [new TextRun({ text: 'Mermaid Diagram:', bold: true, size: 19, color: '286486' })], spacing: { before: 120, after: 40 } }));
                        }
                        tok.text.split('\\n').forEach(line => {
                            blocks.push(new Paragraph({ children: [new TextRun({ text: line, font: 'JetBrains Mono', size: 18, color: '2C363C' })], spacing: { before: 0, after: 0 }, shading: { type: 'clear', color: 'auto', fill: 'F0EDEC' } }));
                        });
                        blocks.push(new Paragraph({ text: '' }));
                    } else if (tok.type === 'hr') {
                        blocks.push(new Paragraph({ thematicBreak: true, spacing: { before: 160, after: 160 } }));
                    }
                });
                return blocks;
            };

            const doc = new Document({
                numbering: {
                    config: [
                        { reference: 'unord', levels: Array.from({ length: 6 }).map((_, i) => ({ level: i, format: 'bullet', text: i % 2 === 0 ? '\\u2022' : '\\u25e6', alignment: 'start', style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } } })) },
                        { reference: 'ord', levels: Array.from({ length: 6 }).map((_, i) => ({ level: i, format: i % 2 === 0 ? 'decimal' : 'lowerLetter', text: '%' + (i + 1) + '.', alignment: 'start', style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } } })) }
                    ]
                },
                sections: [{ properties: {}, children: walkBlocks(tokens).length ? walkBlocks(tokens) : [new Paragraph('')] }]
            });
            const blob = await Packer.toBlob(doc);
            window.CanvasOS.downloadBlob(blob, getFilename('docx'));
            notify('Exported ' + getFilename('docx'), 'success');
        } catch (err) {
            console.error(err);
            notify('DOCX export failed', 'error');
        }
    };

    const fmtBtns = [
        { label: 'B', title: 'Bold', act: () => insertWrap('**', '**', 'bold') },
        { label: 'I', title: 'Italic', act: () => insertWrap('*', '*', 'italic') },
        { label: 'H2', title: 'Heading 2', act: () => insertWrap('## ', '', 'Heading') },
        { label: '"', title: 'Quote', act: () => insertWrap('> ', '', 'Quote') },
        { label: '<>', title: 'Inline code', act: () => insertWrap(TICK, TICK, 'code') },
        { label: '\\\\(x\\\\)', title: 'Inline LaTeX math', act: () => insertWrap('\\\\( ', ' \\\\)', 'x^2') },
        { label: '\\\\[ \\\\]', title: 'Block LaTeX math', act: () => insertWrap('\\n\\\\[\\n', '\\n\\\\]\\n', '\\\\int_0^1 x\\\\,dx = \\\\frac{1}{2}') },
        { label: 'Mmd', title: 'Insert Mermaid Diagram', act: () => insertWrap('\\n' + FENCE + 'mermaid\\n', '\\n' + FENCE + '\\n', 'graph LR\\n    A[Start] --> B[End]') },
        { label: 'Tbl', title: 'Insert Table', act: () => insertWrap('\\n| Column A | Column B |\\n| --- | --- |\\n| Value 1 | Value 2 |\\n', '', '') }
    ];

    return (
        <div className="md-zb flex flex-col h-full w-full bg-zb-surface text-zb-fg overflow-hidden">
            <style dangerouslySetInnerHTML={{ __html: [
                '.md-zb .markdown-body { line-height: 1.72; color: var(--zb-fg-strong); max-width: 72ch; margin: 0 auto; word-break: break-word; }',
                '.md-zb .markdown-body h1, .md-zb .markdown-body h2, .md-zb .markdown-body h3, .md-zb .markdown-body h4 { font-family: var(--font-sans); color: var(--zb-fg-strong); font-weight: 700; letter-spacing: -0.02em; margin: 1.35em 0 0.5em; line-height: 1.28; }',
                '.md-zb .markdown-body h1 { font-size: 1.9em; border-bottom: 1px solid var(--zb-border); padding-bottom: 0.25em; margin-top: 0.1em; }',
                '.md-zb .markdown-body h2 { font-size: 1.42em; }',
                '.md-zb .markdown-body h3 { font-size: 1.15em; }',
                '.md-zb .markdown-body p { margin: 0 0 0.85em; }',
                '.md-zb .markdown-body a { color: var(--zb-accent-bright); text-decoration: underline; text-underline-offset: 2px; }',
                '.md-zb .markdown-body ul { list-style: disc; padding-left: 1.5em; margin: 0 0 0.85em; }',
                '.md-zb .markdown-body ol { list-style: decimal; padding-left: 1.5em; margin: 0 0 0.85em; }',
                '.md-zb .markdown-body li { margin-bottom: 0.25em; }',
                '.md-zb .markdown-body blockquote { margin: 1em 0; padding: 0.55em 1em; border-left: 3px solid var(--zb-accent); background: var(--zb-surface-2); color: var(--zb-fg); border-radius: 0 8px 8px 0; font-style: italic; }',
                '.md-zb .markdown-body :not(pre) > code { font-family: var(--font-mono); font-size: 0.86em; background: var(--zb-surface-2); border: 1px solid var(--zb-border-subtle); color: var(--zb-cyan); padding: 0.12em 0.38em; border-radius: 5px; }',
                '.md-zb .code-block-wrapper { margin: 1.1em 0; border: 1px solid var(--zb-border); border-radius: 11px; overflow: hidden; background: var(--zb-bg-dim); }',
                '.md-zb .code-block-header { display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; background: var(--zb-surface-2); border-bottom: 1px solid var(--zb-border-subtle); color: var(--zb-fg-muted); cursor: pointer; user-select: none; }',
                '.md-zb .code-copy-btn { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; font-weight: 600; padding: 3px 8px; border-radius: 6px; border: 1px solid var(--zb-border); background: var(--zb-surface); color: var(--zb-fg); cursor: pointer; }',
                '.md-zb .code-copy-btn:hover { border-color: var(--zb-accent); color: var(--zb-accent-bright); }',
                '.md-zb .code-content pre { margin: 0 !important; padding: 12px 14px !important; overflow-x: auto; font-size: 12.5px; line-height: 1.55; background: transparent !important; }',
                '.md-zb .interactive-table-wrapper { overflow-x: auto; margin: 1.1em 0; border: 1px solid var(--zb-border); border-radius: 10px; }',
                '.md-zb .markdown-body table { width: 100%; border-collapse: collapse; font-family: var(--font-sans); font-size: 13px; margin: 0; }',
                '.md-zb .markdown-body th, .md-zb .markdown-body td { border-bottom: 1px solid var(--zb-border-subtle); border-right: 1px solid var(--zb-border-subtle); padding: 9px 12px; text-align: left; }',
                '.md-zb .markdown-body th:last-child, .md-zb .markdown-body td:last-child { border-right: none; }',
                '.md-zb .markdown-body tr:last-child td { border-bottom: none; }',
                '.md-zb .markdown-body th { background: var(--zb-surface-2); font-weight: 600; color: var(--zb-fg-strong); }',
                '.md-zb .markdown-body td:focus, .md-zb .markdown-body th:focus { background: var(--zb-accent-soft); outline: 2px solid var(--zb-accent); outline-offset: -2px; }',
                '.md-zb .markdown-body hr { border: none; border-top: 1px solid var(--zb-border); margin: 1.6em 0; }',
                '.md-zb .markdown-body img { max-width: 100%; border-radius: 8px; }',
                '.md-zb .mermaid-block { display: flex; justify-content: center; align-items: center; margin: 1.15em 0; padding: 12px; border-radius: 10px; background: var(--zb-surface-2); border: 1px solid var(--zb-border-subtle); overflow-x: auto; }',
                '.md-zb .mermaid-output { width: 100%; display: flex; justify-content: center; align-items: center; font-size: 12px; color: var(--zb-fg-muted); }',
                '.md-zb .mermaid-err { padding: 8px 10px; border: 1px solid var(--zb-red); border-radius: 8px; background: var(--zb-red-soft); color: var(--zb-red); font-family: var(--font-mono); font-size: 11.5px; text-align: left; width: 100%; }'
            ].join('\\n') }} />

            <input
                type="file"
                accept=".md,.txt,.markdown"
                ref={fileInputRef}
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = (ev) => { setMarkdown(ev.target.result); notify('Imported ' + f.name, 'success'); };
                    r.readAsText(f);
                    e.target.value = '';
                }}
            />

            {/* Unified Compact 36px Toolbar (formatting ribbon toggles cleanly via Fmt) */}
            <header className="h-[36px] flex items-center justify-between gap-1.5 px-2 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] overflow-x-auto no-scrollbar shrink-0">
                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center bg-zb-bg p-0.5 rounded-lg border border-zb-border shrink-0">
                        {['edit', 'split', 'preview'].map(m => (
                            <button
                                key={m}
                                onClick={() => { setViewMode(m); setSplitRatio(50); }}
                                className={'px-2 py-0.5 rounded-md text-[11.5px] font-medium capitalize transition-colors flex items-center gap-1 ' + (viewMode === m ? 'bg-zb-surface3 text-zb-strong shadow-sm' : 'text-zb-muted hover:text-zb-strong')}
                            >
                                <i className={'fa-solid ' + (m === 'edit' ? 'fa-pen' : m === 'split' ? 'fa-columns' : 'fa-eye')}></i>
                                {!isCompact && <span>{m}</span>}
                            </button>
                        ))}
                    </div>
                    {viewMode !== 'preview' && (
                        <button
                            onClick={() => setShowFmtBar(v => !v)}
                            className={'zb-btn !h-[26px] !px-2 !text-[11px] ' + (showFmtBar ? 'border-[var(--zb-accent)] text-[var(--zb-accent-bright)] bg-[var(--zb-accent-soft)]' : '')}
                            title="Toggle Formatting Shortcuts"
                        >
                            <span>Fmt</span>
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => setShowFindReplace(v => !v)} className={'zb-btn !h-[26px] !px-2 !text-[11px] ' + (showFindReplace ? 'border-[var(--zb-accent)] text-[var(--zb-accent-bright)] bg-[var(--zb-accent-soft)]' : '')} title="Find & Replace">
                        <i className="fa-solid fa-magnifying-glass text-[10.5px]"></i>
                        {!isCompact && <span>Find</span>}
                    </button>

                    <select
                        value={previewFont}
                        onChange={e => setPreviewFont(e.target.value)}
                        className="zb-input !h-[26px] !py-0 !px-1.5 !text-[11px] cursor-pointer"
                        title="Preview Font"
                    >
                        <option value='"Newsreader", "Lora", Georgia, serif'>Serif</option>
                        <option value='"Inter", system-ui, sans-serif'>Sans</option>
                        <option value='"Lora", Georgia, serif'>Book</option>
                        <option value='"JetBrains Mono", monospace'>Mono</option>
                    </select>

                    <button onClick={() => fileInputRef.current.click()} className="zb-btn !h-[26px] !px-2" title="Import Markdown">
                        <i className="fa-solid fa-upload text-[10.5px]"></i>
                    </button>
                    <button onClick={exportMD} className="zb-btn !h-[26px] !px-2 !text-[11px]">MD</button>
                    <select
                        value={pdfOrientation}
                        onChange={e => setPdfOrientation(e.target.value)}
                        className="zb-input !h-[26px] !py-0 !px-1 !text-[10.5px] cursor-pointer"
                        title="PDF Page Orientation"
                    >
                        <option value="auto">A4 Auto</option>
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                    </select>
                    <button onClick={exportPDF} className="zb-btn !h-[26px] !px-2 !text-[11px]" title="Vector PDF Export (Selectable Text & Mermaid)">
                        <i className="fa-solid fa-file-pdf text-[var(--zb-red)] text-[10.5px]"></i> PDF
                    </button>
                    <button onClick={exportDOCX} disabled={!docxReady} className="zb-btn zb-btn-primary !h-[26px] !px-2 !text-[11px]">DOCX</button>
                </div>
            </header>

            {/* Collapsible Quick Formatting Strip (saves 30px when closed) */}
            {viewMode !== 'preview' && showFmtBar && (
                <div className="flex items-center gap-1 px-2 py-0.5 bg-zb-dim border-b border-[var(--zb-border-subtle)] overflow-x-auto no-scrollbar shrink-0">
                    {fmtBtns.map(b => (
                        <button
                            key={b.label}
                            onMouseDown={(e) => { e.preventDefault(); b.act(); }}
                            className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium text-zb-muted hover:text-zb-strong hover:bg-zb-surface2 transition-colors shrink-0"
                            title={b.title}
                        >
                            {b.label}
                        </button>
                    ))}
                </div>
            )}

            {/* Main Split Container */}
            <main ref={containerRef} className={'flex-1 flex min-h-0 min-w-0 relative overflow-hidden ' + (isCompact ? 'flex-col' : 'flex-row')}>
                {/* Editor Pane */}
                <section
                    style={{ flexBasis: viewMode === 'split' ? (splitRatio + '%') : '100%', display: viewMode === 'preview' ? 'none' : 'flex' }}
                    className="flex-col min-h-0 min-w-0 bg-zb-bg relative overflow-hidden"
                >
                    {showFindReplace && (
                        <div className="animate-zb-pop absolute top-2 right-2 w-[min(290px,calc(100%-16px))] bg-zb-surface border border-zb-border rounded-xl shadow-2xl p-3 z-40 flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-zb-strong">Find & Replace</span>
                                <button onClick={() => setShowFindReplace(false)} className="text-zb-muted hover:text-[var(--zb-red)]"><i className="fa-solid fa-xmark"></i></button>
                            </div>
                            <div className="grid grid-cols-3 gap-1 bg-zb-bg p-0.5 rounded-lg border border-zb-border">
                                {['exact', 'smart', 'regex'].map(m => (
                                    <button key={m} onClick={() => setMatchMode(m)} className={'py-1 rounded text-[11px] capitalize font-medium ' + (matchMode === m ? 'bg-zb-surface2 text-[var(--zb-accent-bright)]' : 'text-zb-muted')}>
                                        {m}
                                    </button>
                                ))}
                            </div>
                            <input type="text" placeholder="Find..." value={findText} onChange={e => setFindText(e.target.value)} className="zb-input !font-mono !text-xs w-full" />
                            <input type="text" placeholder="Replace with..." value={replaceText} onChange={e => setReplaceText(e.target.value)} className="zb-input !font-mono !text-xs w-full" />
                            <div className="text-[10.5px] text-zb-muted bg-zb-surface2 p-2 rounded-lg leading-relaxed">
                                {matchMode === 'exact' && 'Matches literal text including math symbols like \\\\(x\\\\).'}
                                {matchMode === 'smart' && 'Wildcards: {NUMBER}, {WORD}, {ANY}. Reuse them in Replace or use {1}, {2}.'}
                                {matchMode === 'regex' && 'Standard JS RegExp. Use $1, $2 for capture groups.'}
                            </div>
                            <button onClick={executeReplaceAll} className="zb-btn zb-btn-primary w-full">Replace All</button>
                        </div>
                    )}

                    <textarea
                        ref={editorRef}
                        value={markdown}
                        onChange={e => setMarkdown(e.target.value)}
                        onKeyDown={handleKeyDown}
                        spellCheck="false"
                        placeholder={'Write Markdown here — supports \\\\( inline \\\\), \\\\[ block \\\\], $inline$, $$block$$ math, mermaid diagrams, tables, and code...'}
                        className="flex-1 w-full p-3.5 sm:p-4 bg-transparent text-zb-strong font-mono text-[13.5px] leading-[1.68] resize-none outline-none overflow-y-auto min-h-0 placeholder:text-zb-muted/60"
                    />
                </section>

                {/* Resizer */}
                {viewMode === 'split' && (
                    <div
                        onMouseDown={startDrag}
                        onTouchStart={startDrag}
                        className={'flex-none flex items-center justify-center bg-zb-border/50 hover:bg-[var(--zb-accent)] transition-colors z-20 ' + (isCompact ? 'w-full h-2 cursor-row-resize' : 'w-1.5 h-full cursor-col-resize')}
                    >
                        <div className={'rounded-full bg-zb-muted/60 ' + (isCompact ? 'w-8 h-0.5' : 'w-0.5 h-8')} />
                    </div>
                )}

                {/* Preview Pane */}
                <section
                    style={{ flexBasis: viewMode === 'split' ? ((100 - splitRatio) + '%') : '100%', display: viewMode === 'edit' ? 'none' : 'flex' }}
                    className="flex-1 flex flex-col min-h-0 min-w-0 bg-zb-surface relative overflow-hidden"
                >
                    {activeCell && (
                        <div className="table-toolbar animate-zb-pop absolute top-2 left-1/2 -translate-x-1/2 z-40 bg-zb-surface2 border border-zb-border text-zb-strong px-2 py-1.5 rounded-xl shadow-2xl flex items-center gap-1 text-[11px] font-medium max-w-[96%] overflow-x-auto no-scrollbar">
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('insertRowAbove'); }} className="zb-btn !h-6 !px-1.5" title="Row Above">+R↑</button>
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('insertRowBelow'); }} className="zb-btn !h-6 !px-1.5" title="Row Below">+R↓</button>
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('deleteRow'); }} className="zb-btn zb-btn-danger !h-6 !px-1.5" title="Delete Row">-R</button>
                            <span className="w-px h-4 bg-zb-border mx-0.5" />
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('insertColLeft'); }} className="zb-btn !h-6 !px-1.5" title="Col Left">+C←</button>
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('insertColRight'); }} className="zb-btn !h-6 !px-1.5" title="Col Right">+C→</button>
                            <button onMouseDown={e => { e.preventDefault(); modifyTable('deleteCol'); }} className="zb-btn zb-btn-danger !h-6 !px-1.5" title="Delete Col">-C</button>
                            <button onMouseDown={e => { e.preventDefault(); setActiveCell(null); }} className="zb-btn !h-6 !px-1.5 ml-1">Done</button>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6 min-h-0">
                        {!markdown.trim() ? (
                            <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-zb-muted">
                                <i className="fa-regular fa-file-lines text-3xl opacity-50"></i>
                                <p className="text-sm">Start typing or load a sample with math, Mermaid diagrams & tables.</p>
                                <button onClick={() => setMarkdown(SAMPLE_MD)} className="zb-btn zb-btn-primary">Load Sample</button>
                            </div>
                        ) : (
                            <div
                                ref={previewRef}
                                className="markdown-body"
                                style={{ fontFamily: previewFont }}
                                dangerouslySetInnerHTML={{ __html: htmlContent }}
                            />
                        )}
                    </div>
                </section>
            </main>

            {/* Slim Zenbones Status Bar */}
            <footer className="h-[22px] flex items-center justify-between gap-2 px-3 bg-zb-surface2 border-t border-[var(--zb-border-subtle)] text-[10.5px] font-mono text-zb-muted shrink-0">
                <div className="flex items-center gap-3">
                    <span>{stats.words} words</span>
                    <span className="hidden sm:inline">{stats.chars} chars</span>
                    <span className="hidden sm:inline">{stats.lines} lines</span>
                </div>
                <div className="flex items-center gap-3">
                    <span>{stats.equations} eq</span>
                    <span>~{stats.readMin}m read</span>
                </div>
            </footer>
        </div>
    );
};

return MDEditorApp;
`;