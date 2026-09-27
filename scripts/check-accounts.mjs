import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {
  initializeStore,resolveMember,requireOperator,requireAdministrator,
  createGuest,findGuest,revokeGuest,ensureList,readList,saveList,
  readOperations,readShopperState,saveOperations,replayed,changeStaffRole,memberDirectory,
} from '../db/foundation.ts';

// Exercise the production SQL with real SQLite transactions and foreign keys.
function database(){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  function statement(sql,values=[]){
    function execute(){
      const prepared=sqlite.prepare(sql);
      if(prepared.columns().length)return {results:prepared.all(...values),meta:{changes:0},success:true};
      const result=prepared.run(...values);return {results:[],meta:{changes:Number(result.changes)},success:true};
    }
    return {bind:(...args)=>statement(sql,args),execute,run:async()=>execute(),all:async()=>execute(),first:async()=>execute().results[0]??null};
  }
  return {sqlite,prepare:statement,async batch(statements){
    sqlite.exec('BEGIN IMMEDIATE');
    try{const result=statements.map(s=>s.execute());sqlite.exec('COMMIT');return result;}
    catch(e){sqlite.exec('ROLLBACK');throw e;}
  }};
}
const db=database(),at='2026-09-26T10:00:00.000Z';
const seed={bays:[
  {id:'B01',station:'Entrance',cart:'C1',maintenance:false},
  {id:'B02',station:'Entrance',cart:'C2',maintenance:false},
  {id:'B03',station:'Exit',cart:null,maintenance:false},
],sessions:[{id:'S0',cart:'C3',mode:'Guest',issuedAt:at}],
tasks:[{id:'T0',kind:'collection',message:'Legacy task',status:'open',createdAt:at}],
events:[{id:'E0',at,message:'Legacy event'}],list:[{id:'P1',checked:true},{id:'P2',checked:false}],
closed:['edge1'],pending:{},receipts:[]};
const legacy=JSON.stringify(seed);
await db.prepare('INSERT INTO smartkart_demo_workspace(id,value,revision,updated_at) VALUES(?,?,?,?)').bind('pilot',legacy,7,at).run();
await initializeStore(db,seed);
await initializeStore(db,{...seed,list:[]});
let snapshot=await readOperations(db);
assert.deepEqual(snapshot.state.bays,seed.bays);
assert.equal(snapshot.state.sessions.length,1);
assert.equal(snapshot.state.tasks.length,1);
assert.equal(snapshot.state.events.length,1);
assert.deepEqual(snapshot.state.closed,['edge1']);
assert.equal((await db.prepare('SELECT count(*) AS n FROM sk_trolleys').first()).n,3);
assert.equal((await db.prepare('SELECT value FROM smartkart_demo_workspace').first()).value,legacy);
assert.equal((await db.prepare('SELECT count(*) AS n FROM sk_list_items').first()).n,2);
console.log('PASS legacy backfill is atomic, idempotent, and preserves the original snapshot');

const g1=await createGuest(db),g2=await createGuest(db);
assert.notEqual(g1.token,g2.token);
assert.equal((await findGuest(db,g1.token)).id,g1.id);
assert.equal(await findGuest(db,'bad-token'),null);
assert.notEqual((await db.prepare('SELECT token_hash FROM sk_guest_sessions WHERE id=?').bind(g1.id).first()).token_hash,g1.token);
const l1=await ensureList(db,{guestId:g1.id}),l2=await ensureList(db,{guestId:g2.id});
assert.equal((await readList(db,l1)).items.length,0);
assert.equal(await saveList(db,l1,[{id:'P3',checked:false}],0,'list-request','add-P3'),true);
assert.equal((await readList(db,l2)).items.length,0);
assert.equal((await readList(db,await ensureList(db,{guestId:g1.id}))).items[0].id,'P3');
await assert.rejects(()=>readList(db,{...l1,listId:l2.listId}),e=>e.status===401);
assert.equal(await saveList(db,{...l1,listId:l2.listId},[{id:'P4',checked:false}],0,'forged','P4'),false);
assert.equal((await readList(db,l2)).items.length,0);
assert.equal(await saveList(db,l1,[],0,'stale','clear'),false);
assert.equal((await readList(db,l1)).items.length,1);
assert.equal(await replayed(db,l1.listId,l1.key,'list-request','add-P3'),true);
await assert.rejects(()=>replayed(db,l1.listId,l1.key,'list-request','different'),e=>e.status===409);
await revokeGuest(db,g2.token);assert.equal(await findGuest(db,g2.token),null);
await db.prepare('UPDATE sk_guest_sessions SET expires_at=0 WHERE id=?').bind(g1.id).run();
assert.equal(await findGuest(db,g1.token),null);
console.log('PASS guest isolation, token hashing, expiry, revocation, ownership, stale writes and replay checks');

const admin=await resolveMember(db,{id:'owner',email:'owner@example.test',name:'Owner'},['owner@example.test']);
let member=await resolveMember(db,{id:'member1',email:'one@example.test',name:'Member One',role:'admin'},[]);
const member2=await resolveMember(db,{id:'member2',email:'two@example.test',name:'Member Two'},[]);
assert.equal(admin.role,'admin');assert.equal(member.role,'member');
assert.equal(await resolveMember(db,null,[]),null);
assert.throws(()=>requireOperator(null),e=>e.status===401);
assert.throws(()=>requireOperator(member),e=>e.status===403);
const own=await ensureList(db,{account:admin},true),ml1=await ensureList(db,{account:member}),ml2=await ensureList(db,{account:member2});
assert.equal((await readList(db,own)).items.length,2);
assert.equal((await readList(db,ml1)).items.length,0);
assert.equal(await saveList(db,ml1,[{id:'PRIVATE',checked:true}],0,'member-list','private'),true);
assert.equal((await readList(db,ml2)).items.length,0);
await assert.rejects(()=>readList(db,{...ml2,listId:ml1.listId}),e=>e.status===401);
await assert.rejects(()=>changeStaffRole(db,member,member2.id,'staff'),e=>e.status===403);
await assert.rejects(()=>changeStaffRole(db,admin,admin.id,'member'),e=>e.status===409);
await changeStaffRole(db,admin,member.id,'staff');
member=await resolveMember(db,member,[]);assert.equal(member.role,'staff');
assert.equal(requireOperator(member).id,member.id);
assert.throws(()=>requireAdministrator(member),e=>e.status===403);
assert.equal((await memberDirectory(db,true)).find(x=>x.id===member.id).role,'staff');
assert.equal('email' in (await memberDirectory(db))[0],false);
await changeStaffRole(db,admin,member.id,'member');
member=await resolveMember(db,member,[]);assert.equal(member.role,'member');
assert.equal((await db.prepare('SELECT count(*) AS n FROM sk_events WHERE actor_id=?').bind(admin.id).first()).n,2);
console.log('PASS member privacy, owner-only legacy list, role assignment, permission gates and actor audit');

snapshot=await readOperations(db);
const issue=structuredClone(snapshot.state);
issue.bays[0].cart=null;
issue.sessions.push({id:'S1',cart:'C1',mode:'Member',memberId:member.id,issuedBy:admin.id,issuedAt:at});
issue.tasks.push({id:'PRIVATE-TASK',kind:'help',message:'Member one needs help',status:'open',ownerKey:ml1.key,createdAt:at});
issue.events.push({id:'E1',at,message:'Issued C1'});
assert.equal(await saveOperations(db,snapshot.state,issue,snapshot.revision,admin.id,'issue-1','issue-C1'),true);
const conflict=structuredClone(snapshot.state);conflict.bays[0].cart=null;
conflict.sessions.push({id:'S2',cart:'C1',mode:'Guest',issuedBy:admin.id,issuedAt:at});
assert.equal(await saveOperations(db,snapshot.state,conflict,snapshot.revision,admin.id,'issue-2','issue-C1'),false);
assert.equal((await readOperations(db)).state.sessions.filter(s=>s.cart==='C1'&&!s.returnedAt).length,1);
assert.equal((await readShopperState(db,ml1)).sessions.length,1);
assert.equal((await readShopperState(db,ml2)).sessions.length,0);
assert.equal((await readShopperState(db,ml1)).tasks.length,1);
assert.equal((await readShopperState(db,ml2)).tasks.length,0);
assert.deepEqual((await readShopperState(db,l1)).events,[]);
assert.equal((await readShopperState(db,l1)).sessions.length,0);
snapshot=await readOperations(db);
const invalid=structuredClone(snapshot.state);invalid.sessions.push({id:'S3',cart:'C1',mode:'Guest',issuedBy:admin.id,issuedAt:at});
await assert.rejects(()=>saveOperations(db,snapshot.state,invalid,snapshot.revision,admin.id,'duplicate-cart','invalid'),/UNIQUE constraint/);
assert.equal((await readOperations(db)).revision,snapshot.revision);
assert.equal(await replayed(db,'pilot',admin.id,'duplicate-cart','invalid'),false);
const returned=structuredClone(snapshot.state);returned.bays[2].cart='C1';
Object.assign(returned.sessions.find(s=>s.id==='S1'),{returnedAt:at,returnBay:'B03',badge:true});
assert.equal(await saveOperations(db,snapshot.state,returned,snapshot.revision,admin.id,'return-1','return'),true);
snapshot=await readOperations(db);
const moved=structuredClone(snapshot.state);moved.bays[0].cart='C1';moved.bays[2].cart=null;
assert.equal(await saveOperations(db,snapshot.state,moved,snapshot.revision,admin.id,'move-1','move'),true);
assert.equal((await readOperations(db)).state.bays[0].cart,'C1');
assert.deepEqual(db.sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
console.log('PASS concurrent issue protection, transactional rollback, member history, private help and trolley moves');
db.sqlite.close();
console.log('Account and database verification passed.');
