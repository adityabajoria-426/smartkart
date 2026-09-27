import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {readFileSync,readdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {Miniflare}=require(require.resolve('miniflare',{paths:[dirname(require.resolve('wrangler/package.json'))]}));
// Isolated, disposable Worker and D1. These test identities never reach the hosted site.
const root=resolve('dist/server');
const moduleFiles=['index.js',...readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.js')&&f!=='index.js')];
const mf=new Miniflare({modules:moduleFiles.map(f=>({type:'ESModule',path:resolve(root,f)})),modulesRoot:root,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],d1Persist:false,bindings:{SMARTKART_ADMIN_EMAILS:'owner@example.test'}});
const origin='http://smartkart.test';
try{
 const db=await mf.getD1Database('DB');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const sql of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(sql).run();
 function client(id,email){let cookie='';return async(path,body,extra={})=>{
  const r=await mf.dispatchFetch(origin+path,{method:body?'POST':'GET',headers:{...(id?{'oai-authenticated-user-id':id,'oai-authenticated-user-email':email}:{}),cookie,...(body?{'Content-Type':'application/json',origin}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
  const cookies=r.headers.getSetCookie();if(cookies.length){const map=new Map(cookie.split('; ').filter(Boolean).map(s=>s.split(/=(.*)/).slice(0,2)));for(const c of cookies){const [k,v]=c.split(';')[0].split(/=(.*)/);map.set(k,v)}cookie=[...map].map(([k,v])=>`${k}=${v}`).join('; ')}
  const type=r.headers.get('content-type')??'';const data=type.includes('application/json')?await r.json():await r.text();return {status:r.status,data};
 }}
 const guest=client(),otherGuest=client(),owner=client('owner','owner@example.test'),member=client('member','member@example.test');
 let r=await guest('/api/catalogue');assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.products.length,480);let catalogue=r.data;
 let state=(await guest('/api/state')).data;assert.equal(state.viewer.role,'guest');assert.equal(state.lists.length,1);
 const product={...catalogue.products[0],id:'HTTP-DEMO',name:'HTTP demo item',aisle:'A07',shelf:'02',referencePrice:55.50};
 const save={action:'save',create:true,product,revision:catalogue.revision,requestId:crypto.randomUUID()};
 assert.equal((await guest('/api/catalogue',save)).status,401);
 assert.equal((await member('/api/catalogue',save)).status,403);
 r=await owner('/api/catalogue',save);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.products.length,481);catalogue=r.data;
 assert.equal((await owner('/api/catalogue',save)).status,200);
 assert.equal((await owner('/api/catalogue',{...save,requestId:crypto.randomUUID()})).status,409);
 assert.equal((await owner('/api/catalogue',{...save,product:{...product,id:'INVALID',aisle:'A99'},revision:1,requestId:crypto.randomUUID()})).status,400);
 assert.equal((await owner('/api/catalogue',save,{origin:'https://untrusted.example'})).status,403);
 r=await guest('/api/action',{action:'list-add',id:product.id,scope:'shop',listId:state.viewer.listId,listRevision:state.viewer.listRevision,requestId:crypto.randomUUID()});assert.equal(r.status,200,JSON.stringify(r.data));state=r.data;assert.equal(state.state.list[0].id,product.id);
 assert.equal((await otherGuest('/api/state')).data.state.list.length,0);
 r=await guest('/api/action',{action:'list-quantity',id:product.id,quantity:4,scope:'shop',listId:state.viewer.listId,listRevision:state.viewer.listRevision,requestId:crypto.randomUUID()});assert.equal(r.status,200);state=r.data;assert.equal(state.state.list[0].quantity,4);
 assert.equal((await guest('/api/action',{action:'list-quantity',id:product.id,quantity:0,scope:'shop',requestId:crypto.randomUUID()})).status,400);
 assert.equal((await guest('/api/lists',{action:'create',name:'No',requestId:crypto.randomUUID()})).status,403);
 r=await member('/api/lists',{action:'create',name:'Weekend trip',requestId:crypto.randomUUID()});assert.equal(r.status,200,JSON.stringify(r.data));const saved=r.data.viewer.listId;
 assert.equal((await member('/api/state')).data.viewer.listId,saved);
 assert.equal((await owner('/api/lists',{action:'rename',id:saved,name:'Forbidden',revision:0,requestId:crypto.randomUUID()})).status,401);
 const csv='id,name,brand,category,subcategory,aisle,shelf,reference_price,aliases,active\nCSV-1,CSV demo,Demo,Pantry,,A07,01,25.50,rice,true';
 const imp={action:'import',csv,preview:true,revision:catalogue.revision,requestId:crypto.randomUUID()};
 r=await owner('/api/catalogue',imp);assert.equal(r.status,200);assert.equal(r.data.preview.creates,1);assert.equal((await guest('/api/catalogue')).data.products.length,481);
 r=await owner('/api/catalogue',{...imp,preview:false,requestId:crypto.randomUUID()});assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.products.length,482);
 const invalidCSV=csv.replace('A07','A99');r=await owner('/api/catalogue',{...imp,csv:invalidCSV,preview:false,revision:r.data.revision,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.equal((await guest('/api/catalogue')).data.products.length,482);
 assert.equal((await owner('/api/catalogue?format=csv')).status,200);
 for(const path of ['/shop','/catalogue','/lists','/account']){const page=await guest(path);assert.equal(page.status,200,path);assert.ok(page.data.includes('SmartKart'),path)}
 console.log('PASS compiled Worker HTTP: catalogue edits and replay, authorization, CSRF, new product search data, isolated guest lists, quantities, named lists, cross-account protection, CSV preview/commit/error atomicity, exports and page rendering');
}finally{await mf.dispose()}
