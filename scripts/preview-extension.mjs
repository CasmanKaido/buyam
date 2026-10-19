import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files={
 '/':new URL('../extension/preview/index.html',import.meta.url),
 '/preview.mjs':new URL('../extension/preview/preview.mjs',import.meta.url),
 '/core.mjs':new URL('../extension/src/core.mjs',import.meta.url),
 '/extract.mjs':new URL('../extension/src/extract.mjs',import.meta.url),
 '/ui.mjs':new URL('../extension/src/ui.mjs',import.meta.url),
 '/ui.css':new URL('../extension/src/ui.css',import.meta.url),
 '/inter.ttf':new URL('../public/fonts/inter.ttf',import.meta.url),
 '/sample.webp':new URL('../public/images/shop-products.webp',import.meta.url),
};
const types={html:'text/html',mjs:'text/javascript',css:'text/css',ttf:'font/ttf',webp:'image/webp'};
const port=Number(process.env.BUYAM_EXTENSION_PREVIEW_PORT??3180);
if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Choose a valid local preview port.');
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 try{if(!files[path]){res.writeHead(404);res.end();return;}const file=files[path];res.writeHead(200,{'Content-Type':types[file.pathname.split('.').at(-1)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(await readFile(file));}catch{res.writeHead(500);res.end('Preview unavailable.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Extension component preview: http://127.0.0.1:${server.address().port} — illustrative fixture, no store installation or purchase.`));
