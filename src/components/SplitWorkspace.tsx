import { useMemo, useState } from 'react';
import { Scissors, Undo2, Redo2, Bookmark, RotateCcw } from 'lucide-react';
import { PdfThumb } from './PdfView';
import type { PdfDoc } from '../lib/pdfjs';
import { range } from '../lib/util';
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
  const [first, setFirst] = useState(1);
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
  function travel(back: boolean) {
    const source = back ? past : future;
    const entry = source[source.length-1];
    if (!entry) return;
    if(back){setPast(source.slice(0,-1));setFuture(list=>[...list,[spec,separate]]);}
    else {setFuture(source.slice(0,-1));setPast(list=>[...list,[spec,separate]]);}
    apply(...entry);setNotice('');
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
    {!plan && <p className="px-5 text-sm">Custom range order. Use Reset cuts to start a full-document cut plan.</p>}
    <div className="split-film">{visible.map(page=><div key={page} className="split-frame">
      <figure><PdfThumb doc={doc} docKey={cacheKey} pageNo={page} width={width} height={Math.round(width*1.32)}/><figcaption>Page {page}</figcaption></figure>
      {page<total && <button className={'split-cut '+(cuts.has(page)&&separate?'active':'')} aria-label={'Cut after page '+page} aria-pressed={cuts.has(page)&&separate} disabled={!plan} onClick={()=>{
        const next=new Set(separate?cuts:[]);if(next.has(page))next.delete(page);else next.add(page);
        change(toSpec([...next].sort((a,b)=>a-b),total));
      }}><Scissors size={17}/></button>}</div>)}</div>
    {total>perView&&<div className="split-tools split-controls"><button disabled={first===1} onClick={()=>setFirst(Math.max(1,first-perView))}>Previous pages</button>
      <label>Jump to page <input type="number" min={1} max={total} value={first} onChange={e=>setFirst(Math.min(total, Math.max(1,Math.floor(Number(e.target.value)||1))))}/></label>
      <button disabled={first+perView>total} onClick={()=>setFirst(first+perView)}>Next pages</button></div>}
    <footer><h3>Output preview</h3><div className="split-outputs">{output.slice(previewStart,previewStart+6).map((pages,i)=><div key={i}><strong>{output.length===1?stem+'-split.pdf':stem+'-part-'+String(previewStart+i+1).padStart(3,'0')+'.pdf'}</strong><small>{pages.length} {pages.length===1?'page':'pages'} · {pages.slice(0,6).map(p=>p+1).join(', ')}{pages.length>6?'…':''}</small></div>)}</div>
      {output.length>6&&<div className="split-tools"><button disabled={!previewStart} onClick={()=>setPreviewPage(previewStart/6-1)}>Previous outputs</button><button disabled={previewStart+6>=output.length} onClick={()=>setPreviewPage(previewStart/6+1)}>Next outputs</button></div>}
      {notice&&<p role="status">{notice}</p>}</footer>
  </section>;
}
