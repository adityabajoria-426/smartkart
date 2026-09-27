import assert from 'node:assert/strict';
import {AISLES,FIXTURES,NODES,EDGES,planRoute,shortest,CLOSURE_EDGE} from '../lib/map.ts';
for(const edge of EDGES){const a=NODES[edge.a],b=NODES[edge.b];for(const r of FIXTURES){const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);const crosses=a.x===b.x?a.x>r.x&&a.x<r.x+r.w&&maxY>r.y&&minY<r.y+r.h:a.y>r.y&&a.y<r.y+r.h&&maxX>r.x&&minX<r.x+r.w;assert(!crosses,`${edge.id} crosses ${r.id}`);}}
for(const a of AISLES){assert(Number.isFinite(shortest('entrance',a.node).distance));assert(Number.isFinite(shortest(a.node,'exit').distance));}
const targets=['A03','A07','A11','A14','A16','A22'].map(id=>AISLES.find(a=>a.id===id).node);
for(const closed of [[],[CLOSURE_EDGE]]){const p=planRoute('entrance',targets,'exit',closed);assert.equal(p.stops.length,6);assert.equal(p.nodes[0],'entrance');assert.equal(p.nodes.at(-1),'exit');assert(p.nodes.includes('checkout'));assert(p.distance<=p.baseline+.001);for(let i=1;i<p.nodes.length;i++){const id=[p.nodes[i-1],p.nodes[i]].sort().join('~');assert(EDGES.some(e=>e.id===id));assert(!closed.includes(id));}}
assert.equal(shortest('not-a-node','exit').distance,Infinity);
const closure=EDGES.find(e=>e.id===CLOSURE_EDGE);
assert(shortest(closure.a,closure.b,[CLOSURE_EDGE]).distance>closure.length,'A closed segment must require a physical detour');
const isolated=EDGES.filter(e=>e.a==='entrance'||e.b==='entrance').map(e=>e.id);assert.equal(shortest('entrance','exit',isolated).distance,Infinity);
console.log(`PASS: ${AISLES.length} product nodes reachable; ${EDGES.length} graph edges avoid fixtures; route endpoints, checkout traversal, closure detours, disconnected start, and ordering verified.`);
