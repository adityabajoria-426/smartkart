import {context,errorResponse,response,statePayload} from '@/db/context';
export async function GET(req:Request){try{const scope=new URL(req.url).searchParams.get('scope')==='operations'?'operations':'shop';const ctx=await context(req,scope);return response(await statePayload(ctx,scope),ctx);}catch(e){return errorResponse(e);}}
