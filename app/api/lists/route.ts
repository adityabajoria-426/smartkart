import {context,errorResponse,existingGuestList,response,sameOrigin,statePayload} from '@/db/context';
import {digest,StoreError,ensureList} from '@/db/foundation';
import {listAction} from '@/lib/lists';
import {manageList} from '@/db/lists';
export async function POST(req:Request){try{
  sameOrigin(req);const raw=await req.text();if(raw.length>4096)throw new StoreError(413,'This request is too large.');
  let body;try{body=JSON.parse(raw)}catch{throw new StoreError(400,'Invalid request.');}
  const p=listAction.safeParse(body);if(!p.success)throw new StoreError(400,'Choose a list action and a name of up to 60 characters.');
  const ctx=await context(req,'shop');
  const fingerprint=await digest(JSON.stringify({...p.data,requestId:undefined}));
  await manageList(ctx.db,ctx.shopper,p.data,fingerprint,p.data.action==='copy-guest'?await existingGuestList(req,ctx.db):undefined);
  ctx.shopper=await ensureList(ctx.db,{account:ctx.member!});
  return response(await statePayload(ctx,'shop'),ctx);
}catch(e){return errorResponse(e)}}
