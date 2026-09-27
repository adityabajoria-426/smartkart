import {STORE_ID,StoreError,digest,replayed,readList,type Shopper} from './foundation.ts';
import type {ListAction,SavedList} from '../lib/lists.ts';

export async function listDirectory(db:D1Database,shopper:Shopper):Promise<SavedList[]>{
  const defaultId='list-'+await digest(STORE_ID+':'+shopper.key);
  const r=await db.prepare(`SELECT l.id,l.name,l.revision,l.updated_at AS updatedAt,count(i.product_id) AS itemCount,coalesce(sum(i.checked),0) AS checkedCount
    FROM sk_lists l LEFT JOIN sk_list_items i ON i.list_id=l.id WHERE l.store_id=? AND l.owner_key=? GROUP BY l.id ORDER BY l.created_at,l.id`).bind(STORE_ID,shopper.key).all();
  return (r.results as unknown as SavedList[]).map(l=>({...l,isDefault:l.id===defaultId}));
}
export async function manageList(db:D1Database,shopper:Shopper,p:ListAction,fingerprint:string,guest?:Shopper){
  if(shopper.mode!=='member')throw new StoreError(403,'Sign in and open your member list to save named lists.');
  const scope='lists:'+shopper.key;
  if(await replayed(db,scope,shopper.key,p.requestId,fingerprint))return;
  const at=new Date().toISOString(),mutation=crypto.randomUUID();
  let source:Shopper|undefined;
  if(['rename','duplicate','repeat','delete','select'].includes(p.action)){
    if(!p.id)throw new StoreError(400,'Choose a list.');
    source={...shopper,listId:p.id};
    const list=await readList(db,source);
    if(p.action!=='select'&&p.revision!==list.revision)throw new StoreError(409,'This list changed in another tab. Refresh and try again.');
  }
  if(p.action==='copy-guest'){
    if(!guest)throw new StoreError(409,'No unexpired guest list was found in this browser.');
    source=guest;
    const list=await readList(db,guest);if(!list.items.length)throw new StoreError(409,'Your guest list is empty.');
    p={...p,revision:list.revision};
  }
  if(p.action==='select'){
    await db.prepare('INSERT INTO sk_list_selections(store_id,owner_key,list_id) SELECT ?,?,id FROM sk_lists WHERE id=? AND owner_key=? ON CONFLICT(store_id,owner_key) DO UPDATE SET list_id=excluded.list_id').bind(STORE_ID,shopper.key,p.id!,shopper.key).run();return;
  }
  let target=p.id??'';
  const statements:D1PreparedStatement[]=[];
  const guard='EXISTS(SELECT 1 FROM sk_lists WHERE id=? AND owner_key=? AND last_mutation=?)';
  if(['create','duplicate','copy-guest'].includes(p.action)){
    if(!p.name)throw new StoreError(400,'Give this list a name.');
    target='list-'+await digest(shopper.key+':'+p.requestId);
    const sourceGuard=source?' AND EXISTS(SELECT 1 FROM sk_lists WHERE id=? AND owner_key=? AND revision=?)':'';
    statements.push(db.prepare(`INSERT INTO sk_lists(id,store_id,owner_key,account_id,name,created_at,updated_at,last_mutation)
      SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM sk_lists WHERE store_id=? AND owner_key=?)<20${sourceGuard}`)
      .bind(target,STORE_ID,shopper.key,shopper.accountId!,p.name,at,at,mutation,STORE_ID,shopper.key,...(source?[source.listId,source.key,p.revision!]:[])));
    if(source)statements.push(db.prepare('INSERT INTO sk_list_items(list_id,product_id,checked,quantity,added_at) SELECT ?,product_id,0,quantity,? FROM sk_list_items WHERE list_id=? AND '+guard).bind(target,at,source.listId,target,shopper.key,mutation));
    statements.push(db.prepare('INSERT INTO sk_list_selections(store_id,owner_key,list_id) SELECT ?,?,? WHERE '+guard+' ON CONFLICT(store_id,owner_key) DO UPDATE SET list_id=excluded.list_id').bind(STORE_ID,shopper.key,target,target,shopper.key,mutation));
  }else{
    if(p.action==='rename'&&!p.name)throw new StoreError(400,'Give this list a name.');
    if(p.action==='delete'&&target==='list-'+await digest(STORE_ID+':'+shopper.key))throw new StoreError(409,'Keep your default list; extra lists can be deleted.');
    statements.push(db.prepare('UPDATE sk_lists SET revision=revision+1,last_mutation=?,updated_at=?,name=coalesce(?,name) WHERE id=? AND owner_key=? AND revision=?').bind(mutation,at,p.action==='rename'?p.name!:null,target,shopper.key,p.revision!));
    if(p.action==='repeat')statements.push(db.prepare('UPDATE sk_list_items SET checked=0 WHERE list_id=? AND '+guard).bind(target,target,shopper.key,mutation));
    if(p.action==='delete'){
      statements.push(db.prepare('UPDATE sk_list_selections SET list_id=NULL WHERE list_id=? AND owner_key=? AND '+guard).bind(target,shopper.key,target,shopper.key,mutation));
      statements.push(db.prepare('DELETE FROM sk_list_items WHERE list_id=? AND '+guard).bind(target,target,shopper.key,mutation));
    }
  }
  statements.push(db.prepare('INSERT INTO sk_receipts(scope,actor_key,request_id,fingerprint,created_at) SELECT ?,?,?,?,? WHERE '+guard).bind(scope,shopper.key,p.requestId,fingerprint,at,target,shopper.key,mutation));
  if(p.action==='delete')statements.push(db.prepare('DELETE FROM sk_lists WHERE id=? AND owner_key=? AND last_mutation=?').bind(target,shopper.key,mutation));
  const r=await db.batch(statements);
  if(!r[0].meta.changes)throw new StoreError(409,'The list changed or your account has reached 20 lists. Refresh and try again.');
}
