window.CanvasApps['Boards'] = `
const { useState, useEffect, useRef, useCallback } = React;

const deepCloneWithValues = (sourceNode) => {
    const clone = sourceNode.cloneNode(true);
    const srcInputs = sourceNode.querySelectorAll('input, textarea, select');
    const dstInputs = clone.querySelectorAll('input, textarea, select');
    for (let i = 0; i < srcInputs.length; i++) {
        if (srcInputs[i].type === 'checkbox' || srcInputs[i].type === 'radio') dstInputs[i].checked = srcInputs[i].checked;
        else dstInputs[i].value = srcInputs[i].value;
    }
    return clone;
};

const notify = (msg, type) => window.CanvasOS ? window.CanvasOS.notify(msg, type) : null;

const resolveCssVars = (val, cs) => {
    if (!val || typeof val !== 'string') return val;
    return val.replace(/var\\((--[a-zA-Z0-9-]+)\\)/g, (m, name) => (cs.getPropertyValue(name) || '').trim() || m);
};

// Recursively inline computed colors and replace <input>/<textarea> with text nodes so PNG exports are never blank
const cloneBoardForExport = (liveEl, cs) => {
    const clone = liveEl.cloneNode(true);
    const walk = (src, dst) => {
        if (!src || !dst || src.nodeType !== 1 || dst.nodeType !== 1) return;
        const st = getComputedStyle(src);

        // Hide hover-only icon clusters that are invisible in the live UI
        if (st.opacity === '0' || st.display === 'none' || st.visibility === 'hidden') {
            dst.style.display = 'none';
            return;
        }

        const tag = src.tagName.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
            const replacement = document.createElement('div');
            replacement.textContent = src.value || '';
            replacement.style.cssText =
                'font-family:' + st.fontFamily + ';' +
                'font-size:' + st.fontSize + ';' +
                'font-weight:' + st.fontWeight + ';' +
                'line-height:' + st.lineHeight + ';' +
                'color:' + st.color + ';' +
                'padding:' + st.padding + ';' +
                'white-space:pre-wrap;word-break:break-word;flex:1 1 auto;min-width:0;';
            if (dst.parentNode) dst.parentNode.replaceChild(replacement, dst);
            return;
        }

        dst.style.backgroundColor = st.backgroundColor;
        dst.style.color = st.color;
        dst.style.borderTopColor = st.borderTopColor;
        dst.style.borderRightColor = st.borderRightColor;
        dst.style.borderBottomColor = st.borderBottomColor;
        dst.style.borderLeftColor = st.borderLeftColor;
        dst.style.fontFamily = st.fontFamily;
        if (dst.hasAttribute('contenteditable')) dst.removeAttribute('contenteditable');

        const sKids = Array.from(src.children);
        const dKids = Array.from(dst.children);
        for (let i = 0; i < Math.min(sKids.length, dKids.length); i++) {
            walk(sKids[i], dKids[i]);
        }
    };
    walk(liveEl, clone);
    return clone;
};

// Build a clean bounded layout for Mind Map / PERT graphs so nodes & SVG edges never clip off-canvas
const buildGraphExportNode = (boardData, cs, bg) => {
    const nodes = boardData.nodes || [];
    const edges = boardData.edges || [];
    const pad = 48;
    const minX = nodes.length ? Math.min(...nodes.map(n => n.x)) : 0;
    const minY = nodes.length ? Math.min(...nodes.map(n => n.y)) : 0;
    const maxX = nodes.length ? Math.max(...nodes.map(n => n.x + 144)) : 400;
    const maxY = nodes.length ? Math.max(...nodes.map(n => n.y + 84)) : 260;
    const ox = -minX + pad;
    const oy = -minY + pad;
    const width = Math.max(480, Math.ceil(maxX - minX + pad * 2));
    const height = Math.max(280, Math.ceil(maxY - minY + pad * 2));

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:' + width + 'px;height:' + height + 'px;background:' + bg + ';overflow:hidden;font-family:Inter,system-ui,sans-serif;';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('xmlns', svgNS);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.style.cssText = 'position:absolute;left:0;top:0;width:' + width + 'px;height:' + height + 'px;';

    const strokeColor = resolveCssVars('var(--zb-border-strong)', cs) || '#594E47';
    edges.forEach(edge => {
        const f = nodes.find(n => n.id === edge.from);
        const t = nodes.find(n => n.id === edge.to);
        if (!f || !t) return;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', String(f.x + 68 + ox));
        line.setAttribute('y1', String(f.y + 26 + oy));
        line.setAttribute('x2', String(t.x + 68 + ox));
        line.setAttribute('y2', String(t.y + 26 + oy));
        line.setAttribute('stroke', strokeColor);
        line.setAttribute('stroke-width', '2');
        svg.appendChild(line);
    });
    wrap.appendChild(svg);

    const surfaceCol = resolveCssVars('var(--zb-surface)', cs) || '#231F1C';
    const strongCol = resolveCssVars('var(--zb-fg-strong)', cs) || '#D7DCE0';
    const borderCol = resolveCssVars('var(--zb-border-strong)', cs) || '#594E47';

    edges.forEach(edge => {
        if (!edge.text) return;
        const f = nodes.find(n => n.id === edge.from);
        const t = nodes.find(n => n.id === edge.to);
        if (!f || !t) return;
        const mx = (f.x + 68 + t.x + 68) / 2 + ox;
        const my = (f.y + 26 + t.y + 26) / 2 + oy;
        const lbl = document.createElement('div');
        lbl.textContent = edge.text;
        lbl.style.cssText = 'position:absolute;left:' + (mx - 36) + 'px;top:' + (my - 12) + 'px;min-width:72px;text-align:center;font-size:11px;font-family:JetBrains Mono,monospace;font-weight:600;padding:2px 6px;border-radius:6px;background:' + surfaceCol + ';border:1px solid ' + borderCol + ';color:' + strongCol + ';';
        wrap.appendChild(lbl);
    });

    nodes.forEach(n => {
        const card = document.createElement('div');
        card.textContent = n.text || '';
        const toneBg = resolveCssVars(TONE_BG[n.tone] || 'var(--zb-surface)', cs) || surfaceCol;
        card.style.cssText = 'position:absolute;left:' + (n.x + ox) + 'px;top:' + (n.y + oy) + 'px;width:136px;padding:10px;border-radius:12px;border:2px solid ' + borderCol + ';background:' + toneBg + ';color:' + strongCol + ';font-size:12px;font-weight:600;text-align:center;line-height:1.35;white-space:pre-wrap;box-sizing:border-box;';
        wrap.appendChild(card);
    });

    return { node: wrap, width, height };
};

const Icons = {
    Boards: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><rect width="18" height="18" x="3" y="3" rx="2.5"/><path d="M8 7v7M12 7v4M16 7v9"/></svg>,
    Trash: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>,
    Download: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    Back: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m15 18-6-6 6-6"/></svg>,
    Right: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m9 18 6-6-6-6"/></svg>,
    Down: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 9 6 6 6-6"/></svg>,
    Link: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>,
    Info: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9.5"/><path d="M12 16v-4M12 8h.01"/></svg>,
    Plus: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>,
    Layers: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>,
    Check: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>,
    Pen: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
};

// Unified Zenbones Board Templates & Tints
const BOARD_TEMPLATES = {
    kanban: { title: 'Kanban Board', desc: 'Track pipelines across customizable columns and swimlane groups.', tint: 'accent', defaultData: { type: 'kanban', useGroups: false, groups: [], columns: [{ title: 'To Do', items: [] }, { title: 'In Progress', items: [] }, { title: 'Done', items: [] }] } },
    scrum: { title: 'Scrum Board', desc: 'Agile sprint workflow with feature swimlanes and stage columns.', tint: 'magenta', defaultData: { type: 'kanban', useGroups: true, groups: [{ id: 'g1', title: 'Sprint 1', color: 'var(--zb-magenta)' }], columns: [{ title: 'Backlog', items: [] }, { title: 'Sprint', items: [] }, { title: 'In Progress', items: [] }, { title: 'Review', items: [] }, { title: 'Done', items: [] }] } },
    swot: { title: 'SWOT Analysis', desc: 'Evaluate Strengths, Weaknesses, Opportunities, and Threats.', tint: 'green', defaultData: { type: 'grid', grid: [{ title: 'Strengths', content: '1. ', tone: 'green' }, { title: 'Weaknesses', content: '1. ', tone: 'red' }, { title: 'Opportunities', content: '1. ', tone: 'accent' }, { title: 'Threats', content: '1. ', tone: 'yellow' }] } },
    eisenhower: { title: 'Eisenhower Matrix', desc: 'Prioritize work clearly by Urgency versus Importance.', tint: 'yellow', defaultData: { type: 'grid', grid: [{ title: 'Do (Urgent & Important)', content: '1. ', tone: 'red' }, { title: 'Schedule (Important)', content: '1. ', tone: 'accent' }, { title: 'Delegate (Urgent)', content: '1. ', tone: 'yellow' }, { title: 'Drop (Low Value)', content: '1. ', tone: 'green' }] } },
    mindmap: { title: 'Mind Map', desc: 'Freeform spatial canvas for connected ideas and concepts.', tint: 'cyan', defaultData: { type: 'graph', nodes: [{ id: 'root', x: 240, y: 160, text: 'Central Idea', tone: 'accent' }], edges: [] } },
    pert: { title: 'PERT Chart', desc: 'Dependency network diagram with editable edge durations.', tint: 'accent', defaultData: { type: 'graph', subType: 'pert', nodes: [{ id: 'start', x: 80, y: 160, text: 'Start', tone: 'green' }, { id: 'end', x: 420, y: 160, text: 'Finish', tone: 'red' }], edges: [] } },
    sipoc: { title: 'SIPOC Diagram', desc: 'Map Suppliers, Inputs, Process, Outputs, and Customers.', tint: 'cyan', defaultData: { type: 'table', columns: ['Suppliers', 'Inputs', 'Process', 'Outputs', 'Customers'], rows: [['', '', '', '', '']] } },
    rule10: { title: '10-10-10 Rule', desc: 'Weigh choices across 10 minutes, 10 months, and 10 years.', tint: 'magenta', defaultData: { type: 'grid', cols: 3, grid: [{ title: '10 Minutes', content: '1. ', tone: 'neutral' }, { title: '10 Months', content: '1. ', tone: 'accent' }, { title: '10 Years', content: '1. ', tone: 'magenta' }] } },
    risk: { title: 'Risk Matrix', desc: '5×5 likelihood vs impact heatmap for project risk tracking.', tint: 'red', defaultData: { type: 'risk', cells: Array(25).fill('') } }
};

const TONE_BG = {
    neutral: 'var(--zb-surface)',
    accent: 'var(--zb-accent-soft)',
    green: 'var(--zb-green-soft)',
    red: 'var(--zb-red-soft)',
    yellow: 'var(--zb-yellow-soft)',
    magenta: 'var(--zb-magenta-soft)',
    cyan: 'var(--zb-cyan-soft)'
};
const TONE_DOT = {
    neutral: 'var(--zb-border-strong)',
    accent: 'var(--zb-accent)',
    green: 'var(--zb-green)',
    red: 'var(--zb-red)',
    yellow: 'var(--zb-yellow)',
    magenta: 'var(--zb-magenta)',
    cyan: 'var(--zb-cyan)'
};
const GROUP_DOTS = ['var(--zb-accent)', 'var(--zb-magenta)', 'var(--zb-green)', 'var(--zb-yellow)', 'var(--zb-cyan)'];
const CARD_TONES = ['neutral', 'accent', 'green', 'yellow', 'red'];

const INSTRUCTIONS = {
    kanban: 'Drag cards between columns (or use ← → arrows on touch). Edit task text in the first column. Toggle Groups for swimlanes.',
    scrum: 'Sprint workflow with feature swimlanes. Click the pencil/check icon on first-column cards to edit.',
    swot: 'Click any quadrant to add auto-numbered strategic items.',
    eisenhower: 'Prioritize tasks across Urgent/Important quadrants.',
    mindmap: 'Double-click background to add a node. Select a node to drag its link port and connect nodes.',
    pert: 'Connect nodes via the right link port. Click any edge value to edit duration.',
    sipoc: 'Edit process cells and click Generate Flow to visualize the Process column.',
    risk: 'Click any cell to log a risk mapped by Likelihood × Impact.',
    rule10: 'Weigh decisions across three time horizons.'
};

const EditableDiv = ({ value, onChange, className, placeholder, minHeight }) => {
    const ref = useRef(null);
    useEffect(() => {
        if (ref.current && ref.current.innerText !== (value || '')) ref.current.innerText = value || '';
    }, [value]);
    return (
        <div
            ref={ref}
            contentEditable
            suppressContentEditableWarning
            onInput={e => onChange({ target: { value: e.currentTarget.innerText } })}
            onMouseDown={e => e.stopPropagation()}
            onPointerDown={e => e.stopPropagation()}
            className={'zb-editable outline-none whitespace-pre-wrap ' + (className || '')}
            style={{ minHeight: minHeight ? (minHeight + 'px') : 'auto' }}
            data-placeholder={placeholder || ''}
        />
    );
};

/* --- Graph Editor (Mind Map / PERT) --- */
const GraphEditor = ({ data, onUpdate }) => {
    const [nodes, setNodes] = useState(data.nodes || []);
    const [edges, setEdges] = useState(data.edges || []);
    const [selected, setSelected] = useState(new Set());
    const [selectedEdge, setSelectedEdge] = useState(null);
    const [interaction, setInteraction] = useState(null);
    const [scale, setScale] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const wrapRef = useRef(null);

    useEffect(() => { onUpdate({ nodes, edges }); }, [nodes, edges]);

    const deleteSelected = useCallback(() => {
        if (selectedEdge !== null) { setEdges(es => es.filter((_, i) => i !== selectedEdge)); setSelectedEdge(null); }
        if (selected.size > 0) {
            setNodes(ns => ns.filter(n => !selected.has(n.id)));
            setEdges(es => es.filter(e => !selected.has(e.from) && !selected.has(e.to)));
            setSelected(new Set());
        }
    }, [selected, selectedEdge]);

    const getPos = (e) => {
        const r = wrapRef.current.getBoundingClientRect();
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: (cx - r.left - pan.x) / scale, y: (cy - r.top - pan.y) / scale };
    };

    const onDown = (e, kind, id) => {
        e.stopPropagation();
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        if (kind === 'bg') {
            setSelected(new Set()); setSelectedEdge(null);
            setInteraction({ type: 'pan', sx: cx, sy: cy, px: pan.x, py: pan.y });
        } else if (kind === 'node') {
            setSelectedEdge(null);
            const next = new Set([id]);
            setSelected(next);
            const p = getPos(e);
            setInteraction({ type: 'drag', sx: p.x, sy: p.y, ids: Array.from(next) });
        } else if (kind === 'port') {
            const p = getPos(e);
            setInteraction({ type: 'connect', from: id, cx: p.x, cy: p.y });
        }
    };

    const onMove = (e) => {
        if (!interaction) return;
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        if (interaction.type === 'pan') {
            setPan({ x: interaction.px + (cx - interaction.sx), y: interaction.py + (cy - interaction.sy) });
            return;
        }
        const p = getPos(e);
        if (interaction.type === 'drag') {
            const dx = p.x - interaction.sx, dy = p.y - interaction.sy;
            setNodes(ns => ns.map(n => interaction.ids.includes(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n));
            setInteraction({ ...interaction, sx: p.x, sy: p.y });
        } else if (interaction.type === 'connect') {
            setInteraction({ ...interaction, cx: p.x, cy: p.y });
        }
    };

    const onUp = (e) => {
        if (interaction && interaction.type === 'connect') {
            const hit = nodes.find(n => interaction.cx >= n.x - 10 && interaction.cx <= n.x + 150 && interaction.cy >= n.y - 10 && interaction.cy <= n.y + 70);
            if (hit && hit.id !== interaction.from) {
                setEdges(es => [...es, { from: interaction.from, to: hit.id, text: '' }]);
            }
        }
        setInteraction(null);
    };

    const addNode = (e) => {
        const p = getPos(e);
        setNodes(ns => [...ns, { id: 'n' + Date.now(), x: p.x - 68, y: p.y - 24, text: 'New Node', tone: 'neutral' }]);
    };

    return (
        <div className="w-full h-full relative overflow-hidden bg-zb-bg select-none zb-board-surface">
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
                <span className="px-2 py-1 rounded-lg bg-zb-surface border border-zb-border text-[11px] font-mono text-zb-muted">{Math.round(scale * 100)}%</span>
                <button onClick={() => setScale(s => Math.max(0.4, +(s - 0.15).toFixed(2)))} className="zb-btn !h-7 !px-2">-</button>
                <button onClick={() => setScale(s => Math.min(2.2, +(s + 0.15).toFixed(2)))} className="zb-btn !h-7 !px-2">+</button>
                <button onClick={() => { setScale(1); setPan({ x: 0, y: 0 }); }} className="zb-btn !h-7 !px-2 !text-[11px]">Reset</button>
                {(selected.size > 0 || selectedEdge !== null) && (
                    <button onClick={deleteSelected} className="zb-btn zb-btn-danger !h-7 !px-2 !text-[11px]"><Icons.Trash className="w-3.5 h-3.5" /> Delete</button>
                )}
            </div>

            <div ref={wrapRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
                 onMouseDown={e => onDown(e, 'bg')} onMouseMove={onMove} onMouseUp={onUp}
                 onTouchStart={e => onDown(e, 'bg')} onTouchMove={onMove} onTouchEnd={onUp}
                 onDoubleClick={addNode}
                 onWheel={e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setScale(s => Math.max(0.4, Math.min(2.2, s - e.deltaY * 0.002))); } }}>
                <div className="capture-target" style={{ transform: 'translate(' + pan.x + 'px,' + pan.y + 'px) scale(' + scale + ')', transformOrigin: '0 0', width: '100%', height: '100%' }}>
                    <svg className="absolute inset-0 overflow-visible pointer-events-none" style={{ width: 4000, height: 4000 }}>
                        {edges.map((edge, i) => {
                            const f = nodes.find(n => n.id === edge.from);
                            const t = nodes.find(n => n.id === edge.to);
                            if (!f || !t) return null;
                            const mx = (f.x + 68 + t.x + 68) / 2, my = (f.y + 26 + t.y + 26) / 2;
                            return (
                                <g key={i} className="pointer-events-auto cursor-pointer" onClick={e => { e.stopPropagation(); setSelectedEdge(i); }}>
                                    <line x1={f.x + 68} y1={f.y + 26} x2={t.x + 68} y2={t.y + 26} stroke="transparent" strokeWidth="18" />
                                    <line x1={f.x + 68} y1={f.y + 26} x2={t.x + 68} y2={t.y + 26} stroke={selectedEdge === i ? 'var(--zb-red)' : 'var(--zb-border-strong)'} strokeWidth="2" />
                                    {data.subType === 'pert' && (
                                        <foreignObject x={mx - 42} y={my - 14} width="84" height="28">
                                            <input
                                                className="w-full h-full text-center text-[11px] font-mono font-semibold bg-zb-surface border border-zb-border rounded-md text-zb-strong outline-none"
                                                placeholder="Days"
                                                value={edge.text || ''}
                                                onMouseDown={e => e.stopPropagation()}
                                                onChange={e => { const next = [...edges]; next[i] = { ...next[i], text: e.target.value }; setEdges(next); }}
                                            />
                                        </foreignObject>
                                    )}
                                </g>
                            );
                        })}
                        {interaction && interaction.type === 'connect' && (() => {
                            const f = nodes.find(n => n.id === interaction.from);
                            if (!f) return null;
                            return <line x1={f.x + 136} y1={f.y + 26} x2={interaction.cx} y2={interaction.cy} stroke="var(--zb-accent)" strokeWidth="2" strokeDasharray="5,5" />;
                        })()}
                    </svg>

                    {nodes.map(node => {
                        const isSel = selected.has(node.id);
                        const bg = TONE_BG[node.tone] || 'var(--zb-surface)';
                        return (
                            <div
                                key={node.id}
                                className="absolute w-[136px] p-2.5 rounded-xl border-2 shadow-md group cursor-move"
                                style={{
                                    left: node.x, top: node.y,
                                    background: bg,
                                    borderColor: isSel ? 'var(--zb-accent)' : 'var(--zb-border-strong)'
                                }}
                                onMouseDown={e => onDown(e, 'node', node.id)}
                                onTouchStart={e => onDown(e, 'node', node.id)}
                            >
                                <EditableDiv
                                    value={node.text}
                                    onChange={e => setNodes(ns => ns.map(n => n.id === node.id ? { ...n, text: e.target.value } : n))}
                                    className="text-xs font-semibold text-center text-zb-strong"
                                    minHeight={22}
                                />
                                <div
                                    title="Drag to connect"
                                    onMouseDown={e => onDown(e, 'port', node.id)}
                                    onTouchStart={e => onDown(e, 'port', node.id)}
                                    className={'absolute top-1/2 -right-3 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--zb-accent)] text-[#F7F5F4] flex items-center justify-center shadow cursor-crosshair transition-opacity ' + (isSel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}
                                >
                                    <Icons.Link className="w-3 h-3" />
                                </div>
                                <div className={'absolute -bottom-6 left-0 right-0 flex justify-center gap-1 transition-opacity ' + (isSel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
                                    {CARD_TONES.map(tn => (
                                        <button key={tn} onClick={e => { e.stopPropagation(); setNodes(ns => ns.map(n => n.id === node.id ? { ...n, tone: tn } : n)); }}
                                                className="w-3.5 h-3.5 rounded-full border border-black/20" style={{ background: TONE_DOT[tn] }} />
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

/* --- Active Board Renderer --- */
const BoardView = ({ board, onUpdate, isExporting }) => {
    const [boardData, setBoardData] = useState(() => {
        const init = JSON.parse(JSON.stringify(board.data.data));
        if (['kanban', 'scrum'].includes(board.subType) || init.type === 'kanban') {
            if (!init.groups || !init.groups.length) init.groups = [{ id: 'g1', title: 'Default', color: GROUP_DOTS[0] }];
            init.columns = (init.columns || []).map(c => ({
                ...c,
                items: (c.items || []).map(i => ({ ...i, id: i.id || Math.random().toString(36).slice(2, 9), groupId: i.groupId || init.groups[0].id }))
            }));
        }
        return init;
    });

    const [collapsed, setCollapsed] = useState({});
    const [dragItem, setDragItem] = useState(null);
    const [sipocFlow, setSipocFlow] = useState(false);
    const [showInfo, setShowInfo] = useState(false);
    const [scale, setScale] = useState(1);

    useEffect(() => {
        onUpdate({ board: { ...board, data: { ...board.data, data: boardData } } });
    }, [boardData]);

    const handleGridChange = (idx, val) => {
        const prev = boardData.grid[idx].content || '';
        const lines = val.split('\\n');
        if (val.endsWith('\\n') && val.length > prev.length) val += lines.length + '. ';
        const grid = [...boardData.grid];
        grid[idx] = { ...grid[idx], content: val };
        setBoardData({ ...boardData, grid });
    };

    const toggleGroups = () => {
        const next = !boardData.useGroups;
        const groups = boardData.groups && boardData.groups.length ? [...boardData.groups] : [{ id: 'g1', title: 'General', color: GROUP_DOTS[0] }];
        const cols = boardData.columns.map(c => ({ ...c, items: c.items.map(i => ({ ...i, groupId: i.groupId || groups[0].id })) }));
        setBoardData({ ...boardData, useGroups: next, groups, columns: cols });
    };

    const addGroup = () => {
        setBoardData({ ...boardData, groups: [...boardData.groups, { id: 'g' + Date.now(), title: 'New Group', color: GROUP_DOTS[boardData.groups.length % GROUP_DOTS.length] }] });
    };

    const addCol = (idx) => {
        const columns = [...boardData.columns];
        columns.splice(idx, 0, { title: 'New Stage', items: [] });
        setBoardData({ ...boardData, columns });
    };

    const addCard = (cIdx, groupId) => {
        const columns = [...boardData.columns];
        const card = { id: Math.random().toString(36).slice(2, 9), text: cIdx === 0 ? '' : 'New Task', tone: 'neutral', isEditing: cIdx === 0 };
        if (boardData.useGroups) card.groupId = groupId || boardData.groups[0].id;
        columns[cIdx] = { ...columns[cIdx], items: [...columns[cIdx].items, card] };
        setBoardData({ ...boardData, columns });
    };

    const moveCard = (cIdx, itemId, dir) => {
        const columns = boardData.columns.map(c => ({ ...c, items: [...c.items] }));
        const idx = columns[cIdx].items.findIndex(i => i.id === itemId);
        if (idx === -1 || !columns[cIdx + dir]) return;
        const [item] = columns[cIdx].items.splice(idx, 1);
        columns[cIdx + dir].items.push(item);
        setBoardData({ ...boardData, columns });
    };

    const onDropCard = (e, targetCIdx, targetGroupId) => {
        e.preventDefault(); e.stopPropagation();
        if (!dragItem) return;
        const columns = boardData.columns.map(c => ({ ...c, items: [...c.items] }));
        const sIdx = columns[dragItem.cIdx].items.findIndex(i => i.id === dragItem.itemId);
        if (sIdx === -1) return;
        const [card] = columns[dragItem.cIdx].items.splice(sIdx, 1);
        if (boardData.useGroups && targetCIdx === 0 && targetGroupId) card.groupId = targetGroupId;
        columns[targetCIdx].items.push(card);
        setBoardData({ ...boardData, columns });
        setDragItem(null);
    };

    const renderCard = (item, cIdx) => {
        const isFirst = cIdx === 0;
        const editing = isFirst && item.isEditing;
        const bg = TONE_BG[item.tone] || 'var(--zb-surface)';
        return (
            <div key={item.id} draggable={!editing} onDragStart={!editing ? () => setDragItem({ cIdx, itemId: item.id }) : undefined}
                 className="group p-2.5 rounded-xl border border-zb-border hover:border-[var(--zb-accent)] transition-colors shadow-sm"
                 style={{ background: bg, cursor: editing ? 'default' : 'grab' }}>
                {editing ? (
                    <EditableDiv value={item.text} placeholder="Write task..." className="text-xs text-zb-strong"
                        onChange={e => {
                            const columns = boardData.columns.map(c => ({ ...c, items: [...c.items] }));
                            const it = columns[cIdx].items.find(x => x.id === item.id);
                            if (it) it.text = e.target.value;
                            setBoardData({ ...boardData, columns });
                        }} />
                ) : (
                    <div className="text-xs text-zb-strong whitespace-pre-wrap leading-relaxed">{item.text || 'New Task'}</div>
                )}
                <div className={'flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-[var(--zb-border-subtle)] ' + (editing ? 'opacity-100' : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity')}>
                    <div className="flex items-center gap-1">
                        {CARD_TONES.map(tn => (
                            <button key={tn} onClick={() => {
                                const columns = boardData.columns.map(c => ({ ...c, items: [...c.items] }));
                                const it = columns[cIdx].items.find(x => x.id === item.id);
                                if (it) it.tone = tn;
                                setBoardData({ ...boardData, columns });
                            }} className="w-3 h-3 rounded-full border border-black/20" style={{ background: TONE_DOT[tn] }} />
                        ))}
                    </div>
                    <div className="flex items-center gap-0.5">
                        {isFirst && (
                            <button onClick={() => {
                                const columns = boardData.columns.map(c => ({ ...c, items: [...c.items] }));
                                const it = columns[cIdx].items.find(x => x.id === item.id);
                                if (it) it.isEditing = !it.isEditing;
                                setBoardData({ ...boardData, columns });
                            }} className="p-1 rounded hover:bg-zb-surface3 text-[var(--zb-accent-bright)]">
                                {editing ? <Icons.Check className="w-3.5 h-3.5" /> : <Icons.Pen className="w-3 h-3" />}
                            </button>
                        )}
                        <button disabled={cIdx === 0} onClick={() => moveCard(cIdx, item.id, -1)} className="p-1 rounded hover:bg-zb-surface3 text-zb-muted disabled:opacity-25"><Icons.Back className="w-3 h-3" /></button>
                        <button disabled={cIdx === boardData.columns.length - 1} onClick={() => moveCard(cIdx, item.id, 1)} className="p-1 rounded hover:bg-zb-surface3 text-zb-muted disabled:opacity-25"><Icons.Right className="w-3 h-3" /></button>
                        <button onClick={() => {
                            const columns = [...boardData.columns];
                            columns[cIdx] = { ...columns[cIdx], items: columns[cIdx].items.filter(x => x.id !== item.id) };
                            setBoardData({ ...boardData, columns });
                        }} className="p-1 rounded hover:bg-[var(--zb-red-soft)] text-zb-muted hover:text-[var(--zb-red)]"><Icons.Trash className="w-3 h-3" /></button>
                    </div>
                </div>
            </div>
        );
    };

    let body = null;
    if (boardData.type === 'graph') {
        body = <GraphEditor data={boardData} onUpdate={upd => setBoardData({ ...boardData, ...upd })} />;
    } else if (boardData.type === 'kanban') {
        body = (
            <div className="flex-1 flex flex-col min-h-0 bg-zb-bg zb-board-surface">
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--zb-border-subtle)] bg-zb-surface/60 shrink-0">
                    <button onClick={toggleGroups} className={'zb-btn !h-7 !text-[11px] ' + (boardData.useGroups ? 'border-[var(--zb-accent)] text-[var(--zb-accent-bright)] bg-[var(--zb-accent-soft)]' : '')}>
                        <Icons.Layers className="w-3.5 h-3.5" /> Swimlanes
                    </button>
                    <button onClick={() => addCol(boardData.columns.length)} className="zb-btn !h-7 !text-[11px]">
                        <Icons.Plus className="w-3.5 h-3.5" /> Column
                    </button>
                </div>
                <div className="flex-1 overflow-auto p-3 sm:p-4">
                    <div className="capture-target flex items-start gap-3 min-w-max pb-4" style={{ transform: scale === 1 ? 'none' : ('scale(' + scale + ')'), transformOrigin: '0 0' }}>
                        {boardData.columns.map((col, cIdx) => (
                            <div key={cIdx} onDragOver={e => e.preventDefault()} onDrop={e => onDropCard(e, cIdx)}
                                 className="w-[268px] shrink-0 bg-zb-surface2 border border-zb-border rounded-2xl p-2.5 flex flex-col gap-2">
                                <div className="flex items-center justify-between gap-1.5 px-1">
                                    <input className="bg-transparent focus:bg-zb-surface rounded px-1.5 py-0.5 text-sm font-bold text-zb-strong outline-none flex-1 min-w-0"
                                           value={col.title}
                                           onChange={e => { const columns = [...boardData.columns]; columns[cIdx] = { ...columns[cIdx], title: e.target.value }; setBoardData({ ...boardData, columns }); }} />
                                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-zb-surface3 text-zb-muted">{col.items.length}</span>
                                    {boardData.columns.length > 1 && (
                                        <button onClick={() => { const columns = [...boardData.columns]; columns.splice(cIdx, 1); setBoardData({ ...boardData, columns }); }} className="text-zb-muted hover:text-[var(--zb-red)] p-1"><Icons.Trash className="w-3 h-3" /></button>
                                    )}
                                </div>

                                {boardData.useGroups ? boardData.groups.map(g => {
                                    const items = col.items.filter(i => i.groupId === g.id);
                                    const key = cIdx + '-' + g.id;
                                    const isCol = !isExporting && collapsed[key];
                                    return (
                                        <div key={g.id} onDragOver={e => e.preventDefault()} onDrop={e => onDropCard(e, cIdx, g.id)}
                                             className="rounded-xl p-1.5 bg-zb-surface/60 border border-[var(--zb-border-subtle)] flex flex-col gap-1.5">
                                            <div className="flex items-center gap-1.5 px-0.5">
                                                <button onClick={() => setCollapsed(p => ({ ...p, [key]: !p[key] }))} className="text-zb-muted">
                                                    {isCol ? <Icons.Right className="w-3.5 h-3.5" /> : <Icons.Down className="w-3.5 h-3.5" />}
                                                </button>
                                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: g.color }} />
                                                {cIdx === 0 ? (
                                                    <input value={g.title} onChange={e => setBoardData({ ...boardData, groups: boardData.groups.map(x => x.id === g.id ? { ...x, title: e.target.value } : x) })}
                                                           className="text-xs font-semibold text-zb-strong bg-transparent outline-none flex-1 min-w-0" />
                                                ) : (
                                                    <span className="text-xs font-semibold text-zb-strong truncate flex-1">{g.title}</span>
                                                )}
                                                <span className="text-[10px] font-mono text-zb-muted">{items.length}</span>
                                            </div>
                                            {!isCol && (
                                                <>
                                                    {items.map(it => renderCard(it, cIdx))}
                                                    <button onClick={() => addCard(cIdx, g.id)} className="w-full py-1 text-[11px] font-medium text-zb-muted hover:text-zb-strong hover:bg-zb-surface3 rounded-lg border border-dashed border-zb-border">+ Card</button>
                                                </>
                                            )}
                                        </div>
                                    );
                                }) : (
                                    <div className="flex flex-col gap-2">
                                        {col.items.map(it => renderCard(it, cIdx))}
                                        <button onClick={() => addCard(cIdx)} className="w-full py-1.5 text-xs font-medium text-zb-muted hover:text-zb-strong hover:bg-zb-surface3 rounded-xl border border-dashed border-zb-border">+ Add Card</button>
                                    </div>
                                )}

                                {boardData.useGroups && cIdx === 0 && (
                                    <button onClick={addGroup} className="w-full py-1.5 text-xs font-medium text-[var(--zb-accent-bright)] hover:bg-[var(--zb-accent-soft)] rounded-xl border border-dashed border-[var(--zb-accent)]/50">+ Add Group</button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    } else if (boardData.type === 'grid') {
        const cols = boardData.cols === 3 ? 'zb-grid-3' : 'zb-grid-2';
        body = (
            <div className="flex-1 overflow-auto p-4 bg-zb-bg zb-board-surface">
                <div className={'capture-target grid gap-3.5 ' + cols}>
                    {boardData.grid.map((area, idx) => (
                        <div key={idx} className="rounded-2xl border border-zb-border p-4 flex flex-col gap-2.5 shadow-sm" style={{ background: TONE_BG[area.tone] || 'var(--zb-surface)' }}>
                            <div className="flex items-center gap-2 text-sm font-bold text-zb-strong">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: TONE_DOT[area.tone] || 'var(--zb-accent)' }} />
                                {area.title}
                            </div>
                            <EditableDiv value={area.content} onChange={e => handleGridChange(idx, e.target.value)}
                                         placeholder="Start typing..." minHeight={140}
                                         className="flex-1 p-3 rounded-xl bg-zb-bg/65 text-sm text-zb-strong leading-relaxed border border-[var(--zb-border-subtle)]" />
                        </div>
                    ))}
                </div>
            </div>
        );
    } else if (boardData.type === 'risk') {
        const likelihoods = ['Almost Certain', 'Likely', 'Possible', 'Unlikely', 'Rare'];
        const impacts = ['Insig.', 'Minor', 'Moderate', 'Major', 'Catastrophic'];
        const tones = [
            ['yellow', 'red', 'red', 'red', 'red'],
            ['yellow', 'yellow', 'red', 'red', 'red'],
            ['green', 'yellow', 'yellow', 'red', 'red'],
            ['green', 'green', 'yellow', 'yellow', 'red'],
            ['green', 'green', 'green', 'yellow', 'yellow']
        ];
        body = (
            <div className="flex-1 overflow-auto p-4 bg-zb-bg zb-board-surface">
                <div className="capture-target min-w-[620px]">
                    <div className="grid gap-1.5" style={{ gridTemplateColumns: '108px repeat(5, 1fr)' }}>
                        <div className="flex items-end justify-end p-2 text-[10px] font-mono text-zb-muted uppercase">L \\ I</div>
                        {impacts.map(im => <div key={im} className="text-center text-xs font-bold text-zb-strong p-2">{im}</div>)}
                        {likelihoods.map((lh, r) => (
                            <React.Fragment key={lh}>
                                <div className="flex items-center justify-end pr-2 text-xs font-semibold text-zb-muted text-right">{lh}</div>
                                {tones[r].map((tn, c) => {
                                    const idx = r * 5 + c;
                                    return (
                                        <div key={idx} className="rounded-xl p-2 min-h-[78px] border border-zb-border" style={{ background: TONE_BG[tn] }}>
                                            <EditableDiv value={(boardData.cells || [])[idx] || ''} placeholder="Risk..." className="text-xs text-zb-strong"
                                                onChange={e => { const cells = [...(boardData.cells || Array(25).fill(''))]; cells[idx] = e.target.value; setBoardData({ ...boardData, cells }); }} />
                                        </div>
                                    );
                                })}
                            </React.Fragment>
                        ))}
                    </div>
                </div>
            </div>
        );
    } else if (boardData.type === 'table') {
        body = (
            <div className="flex-1 overflow-auto p-4 bg-zb-bg zb-board-surface">
                <div className="capture-target">
                    <div className="overflow-x-auto border border-zb-border rounded-2xl bg-zb-surface">
                        <table className="w-full border-collapse min-w-[640px]">
                            <thead>
                                <tr>{boardData.columns.map((c, i) => <th key={i} className="p-3 bg-zb-surface2 border-b border-zb-border text-left text-xs font-bold uppercase tracking-wider text-zb-muted">{c}</th>)}</tr>
                            </thead>
                            <tbody>
                                {boardData.rows.map((row, ri) => (
                                    <tr key={ri}>
                                        {row.map((cell, ci) => (
                                            <td key={ci} className="p-2 border-b border-[var(--zb-border-subtle)] border-r border-[var(--zb-border-subtle)] last:border-r-0 align-top">
                                                <EditableDiv value={cell} placeholder="..." className="text-xs text-zb-strong min-h-[42px] p-1"
                                                    onChange={e => { const rows = boardData.rows.map(r => [...r]); rows[ri][ci] = e.target.value; setBoardData({ ...boardData, rows }); }} />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex gap-2 mt-4">
                        <button onClick={() => setBoardData({ ...boardData, rows: [...boardData.rows, Array(boardData.columns.length).fill('')] })} className="zb-btn">
                            <Icons.Plus className="w-3.5 h-3.5" /> Add Row
                        </button>
                        <button onClick={() => setSipocFlow(v => !v)} className="zb-btn zb-btn-primary">
                            {sipocFlow ? 'Hide Flow' : 'Generate Flow'}
                        </button>
                    </div>
                    {sipocFlow && (
                        <div className="mt-4 p-4 rounded-2xl bg-zb-surface border border-zb-border flex items-center gap-3 overflow-x-auto">
                            {boardData.rows.filter(r => r[2] && r[2].trim()).map((r, i, arr) => (
                                <React.Fragment key={i}>
                                    <div className="px-4 py-2.5 rounded-xl border border-[var(--zb-accent)] bg-[var(--zb-accent-soft)] text-xs font-semibold text-zb-strong shrink-0">{r[2]}</div>
                                    {i < arr.length - 1 && <span className="text-zb-muted font-bold">→</span>}
                                </React.Fragment>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
            {body}
            <div className="absolute bottom-3 left-3 z-30">
                <button onClick={() => setShowInfo(v => !v)} className="w-8 h-8 rounded-full bg-zb-surface border border-zb-border shadow-md flex items-center justify-center text-zb-muted hover:text-[var(--zb-accent-bright)]" title="Board Tips">
                    <Icons.Info className="w-4 h-4" />
                </button>
                {showInfo && (
                    <div className="animate-zb-pop absolute bottom-10 left-0 w-64 p-3 rounded-xl bg-zb-surface2 border border-zb-border shadow-2xl text-xs text-zb-fg leading-relaxed">
                        {INSTRUCTIONS[board.subType] || 'Organize your ideas.'}
                    </div>
                )}
            </div>
        </div>
    );
};

/* --- Main Boards App (Template Gallery + Header + Export) --- */
const ProductivityBoards = ({ data, onUpdate, title }) => {
    const fileInputRef = useRef(null);
    const contentRef = useRef(null);
    const menuRef = useRef(null);
    const [showExport, setShowExport] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const currentBoard = (data && data.board) || null;

    useEffect(() => {
        const src = 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js';
        if (!window.htmlToImage && !document.querySelector('script[src="' + src + '"]')) {
            const s = document.createElement('script'); s.src = src; s.async = true; document.head.appendChild(s);
        }
    }, []);

    useEffect(() => {
        const onDown = (e) => { if (showExport && menuRef.current && !menuRef.current.contains(e.target)) setShowExport(false); };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [showExport]);

    const parseAndLoadJson = (rawText, name) => {
        try {
            const parsed = JSON.parse(rawText);
            let subType = parsed.subType || 'kanban';
            const innerData = parsed.data || parsed;
            if (!parsed.subType) {
                if (innerData.type === 'grid' && innerData.cols === 3) subType = 'rule10';
                else if (innerData.type === 'grid' && innerData.grid && innerData.grid[0] && innerData.grid[0].title === 'Strengths') subType = 'swot';
                else if (innerData.type === 'grid') subType = 'eisenhower';
                else if (innerData.type === 'graph' && innerData.subType === 'pert') subType = 'pert';
                else if (innerData.type === 'graph') subType = 'mindmap';
                else if (innerData.type === 'table') subType = 'sipoc';
                else if (innerData.type === 'risk') subType = 'risk';
            }
            onUpdate({ board: { id: 'b' + Date.now(), title: (name || 'Board').replace(/\\.json$/i, ''), subType, data: { subType, data: innerData } } });
        } catch (e) {
            notify('Invalid board JSON file', 'error');
        }
    };

    useEffect(() => {
        if (data && data.fileData && !data.board) parseAndLoadJson(data.fileData, title);
    }, [data && data.fileData]);

    const createBoard = (key) => {
        const tpl = BOARD_TEMPLATES[key];
        onUpdate({ board: { id: 'b' + Date.now(), title: tpl.title, subType: key, data: { subType: key, data: JSON.parse(JSON.stringify(tpl.defaultData)) } } });
    };

    const toMarkdown = (b) => {
        const d = b.data.data;
        let md = '# ' + (b.title || 'Board') + '\\n\\n';
        if (d.type === 'kanban') {
            d.columns.forEach(c => { md += '## ' + c.title + '\\n'; c.items.forEach(i => { md += '- ' + (i.text || '').replace(/\\n/g, ' ') + '\\n'; }); md += '\\n'; });
        } else if (d.type === 'grid') {
            d.grid.forEach(g => { md += '## ' + g.title + '\\n' + (g.content || '') + '\\n\\n'; });
        } else if (d.type === 'table') {
            md += '| ' + d.columns.join(' | ') + ' |\\n| ' + d.columns.map(() => '---').join(' | ') + ' |\\n';
            d.rows.forEach(r => { md += '| ' + r.map(c => (c || '').replace(/\\n/g, ' ')).join(' | ') + ' |\\n'; });
        } else if (d.type === 'graph') {
            md += '## Nodes\\n'; (d.nodes || []).forEach(n => { md += '- ' + n.text + '\\n'; });
        }
        return md;
    };

    const handleExport = (fmt) => {
        setShowExport(false);
        const fname = (currentBoard.title || 'board').trim();
        if (fmt === 'copy') { window.CanvasOS.copyText(toMarkdown(currentBoard), 'Board copied as Markdown'); return; }
        if (fmt === 'md') { window.CanvasOS.downloadText(toMarkdown(currentBoard), fname + '.md', 'text/markdown'); notify('Exported .md', 'success'); return; }
        if (fmt === 'json') {
            const payload = JSON.stringify({ type: 'board', subType: currentBoard.subType, data: currentBoard.data.data }, null, 2);
            window.CanvasOS.downloadText(payload, fname + '.json', 'application/json');
            notify('Exported .json', 'success');
            return;
        }
        if (fmt === 'png') {
            if (!window.htmlToImage) { notify('PNG exporter loading, retry shortly', 'error'); return; }
            setIsExporting(true);
            setTimeout(async () => {
                let holder = null;
                try {
                    const cs = getComputedStyle(document.documentElement);
                    const bg = (cs.getPropertyValue('--zb-bg') || '').trim() || '#1C1917';
                    const bData = currentBoard.data.data;

                    holder = document.createElement('div');
                    // Mount at (0,0) behind the translucent exporting veil so Chromium always paints pixels (fixes blank PNG!)
                    holder.style.cssText = 'position:fixed;left:0;top:0;z-index:19999;padding:28px;background:' + bg + ';box-sizing:border-box;pointer-events:none;';

                    let w = 0;
                    let h = 0;

                    if (bData.type === 'graph') {
                        const g = buildGraphExportNode(bData, cs, bg);
                        holder.appendChild(g.node);
                        w = g.width + 56;
                        h = g.height + 56;
                    } else {
                        const src = contentRef.current.querySelector('.capture-target') || contentRef.current;
                        const cloned = cloneBoardForExport(src, cs);
                        cloned.style.transform = 'none';
                        cloned.style.zoom = '1';
                        cloned.style.margin = '0';
                        if (bData.type === 'kanban' || bData.type === 'table') {
                            cloned.style.width = 'max-content';
                            cloned.style.minWidth = '720px';
                        } else if (bData.type === 'risk') {
                            cloned.style.width = '780px';
                        } else {
                            cloned.style.width = Math.max(760, src.offsetWidth || 760) + 'px';
                        }
                        holder.appendChild(cloned);
                    }

                    document.body.appendChild(holder);
                    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                    await new Promise(r => setTimeout(r, 80));

                    if (!w || !h) {
                        w = Math.ceil(holder.scrollWidth);
                        h = Math.ceil(holder.scrollHeight);
                    }
                    holder.style.width = w + 'px';
                    holder.style.height = h + 'px';

                    const opts = {
                        width: w,
                        height: h,
                        pixelRatio: 2,
                        backgroundColor: bg,
                        skipFonts: true,
                        cacheBust: false,
                        style: { margin: '0', transform: 'none' }
                    };

                    // Warm-up pass prevents blank first-capture in WebKit/Android Chrome
                    try { await window.htmlToImage.toPng(holder, opts); } catch (e) {}
                    const dataUrl = await window.htmlToImage.toPng(holder, opts);

                    if (!dataUrl || dataUrl.length < 200) throw new Error('Empty image output');
                    const a = document.createElement('a');
                    a.download = fname + '.png';
                    a.href = dataUrl;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    notify('Exported ' + fname + '.png', 'success');
                } catch (e) {
                    console.error('Board PNG export error:', e);
                    notify('Image export failed', 'error');
                } finally {
                    if (holder && holder.parentNode) holder.parentNode.removeChild(holder);
                    setIsExporting(false);
                }
            }, 220);
        }
    };

    return (
        <div className="zb-boards flex flex-col w-full h-full bg-zb-bg text-zb-fg overflow-hidden">
            {isExporting && (
                <div className="fixed inset-0 z-[20000] flex items-center justify-center bg-zb-bg/90 backdrop-blur-sm">
                    <div className="px-4 py-2.5 rounded-xl bg-zb-surface border border-zb-border shadow-xl flex items-center gap-2.5 text-xs font-semibold text-zb-strong">
                        <span className="w-4 h-4 rounded-full border-2 border-[var(--zb-accent)] border-t-transparent animate-spin" />
                        Exporting PNG…
                    </div>
                </div>
            )}
            <style dangerouslySetInnerHTML={{ __html: [
                '.zb-boards { container-type: inline-size; container-name: zbboards; }',
                '.zb-board-surface { background: var(--zb-bg); }',
                '.zb-tpl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }',
                '.zb-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
                '.zb-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }',
                '@container zbboards (max-width: 560px) { .zb-grid-2, .zb-grid-3 { grid-template-columns: 1fr; } .zb-tpl-grid { grid-template-columns: 1fr 1fr; } }',
                '@container zbboards (max-width: 360px) { .zb-tpl-grid { grid-template-columns: 1fr; } }',
                '.zb-editable:empty::before { content: attr(data-placeholder); color: var(--zb-fg-muted); opacity: 0.65; pointer-events: none; }'
            ].join('\\n') }} />

            <input type="file" ref={fileInputRef} accept=".json" className="hidden" onChange={e => {
                const f = e.target.files[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = ev => parseAndLoadJson(ev.target.result, f.name);
                r.readAsText(f);
                e.target.value = '';
            }} />

            {currentBoard ? (
                <>
                    <header className="flex items-center justify-between gap-2 px-3 py-2 bg-zb-surface2 border-b border-[var(--zb-border-subtle)] shrink-0 z-30">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                            <button onClick={() => onUpdate({ board: null })} className="zb-btn !h-7 !px-2 shrink-0"><Icons.Back className="w-3.5 h-3.5" /> Templates</button>
                            <input value={currentBoard.title} onChange={e => onUpdate({ board: { ...currentBoard, title: e.target.value } })}
                                   className="bg-transparent focus:bg-zb-bg rounded-md px-2 py-0.5 text-sm font-bold text-zb-strong outline-none flex-1 min-w-0 max-w-xs" />
                        </div>
                        <div className="relative shrink-0" ref={menuRef}>
                            <button onClick={() => setShowExport(v => !v)} className="zb-btn zb-btn-primary !h-7 !px-2.5">
                                <Icons.Download className="w-3.5 h-3.5" /> Export
                            </button>
                            {showExport && (
                                <div className="animate-zb-pop absolute right-0 top-[calc(100%+6px)] w-44 p-1 rounded-xl bg-zb-surface border border-zb-border shadow-2xl z-50 flex flex-col gap-0.5">
                                    <button onClick={() => handleExport('json')} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Save Data (.json)</button>
                                    <button onClick={() => handleExport('png')} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Export Image (.png)</button>
                                    <button onClick={() => handleExport('md')} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Export Markdown (.md)</button>
                                    <button onClick={() => handleExport('copy')} className="text-left px-3 py-2 rounded-lg text-xs hover:bg-zb-surface2 text-zb-strong">Copy as Text</button>
                                </div>
                            )}
                        </div>
                    </header>
                    <div ref={contentRef} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                        <BoardView board={currentBoard} onUpdate={onUpdate} isExporting={isExporting} />
                    </div>
                </>
            ) : (
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 zb-board-surface">
                    <div className="max-w-4xl mx-auto">
                        <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
                            <div className="flex items-center gap-3">
                                <span className="w-10 h-10 rounded-xl app-tint-magenta flex items-center justify-center"><Icons.Boards className="w-5 h-5" /></span>
                                <div>
                                    <h1 className="text-xl font-bold text-zb-strong leading-tight">Productivity Boards</h1>
                                    <p className="text-xs text-zb-muted">Choose a framework or import a saved JSON board.</p>
                                </div>
                            </div>
                            <button onClick={() => fileInputRef.current.click()} className="zb-btn">Import JSON</button>
                        </header>

                        <div className="zb-tpl-grid pb-6">
                            {Object.entries(BOARD_TEMPLATES).map(([key, tpl]) => (
                                <button key={key} onClick={() => createBoard(key)}
                                        className="group text-left p-4 rounded-2xl bg-zb-surface border border-zb-border hover:border-zb-border-strong hover:bg-zb-surface2 transition-all flex flex-col gap-2.5 active:scale-[0.98]">
                                    <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: TONE_BG[tpl.tint], color: TONE_DOT[tpl.tint] }}>
                                        <Icons.Boards className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <div className="text-sm font-bold text-zb-strong">{tpl.title}</div>
                                        <p className="text-xs text-zb-muted mt-0.5 leading-relaxed">{tpl.desc}</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

return ProductivityBoards;
`;