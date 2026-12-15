import {readFile,mkdir,lstat,cp,rm,writeFile,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const output=path.resolve(root,'dist');
if(path.dirname(output)!==root||path.basename(output)!=='dist')throw Error('Unexpected output directory');
// Only this explicitly named generated directory is rebuilt. Refuse a symlink.
let previous=null;
try{previous=await lstat(output);}catch(error){if(error.code!=='ENOENT')throw error;}
if(previous){
 if(previous.isSymbolicLink()||!previous.isDirectory())throw Error('dist must be a normal generated directory');
 const resolved=await realpath(output);
 if(resolved!==output)throw Error('dist resolves outside the intended generated directory');
 await rm(output,{recursive:true,force:true});
}
await mkdir(output,{recursive:true});
const manifest=JSON.parse(await readFile(path.join(root,'runtime-manifest.json'),'utf8'));
let count=0;
for(const relative of manifest.runtimeFiles){
 const source=path.resolve(root,relative),target=path.resolve(output,relative);
 if(!source.startsWith(root+path.sep)||!target.startsWith(output+path.sep))throw Error('Path outside project: '+relative);
 if((await lstat(source)).isSymbolicLink())throw Error('No symlinks: '+relative);
 await mkdir(path.dirname(target),{recursive:true});await cp(source,target);count++;
}
await writeFile(path.join(output,'.nojekyll'),'');
console.log('Static demo built: dist/ ('+(count+1)+' files). Node server and tests are excluded.');
