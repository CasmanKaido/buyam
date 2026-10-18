// Enforce bytes while streaming, including requests with missing or false lengths.
export async function limitedJSON(req:Request,maximum:number):Promise<any>{
 const declared=Number(req.headers.get('content-length')||0);
 if(declared>maximum)throw new Error('Request is too large.');
 const reader=req.body?.getReader();if(!reader)throw new Error('Request body is required.');
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>maximum){await reader.cancel();throw new Error('Request is too large.');}chunks.push(part.value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 let value;try{value=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Error('Use a valid JSON request.');}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Use a JSON object.');return value;
}
