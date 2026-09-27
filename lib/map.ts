export type Point = { x: number; y: number };
export type Aisle = { id: string; name: string; short: string; group: string; color: string; x: number; y: number; w: number; h: number; node: string };
const definitions = [
  ["Fresh fruit", "Fruit", "Fresh", "#d1eabb"], ["Fresh vegetables", "Vegetables", "Fresh", "#d1eabb"],
  ["Dairy & eggs", "Dairy & eggs", "Chilled", "#cde8f4"], ["Bread & bakery", "Bakery", "Fresh", "#f6dfb7"],
  ["Frozen foods", "Frozen", "Chilled", "#cde8f4"], ["Meat & seafood", "Meat & fish", "Chilled", "#cde8f4"],
  ["Rice & grains", "Rice & grains", "Pantry", "#f3e4be"], ["Atta & flours", "Atta & flour", "Pantry", "#f3e4be"],
  ["Dals & pulses", "Dals & pulses", "Pantry", "#f3e4be"], ["Oils & ghee", "Oil & ghee", "Pantry", "#f3e4be"],
  ["Spices & masala", "Spices", "Pantry", "#f3e4be"], ["Salt & sugar", "Salt & sugar", "Pantry", "#f3e4be"],
  ["Snacks & namkeen", "Snacks", "Packaged", "#dddaf3"], ["Biscuits & cookies", "Biscuits", "Packaged", "#dddaf3"],
  ["Breakfast & cereals", "Breakfast", "Packaged", "#dddaf3"], ["Tea & coffee", "Tea & coffee", "Beverages", "#c9e7e3"],
  ["Juice & beverages", "Beverages", "Beverages", "#c9e7e3"], ["Noodles & sauces", "Noodles", "Packaged", "#dddaf3"],
  ["Personal care", "Personal care", "Home & care", "#f1d8e4"], ["Hair & skin", "Hair & skin", "Home & care", "#f1d8e4"],
  ["Baby care", "Baby care", "Home & care", "#f1d8e4"], ["Cleaning & laundry", "Cleaning", "Home & care", "#f1d8e4"],
  ["Kitchen & home", "Kitchen", "Home & care", "#eadfd3"], ["Pet care", "Pet care", "Home & care", "#eadfd3"],
];
// Coordinates are metres. Fixtures and graph use the same coordinate system.
export const AISLES: Aisle[] = definitions.map(([name, short, group, color], i) => ({
  id: `A${String(i + 1).padStart(2, "0")}`, name, short, group, color,
  x: 9 + (i % 6) * 14, y: 11 + Math.floor(i / 6) * 14, w: 9, h: 9,
  node: `aisle-A${String(i + 1).padStart(2, "0")}`,
}));
// Each department contains three 1.4 m gondolas, with two 2.4 m clear aisles.
export const FIXTURES = AISLES.flatMap(a => [0, 3.8, 7.6].map((offset, i) => ({
  id: `${a.id}-shelf-${i + 1}`, aisle: a.id, x: a.x + offset, y: a.y, w: 1.4, h: a.h,
})));
export const X = [4, 21, 35, 49, 63, 77, 91];
export const Y = [7, 15.5, 23, 29.5, 37, 43.5, 51, 57.5, 65];
export const NODES: Record<string, Point> = {};
X.forEach((x, c) => Y.forEach((y, r) => { NODES[`g${c}-${r}`] = {x,y}; }));
Object.assign(NODES, { entrance: {x:4,y:72}, checkout: {x:49,y:72}, exit: {x:91,y:72} });
export type Edge = { a: string; b: string; length: number; width: number; id: string };
export const EDGES: Edge[] = [];
function add(a: string,b: string,width=3) { const p=NODES[a],q=NODES[b]; EDGES.push({a,b,length:Math.hypot(p.x-q.x,p.y-q.y),width,id:[a,b].sort().join("~")}); }
X.forEach((_,c) => Y.forEach((_,r) => { if(r < Y.length-1)add(`g${c}-${r}`,`g${c}-${r+1}`,3); }));
AISLES.forEach((a, i) => {
  const col = i % 6, row = Math.floor(i / 6) * 2;
  [2.6, 6.4].forEach((offset, lane) => {
    const top = `cross-${col}-${lane}-${row}`, mid = lane === 0 ? a.node : `${a.id}-east`, bottom = `cross-${col}-${lane}-${row + 2}`;
    NODES[top] = { x: a.x + offset, y: Y[row] };
    NODES[mid] = { x: a.x + offset, y: a.y + a.h / 2 };
    NODES[bottom] = { x: a.x + offset, y: Y[row + 2] };
    add(top, mid, 2.4); add(mid, bottom, 2.4);
  });
});
// Split cross-aisles at every junction so a closed segment has no overlapping shortcut.
Y.forEach((y, row) => {
  if (row % 2 !== 0) return;
  const junctions = Object.keys(NODES).filter(id => NODES[id].y === y).sort((a,b) => NODES[a].x - NODES[b].x);
  for(let i=1;i<junctions.length;i++) add(junctions[i-1],junctions[i],4);
});
add("entrance","g0-8",4);add("checkout","g3-8",4);add("checkout","exit",4);
// Exit is after checkout. Route via checkout, never through a checkout fixture.
export function shortest(start:string,end:string,closed:string[]=[],accessible=false) {
  if(!NODES[start]||!NODES[end])return {nodes:[] as string[],distance:Infinity};
  const costs:Record<string,number>={[start]:0},prev:Record<string,string>={},todo=new Set(Object.keys(NODES));
  while(todo.size){ let u:string|undefined;let min=Infinity; for(const n of todo)if((costs[n]??Infinity)<min){u=n;min=costs[n];} if(!u)break;todo.delete(u);if(u===end)break;
    for(const e of EDGES){if(closed.includes(e.id)||(accessible&&e.width<1.8))continue;const v=e.a===u?e.b:e.b===u?e.a:null;if(!v||!todo.has(v))continue;const next=min+e.length;if(next<(costs[v]??Infinity)){costs[v]=next;prev[v]=u;}}
  }
  if(costs[end]===undefined)return {nodes:[] as string[],distance:Infinity};
  const nodes=[end];while(nodes[0]!==start)nodes.unshift(prev[nodes[0]]);return {nodes,distance:costs[end]};
}
export type RoutePlan={nodes:string[];distance:number;stops:string[];unreachable:string[];baseline:number};
export function planRoute(start:string,targets:string[],end="checkout",closed:string[]=[],accessible=false):RoutePlan {
  const cache = new Map<string, ReturnType<typeof shortest>>();
  const path = (a:string,b:string) => { const key = `${a}~${b}`; let value = cache.get(key); if(!value){value=shortest(a,b,closed,accessible);cache.set(key,value);cache.set(`${b}~${a}`,{distance:value.distance,nodes:[...value.nodes].reverse()});}return value; };
  const stops=[...new Set(targets)],unreachable=stops.filter(s=>!Number.isFinite(path(start,s).distance));
  if(!Number.isFinite(path(start,end).distance))return {nodes:[],distance:Infinity,stops:[],unreachable:[...new Set([...unreachable,end])],baseline:Infinity};
  const remaining=stops.filter(s=>!unreachable.includes(s));let current=start;const order:string[]=[];
  while(remaining.length){remaining.sort((a,b)=>path(current,a).distance-path(current,b).distance);current=remaining.shift()!;order.push(current);}
  const cost=(o:string[])=>[start,...o,end].slice(1).reduce((sum,b,i)=>sum+path([start,...o,end][i],b).distance,0);
  const baseline=cost(stops.filter(s=>!unreachable.includes(s)));
  for(let pass=0;pass<5;pass++){let improved=false;for(let i=0;i<order.length-1;i++)for(let j=i+1;j<order.length;j++){const next=[...order.slice(0,i),...order.slice(i,j+1).reverse(),...order.slice(j+1)];if(cost(next)+0.01<cost(order)){order.splice(0,order.length,...next);improved=true;}}if(!improved)break;}
  const nodes:string[]=[];const waypoints=[start,...order,end];for(let i=1;i<waypoints.length;i++){const seg=path(waypoints[i-1],waypoints[i]).nodes;nodes.push(...(nodes.length?seg.slice(1):seg));}
  return {nodes,distance:cost(order),stops:order,unreachable,baseline};
}
export const CLOSURE_EDGE = EDGES.find(e=>e.a==="g3-4"&&e.b==="cross-3-0-4")!.id;
export const MAP_META={version:"IN-DEMO-1.1",width:100,height:78,area:7800,aisles:24,assumed:true};
