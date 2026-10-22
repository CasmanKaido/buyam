import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile,rename,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// An explicit file list keeps local credentials, carts and review captures out.
const files=['manifest.json','config.json','content.js','core.mjs','extract.mjs','ui.mjs','ui.css','background.mjs','popup.html','popup.mjs','popup.css','options.html','options.mjs','options.css','inter.ttf','FONT-LICENSE.txt'].sort();
const folder=new URL('../extension/staging/',import.meta.url);
const releases=new URL('../extension/releases/',import.meta.url);
execFileSync(process.execPath,[fileURLToPath(new URL('./build-extension.mjs',import.meta.url)),'--staging'],{stdio:'inherit'});
assert.deepEqual((await readdir(folder)).sort(),files,'Unexpected files in staging build; archive not created.');
const manifest=JSON.parse(await readFile(new URL('manifest.json',folder),'utf8'));
const config=JSON.parse(await readFile(new URL('config.json',folder),'utf8'));
assert.equal(config.origin,'https://buyam-staging.vercel.app');
assert.deepEqual(manifest.permissions,['storage']);
assert.equal(manifest.host_permissions,undefined);
assert.equal(manifest.externally_connectable,undefined);
assert.deepEqual(manifest.content_scripts.flatMap(script=>script.matches),['https://www.amazon.com/*','https://amazon.com/*','https://www.ebay.com/*','https://ebay.com/*']);
await mkdir(releases,{recursive:true});
const archive=new URL('buyam-staging-extension.zip',releases);
const pending=new URL('buyam-staging-extension.pending.zip',releases);
try{
 await rm(pending,{force:true});
 execFileSync('zip',['-q','-X',fileURLToPath(pending),...files],{cwd:fileURLToPath(folder)});
 execFileSync('unzip',['-tq',fileURLToPath(pending)],{stdio:'inherit'});
 const checksum=createHash('sha256').update(await readFile(pending)).digest('hex');
 await rename(pending,archive);
 await writeFile(new URL('buyam-staging-extension.zip.sha256',releases),`${checksum}  buyam-staging-extension.zip\n`);
 console.log(`Staging package: ${fileURLToPath(archive)}\nSHA256: ${checksum}\nUnzip, then load its folder in Chrome. This is a private staging build, not a Web Store release.`);
}finally{await rm(pending,{force:true});}
