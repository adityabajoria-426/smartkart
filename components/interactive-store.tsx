"use client";
import { useEffect, useRef, useState } from 'react';
import { Box, Layers, Minus, Plus, RotateCcw, Play, Pause, Move, Navigation, MapPin, ChevronRight, Maximize2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StoreMap } from './store-map';
import { AISLES, type RoutePlan } from '@/lib/map';
import type { Bay } from '@/lib/demo';
import type { StoreScene } from './store-scene';

type Props = { route?: RoutePlan; selected?: string; onSelect: (id: string) => void; closed?: string[]; start?: string; technical?: boolean; bays?: Bay[]; onClear?: () => void; onShop?: () => void };
export function InteractiveStore({ route, selected, onSelect, closed = [], start = 'entrance', technical = false, bays = [], onClear, onShop }: Props) {
  const host = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), scene = useRef<StoreScene | null>(null), select = useRef(onSelect);
  const [mode, setMode] = useState<'3d' | '2d'>('3d'), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [playing, setPlaying] = useState(false), [showLabels, setShowLabels] = useState(true), [top, setTop] = useState(false);
  select.current = onSelect;
  const data = useRef({ route, selected, closed, start, technical, bays, playing, labels: showLabels });
  data.current = { route, selected, closed, start, technical, bays, playing, labels: showLabels };
  useEffect(() => {
    if (mode !== '3d') return;
    let cancelled = false; setReady(false);
    import('./store-scene').then(({ createStoreScene }) => {
      if (cancelled || !host.current || !labels.current) return;
      try { scene.current = createStoreScene(host.current, labels.current, id => select.current(id)); scene.current.update(data.current); setReady(true); setFailed(false); }
      catch { setFailed(true); setMode('2d'); }
    }).catch(() => { if (!cancelled) { setFailed(true); setMode('2d'); } });
    return () => { cancelled = true; scene.current?.dispose(); scene.current = null; };
  }, [mode]);
  useEffect(() => { scene.current?.update(data.current); }, [route, selected, closed, start, technical, bays, playing, showLabels]);
  const current = AISLES.find(a => a.id === selected);
  const minutes = route && Number.isFinite(route.distance) ? Math.max(1, Math.ceil(route.distance / 60)) : null;
  return <section className={'interactive-store ' + (mode === '2d' ? 'flat-store' : '')} aria-label="Store navigation map">
    <div className="scene-toolbar">
      <div className="floor-chip"><Layers size={17}/><span>Ground floor</span><small>GF</small></div>
      <div className="view-toggle" aria-label="Map view"><button aria-pressed={mode === '2d'} onClick={() => { setMode('2d'); setPlaying(false); }}>2D</button><button aria-pressed={mode === '3d'} onClick={() => { setMode('3d'); setTop(false); }}><Box size={15}/>3D</button></div>
    </div>
    {mode === '3d' ? <><div className="scene-canvas" ref={host}/><div className="scene-labels" ref={labels}/>{!ready && <div className="scene-loading"><Box size={32}/><span>Building your store view…</span></div>}
      <div className="scene-controls"><button title="Reset 3D camera" aria-label="Reset 3D camera" onClick={() => { scene.current?.reset(); setTop(false); }}><RotateCcw size={18}/></button><button title={top ? 'Isometric perspective' : 'Overhead perspective'} aria-label={top ? 'Isometric perspective' : 'Overhead perspective'} aria-pressed={top} onClick={() => { if (top) scene.current?.reset(); else scene.current?.top(); setTop(!top); }}><Layers size={18}/></button><span/><button aria-label="Zoom in 3D map" onClick={() => scene.current?.zoom(1.2)}><Plus size={19}/></button><button aria-label="Zoom out 3D map" onClick={() => scene.current?.zoom(1 / 1.2)}><Minus size={19}/></button></div>
      <div className="map-north"><Navigation size={14}/><span>3D</span></div></> : <StoreMap route={route} selected={selected} onSelect={onSelect} closed={closed} start={start} technical={technical}/>}
    <div className="scene-bottom"><div className="suggested-route"><span className="route-icon"><Navigation size={20}/></span><div><strong>{current ? `${current.id} · ${current.name}` : 'Suggested route'}</strong><p>{route?.stops.length ? `${route.stops.length} department${route.stops.length > 1 ? 's' : ''} → ${route.nodes.at(-1) === 'exit' ? 'Checkout → Exit' : 'Checkout'}` : 'Entrance → Checkout'}</p></div><div className="route-duration"><b>{minutes ? `~ ${minutes} min` : '—'}</b><small>{route ? `${Math.round(route.distance)} m walk` : 'Add a product'}</small></div>{mode === '3d' && <button className={'route-play ' + (playing ? 'active' : '')} aria-label={playing ? 'Pause route preview' : 'Play route preview'} title="Simulate the route, not a live trolley" disabled={!route?.nodes.length} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17}/> : <Play size={17}/>}</button>}</div></div>
    <div className="scene-caption"><span>{playing ? 'Route simulation · 5× walking speed' : mode === '3d' ? 'Drag to rotate · scroll to zoom' : failed ? '3D unavailable on this device · 2D map active' : 'Tap any aisle to plan a route'}</span><span>Concept store · 24 aisles</span></div>
    <div className="map-actionbar"><Select value={selected ?? 'all'} onValueChange={v => { if (v === 'all') onClear?.(); else onSelect(v); }}><SelectTrigger aria-label="Select department"><MapPin size={16}/><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Explore departments</SelectItem>{AISLES.map(a => <SelectItem key={a.id} value={a.id}>{a.id} · {a.name}</SelectItem>)}</SelectContent></Select>{mode === '3d' && <button className="subtle-button" aria-pressed={showLabels} onClick={() => setShowLabels(!showLabels)}><Layers size={15}/>{showLabels ? 'Hide labels' : 'Show labels'}</button>}{onShop && <button className="text-link" onClick={onShop}>Shopping list<ChevronRight size={15}/></button>}</div>
  </section>;
}
