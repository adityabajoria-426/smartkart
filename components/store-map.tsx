"use client";
import { useState, useEffect, useRef } from 'react';
import { Plus, Minus, Maximize2, MapPin } from 'lucide-react';
import { AISLES, FIXTURES, NODES, EDGES, type RoutePlan, type Point } from '@/lib/map';
export function StoreMap({route,routePoints,position,positionHeading,positionLabel='Selected position',showPosition=true,follow=false,selected,onSelect,closed=[],start='entrance',technical=false}:{route?:RoutePlan;routePoints?:Point[];position?:Point;positionHeading?:number;positionLabel?:string;showPosition?:boolean;follow?:boolean;selected?:string;onSelect?:(id:string)=>void;closed?:string[];start?:string;technical?:boolean}){
 const scroller=useRef<HTMLDivElement>(null); const [fitWidth,setFitWidth]=useState(600);
 useEffect(()=>{const el=scroller.current;if(!el)return;const resize=()=>setFitWidth(Math.max(220,Math.min(el.clientWidth-20,Math.max(180,el.clientHeight-134)*1040/860)));resize();const ro=new ResizeObserver(resize);ro.observe(el);return()=>ro.disconnect()},[]);
 const [zoom,setZoom]=useState(1);const pts=(routePoints??route?.nodes.map(id=>NODES[id]))?.map(p=>`${p.x*10},${p.y*10}`).join(' ');const here=position??NODES[start]??NODES.entrance;
 const viewBox=follow?`${Math.max(-20,Math.min(600,here.x*10-210))} ${Math.max(-30,Math.min(420,here.y*10-210))} 420 440`:'-20 -30 1040 860';
 return <div className="map-frame"><div className="map-corner"><span className="map-floor">G</span><div><strong>Ground floor</strong><small>100 × 78 m · concept layout</small></div></div>
 <div className="map-controls"><button aria-label="Zoom in" onClick={()=>setZoom(v=>Math.min(2,v+.25))}><Plus size={17}/></button><button aria-label="Zoom out" onClick={()=>setZoom(v=>Math.max(.75,v-.25))}><Minus size={17}/></button><button aria-label="Reset map zoom" onClick={()=>setZoom(1)}><Maximize2 size={16}/></button></div>
 <div className="map-scroll" ref={scroller}><svg viewBox={viewBox} style={{width:`${fitWidth*zoom}px`}} className="store-svg" role="img" aria-label={`Store map. ${positionLabel}. ${selected ? 'Next aisle '+selected+'.' : ''} Synthetic concept floor plan.`}>
 <defs><pattern id="map-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#c3d0ce"/></pattern></defs>
 <rect x="0" y="0" width="1000" height="780" rx="16" fill="#f8faf9" stroke="#c3d1cc" strokeWidth="3"/>
 <rect x="2" y="2" width="996" height="776" rx="15" fill="url(#map-grid)"/>
 <rect x="28" y="19" width="944" height="30" rx="5" fill="#e7eeeb"/><text x="500" y="40" className="map-micro" textAnchor="middle">BACK OF HOUSE · STAFF ONLY</text>
 {technical&&EDGES.map(e=><line key={e.id} x1={NODES[e.a].x*10} y1={NODES[e.a].y*10} x2={NODES[e.b].x*10} y2={NODES[e.b].y*10} stroke="#86a6b1" strokeWidth="1.4" strokeDasharray="3 4" opacity=".6"/>)}
 {AISLES.map(a=><g key={a.id} className="aisle-shape" role="button" tabIndex={0} aria-label={`${a.id} ${a.name}`} onClick={()=>onSelect?.(a.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(a.id);}}}>
  <rect className={'department-zone'+(selected===a.id?' is-destination':'')} x={a.x*10-4} y={a.y*10-4} width={a.w*10+8} height={a.h*10+8} rx="5" fill={a.color} fillOpacity=".12" stroke={selected===a.id?'#287aec':'#d8e2d9'} strokeWidth={selected===a.id?3:1}/>
  {FIXTURES.filter(f=>f.aisle===a.id).map(f=><g key={f.id}><rect x={f.x*10+1} y={f.y*10+2} width={f.w*10} height={f.h*10} rx="3" fill="#263d331a"/><rect x={f.x*10} y={f.y*10} width={f.w*10} height={f.h*10} rx="3" fill={a.color} stroke="#9cb5a2" strokeWidth=".7"/><path d={`M${f.x*10+7} ${f.y*10+5}v80`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.5"/></g>)}
 </g>)}
 <path d="M18 650H972" stroke="#d6dfda" strokeWidth="2"/>
 {[285,365,575,655].map((x,i)=><g key={x}><rect x={x} y="677" width="45" height="27" rx="4" fill="#e1e7e4" stroke="#bdcac3"/><text x={x+22} y="695" className="map-micro" textAnchor="middle">{i+1}</text></g>)}
 <text x="490" y="765" className="map-micro" textAnchor="middle">CHECKOUT · EXISTING STORE BILLING</text>
 {pts&&<><polyline points={pts} fill="none" stroke="#c4dbff" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round"/><polyline points={pts} fill="none" stroke="#2b7bed" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" className="route-line"/></>}
 {route?.stops.map((s,i)=>{const p=NODES[s];return <g key={s}><circle cx={p.x*10} cy={p.y*10} r="13" fill="#287aec" stroke="white" strokeWidth="3"/><text x={p.x*10} y={p.y*10+5} textAnchor="middle" fontSize="14" fontWeight="700" fill="white">{i+1}</text></g>;})}
 {closed.map(id=>{const e=EDGES.find(x=>x.id===id);if(!e)return null;const a=NODES[e.a],b=NODES[e.b];return <g key={id}><line x1={a.x*10} y1={a.y*10} x2={b.x*10} y2={b.y*10} stroke="#d67743" strokeWidth="6" strokeDasharray="7 4"/><circle cx={(a.x+b.x)*5} cy={(a.y+b.y)*5} r="10" fill="#fff" stroke="#d67743" strokeWidth="2"/><text x={(a.x+b.x)*5} y={(a.y+b.y)*5+5} textAnchor="middle" fontSize="16" fill="#d67743">×</text></g>;})}
 {AISLES.map(a=><g key={`label-${a.id}`} pointerEvents="none"><text x={a.x*10+45} y={a.y*10-10} textAnchor="middle" className="aisle-number">{a.id}</text><text x={a.x*10+45} y={a.y*10+108} textAnchor="middle" className="aisle-name">{a.short}</text></g>)}
 {selected&&(()=>{const p=NODES[AISLES.find(a=>a.id===selected)?.node??''];return p?<g><circle cx={p.x*10} cy={p.y*10} r="16" fill="#143d32" stroke="white" strokeWidth="3"/><text x={p.x*10} y={p.y*10+5} textAnchor="middle" fill="white" fontSize="13" fontWeight="700">GO</text></g>:null})()}
 {showPosition&&<g><title>{positionLabel}</title><circle cx={here.x*10} cy={here.y*10} r="17" fill="#bdeef4" opacity=".7" className="position-ring"/><circle cx={here.x*10} cy={here.y*10} r="8" fill="#1764d6" stroke="white" strokeWidth="3"/>{positionHeading!==undefined&&<path d={`M${here.x*10-6} ${here.y*10-15}L${here.x*10} ${here.y*10-24}L${here.x*10+6} ${here.y*10-15}`} transform={`rotate(${positionHeading} ${here.x*10} ${here.y*10})`} fill="#1764d6"/>}</g>}
 <g><rect x="60" y="695" width="159" height="49" rx="7" fill="#287aec"/><text x="76" y="715" fill="white" fontSize="15" fontWeight="700">SmartKart entrance</text><text x="76" y="734" fill="#daf2e8" fontSize="13">B01–B03 · pick up</text></g>
 <g><rect x="771" y="740" width="195" height="48" rx="7" fill="#244977"/><text x="786" y="760" fill="white" fontSize="15" fontWeight="700">SmartKart exit</text><text x="786" y="778" fill="#d2e7e9" fontSize="13">B04–B05 · verified return</text></g>
 <text x="26" y="768" className="map-micro">ENTRANCE</text><text x="912" y="711" className="map-micro">EXIT</text>
 <path d="M40 803v7h100v-7" stroke="#5b786a" strokeWidth="2" fill="none"/><text x="40" y="826" className="map-micro">0</text><text x="140" y="826" className="map-micro" textAnchor="end">10 m</text>
 </svg></div><div className="map-legend"><span><i className="legend-dot mint"/>Route</span><span><i className="legend-dot blue"/>{positionLabel}</span><span className="scale-bar">Distances in metres</span></div></div>;
}
