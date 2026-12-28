import { useMemo, useRef, useState } from 'react';
import { Scissors, Undo2, Redo2, Bookmark, RotateCcw } from 'lucide-react';
import { PdfThumb } from './PdfView';
import type { PdfDoc } from '../lib/pdfjs';
import { saveOutput } from '../lib/output';
import { parseRangeParts, range } from '../lib/util';
import './split-workspace.css';

const presetKey = 'pdfcut.visual-split.v1';

function toSpec(cuts: number[], total: number) {
  let start = 1;
  return [...cuts, total].map(end => {
    const part = start === end ? String(start) : start + '-' + end;
    start = end + 1;
    return part;
  }).join(', ');
}

interface Props {
  doc: PdfDoc;
  name: string;
  cacheKey: string;
  spec: string;
  groups: number[][];
  separate: boolean;
  apply: (spec: string, separate: boolean) => void;
}

export function SplitWorkspace({ doc, name, cacheKey, spec, groups, separate, apply }: Props) {
  const total = doc.numPages;
  const planInput = useRef<HTMLInputElement>(null);
  const [first, setFirst] = useState(1);
  const [cutPage, setCutPage] = useState(1);
  const [interval, setInterval] = useState(2);
  const [width, setWidth] = useState(144);
  const [past, setPast] = useState<Array<[string, boolean]>>([]);
  const [future, setFuture] = useState<Array<[string, boolean]>>([]);
  const [notice, setNotice] = useState('');
  const perView = 6;
  const visible = range(first, Math.min(total + 1, first + perView));
  const plan = useMemo(() => {
    let expected = 0;
    const ends = [];
    for (const group of groups) {
      for (const page of group) if (page !== expected++) return null;
      ends.push(expected);
    }
    return total === expected ? ends.slice(0,-1) : null;
  }, [groups,total]);
  const cuts = useMemo(() => new Set(plan), [plan]);
  const output = useMemo(() => separate ? groups : groups.length ? [[...new Set(groups.flat())]] : [], [groups,separate]);
  const [previewPage,setPreviewPage] = useState(0);
  const previewStart = Math.min(previewPage,Math.max(0,Math.floor((output.length-1)/6)))*6;

  function change(next: string, perPart = true) {
    if (next === spec && separate === perPart) return;
    setPast(list => [...list.slice(-29), [spec,separate]]);
    setFuture([]); setPreviewPage(0); setNotice(''); apply(next,perPart);
  }
  function toggleCut(page: number) {
    if (!plan || !Number.isInteger(page) || page < 1 || page >= total) return;
    const next = new Set(separate ? cuts : []);
    if (next.has(page)) next.delete(page);
    else next.add(page);
    change(toSpec([...next].sort((a, b) => a - b), total));
  }

  function travel(back: boolean) {
    const source = back ? past : future;
    const entry = source[source.length-1];
    if (!entry) return;
    if(back){setPast(source.slice(0,-1));setFuture(list=>[...list,[spec,separate]]);}
    else {setFuture(source.slice(0,-1));setPast(list=>[...list,[spec,separate]]);}
    apply(...entry);setPreviewPage(0);setNotice('');
  }
  function preset(save: boolean) {
    try {
      if(save){
        if(!groups.length) throw Error('Enter valid ranges first.');
        localStorage.setItem(presetKey, JSON.stringify({spec,separate,total}));
        setNotice('Preset saved on this device.');
      } else {
        const stored = localStorage.getItem(presetKey);
        if(!stored) throw Error('Save a preset first.');
        const p=JSON.parse(stored);
        if(p.total!==total || typeof p.spec!=='string' || typeof p.separate!=='boolean') throw Error('This preset needs a PDF with the same page count.');
        change(p.spec,p.separate);setNotice('Preset applied.');
      }
    } catch(e){setNotice(e instanceof Error ? e.message : 'Preset unavailable.');}
  }
  const stem=name.replace(/\.pdf$/i,'');
  const previousCut = separate ? plan?.filter(page => page < first).at(-1) : undefined;
  const nextCut = separate ? plan?.find(page => page > first) : undefined;
  const filename = (index: number) => output.length === 1
    ? stem + '-split.pdf'
    : stem + '-part-' + String(index + 1).padStart(3, '0') + '.pdf';

  async function exportManifest() {
    const rows = output.map((pages, index) => {
      const name = filename(index);
      const safeName = /^[\s=+@-]/.test(name) ? "'" + name : name;
      return '"' + safeName.replace(/"/g, '""') + '","' + pages.map(p => p + 1).join(' ') + '"';
    });
    try {
      await saveOutput(new TextEncoder().encode(['Filename,Pages', ...rows].join('\r\n')), stem + '-split-manifest.csv', 'text/csv');
    } catch {
      setNotice('Could not save the output manifest.');
    }
  }

  function selectParity(parity: number) {
    change(range(1, total + 1).filter(page => page % 2 === parity).join(', '), false);
  }

  async function exportPlan() {
    try {
      const bytes = new TextEncoder().encode(JSON.stringify({ version: 1, spec, separate, total }, null, 2));
      await saveOutput(bytes, stem + '-split-plan.json', 'application/json');
    } catch {
      setNotice('Could not save the split plan.');
    }
  }

  async function importPlan(file: File) {
    try {
      if (file.size > 65536) throw new Error('Split plan exceeds 64 KB.');
      const imported = JSON.parse(await file.text());
      if (imported?.version !== 1 || imported.total !== total || typeof imported.spec !== 'string' || typeof imported.separate !== 'boolean') {
        throw new Error('Choose a valid split plan for a PDF with the same page count.');
      }
      parseRangeParts(imported.spec, total);
      change(imported.spec, imported.separate);
      setNotice('Split plan imported.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import the split plan.');
    }
  }

  return <section aria-label="Visual split workspace" className="split-workspace">
    <header><div><h2>Visual split workspace</h2><p>Click the scissors between pages to add or remove a cut.</p></div>
      <div className="split-tools"><button title="Undo cut plan" aria-label="Undo cut plan" disabled={!past.length} onClick={()=>travel(true)}><Undo2 size={16}/></button>
      <button title="Redo cut plan" aria-label="Redo cut plan" disabled={!future.length} onClick={()=>travel(false)}><Redo2 size={16}/></button>
      <button onClick={()=>preset(true)}><Bookmark size={15}/> Save preset</button><button onClick={()=>preset(false)}>Load preset</button></div></header>
    <div className="split-tools split-controls">
      <button onClick={()=>change(toSpec(range(1,total),total))}>Cut every page</button>
      <button disabled={total<2} onClick={()=>change(toSpec([Math.ceil(total/2)],total))}>Split in half</button>
      <button onClick={()=>change(toSpec([],total))}><RotateCcw size={14}/> Reset cuts</button>
      <label>Zoom <select value={width} onChange={e=>setWidth(Number(e.target.value))}><option value={108}>75%</option><option value={144}>100%</option><option value={180}>125%</option></select></label>
    </div>
    <div className="split-tools split-controls">
      <label>Cut page <input type="number" min={1} max={total - 1} value={cutPage} onChange={e => setCutPage(e.target.valueAsNumber || 0)} /></label>
      <button disabled={!plan || !Number.isInteger(cutPage) || cutPage < 1 || cutPage >= total} onClick={() => { toggleCut(cutPage); setFirst(cutPage); }}>Toggle cut by page</button>
      <label>Cut interval <input type="number" min={1} max={total} value={interval} onChange={e => setInterval(e.target.valueAsNumber || 0)} /></label>
      <button disabled={!Number.isInteger(interval) || interval < 1 || interval >= total} onClick={() => change(toSpec(range(1, Math.ceil(total / interval)).map(i => i * interval), total))}>Apply interval</button>
      <button disabled={!groups.length} onClick={async () => {
        try { await navigator.clipboard.writeText(spec); setNotice('Page ranges copied.'); }
        catch { setNotice('Could not copy the page ranges.'); }
      }}>Copy ranges</button>
      <button disabled={!output.length} onClick={() => void exportManifest()}>Export CSV manifest</button>
    </div>
    <div className="split-tools split-controls">
      <button onClick={() => selectParity(1)}>Keep odd pages</button>
      <button disabled={total < 2} onClick={() => selectParity(0)}>Keep even pages</button>
      <button disabled={output.length < 2} onClick={() => change(spec.split(',').reverse().map(part => part.trim()).join(', '))}>Reverse output order</button>
      <button disabled={!output.length} onClick={async () => {
        try {
          await navigator.clipboard.writeText(output.map((_, index) => filename(index)).join('\n'));
          setNotice('Output filenames copied.');
        } catch {
          setNotice('Could not copy the output filenames.');
        }
      }}>Copy output names</button>
      <button disabled={!groups.length} onClick={() => void exportPlan()}>Export split plan</button>
      <button onClick={() => planInput.current?.click()}>Import split plan</button>
      <input ref={planInput} hidden type="file" accept=".json,application/json" aria-label="Import split plan file" onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void importPlan(file);
      }} />
    </div>
    {!plan && <p className="px-5 text-sm">Custom range order. Use Reset cuts to start a full-document cut plan.</p>}
    <div className="split-film">{visible.map(page=><div key={page} className="split-frame">
      <figure><PdfThumb doc={doc} docKey={cacheKey} pageNo={page} width={width} height={Math.round(width*1.32)}/><figcaption>Page {page}</figcaption></figure>
      {page<total && <button className={'split-cut '+(cuts.has(page)&&separate?'active':'')} aria-label={'Cut after page '+page} aria-pressed={cuts.has(page)&&separate} disabled={!plan} onClick={() => toggleCut(page)}><Scissors size={17}/></button>}</div>)}</div>
    {total>perView&&<div className="split-tools split-controls"><button disabled={first===1} onClick={()=>setFirst(Math.max(1,first-perView))}>Previous pages</button>
      <button disabled={first === 1} onClick={() => setFirst(1)}>First pages</button>
      <button disabled={first === total - perView + 1} onClick={() => setFirst(total - perView + 1)}>Last pages</button>
      <button disabled={previousCut === undefined} onClick={() => previousCut !== undefined && setFirst(previousCut)}>Previous cut</button>
      <button disabled={nextCut === undefined} onClick={() => nextCut !== undefined && setFirst(nextCut)}>Next cut</button>
      <label>Jump to page <input type="number" min={1} max={total} value={first} onChange={e=>setFirst(Math.min(total, Math.max(1,Math.floor(Number(e.target.value)||1))))}/></label>
      <button disabled={first+perView>total} onClick={()=>setFirst(first+perView)}>Next pages</button></div>}
    <footer><h3>Output preview</h3><div className="split-outputs">{output.slice(previewStart,previewStart+6).map((pages,i)=><div key={i}><strong>{filename(previewStart + i)}</strong><small>{pages.length} {pages.length===1?'page':'pages'} · {pages.slice(0,6).map(p=>p+1).join(', ')}{pages.length>6?'…':''}</small></div>)}</div>
      {output.length>6&&<div className="split-tools"><button disabled={!previewStart} onClick={()=>setPreviewPage(previewStart/6-1)}>Previous outputs</button><button disabled={previewStart+6>=output.length} onClick={()=>setPreviewPage(previewStart/6+1)}>Next outputs</button></div>}
      {notice&&<p role="status">{notice}</p>}</footer>
  </section>;
}
