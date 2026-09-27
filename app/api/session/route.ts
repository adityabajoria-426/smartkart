import {context,errorResponse,response,sameOrigin,statePayload} from '@/db/context';
import {StoreError} from '@/db/foundation';
import {z} from 'zod';
const schema=z.object({mode:z.enum(['member','guest'])});
export async function POST(req:Request){try{sameOrigin(req);const body=schema.safeParse(await req.json().catch(()=>null));if(!body.success)throw new StoreError(400,'Choose Guest or Member.');const ctx=await context(req,'shop',body.data.mode);return response(await statePayload(ctx,'shop'),ctx);}catch(e){return errorResponse(e);}}
