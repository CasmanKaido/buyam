import { validateRequest } from '../../../../lib/domain';
import { db,hash,token,failure } from '../../../../lib/server';
export async function POST(req:Request){try{
 const input=validateRequest(await req.json());const secret=token();
 const [q]=await db('quotes',{method:'POST',body:JSON.stringify({...input,access_hash:hash(secret)})});
 return Response.json({id:q.id,token:secret,status:q.status},{status:201,headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e)}}
export async function GET(req:Request){try{
 const url=new URL(req.url), id=url.searchParams.get('id');
 if(!id || !/^[0-9a-f-]{36}$/.test(id))throw new Error('Invalid quotation');
 const secret=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
 const [q]=await db(`quotes?id=eq.${id}&or=(access_hash.eq.${hash(secret)},continuation_hash.eq.${hash(secret)})&select=id,product,quantity,variation,status,created_at,approved_at,expires_at,total_minor,breakdown,fx,tracking,note`);
 if(!q)return Response.json({error:'Quotation not found'},{status:404});
 return Response.json(q,{headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e)}}
