import assert from 'node:assert/strict';
import {readFile,readdir,lstat,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(await readFile(path.join(root,'runtime-manifest.json'),'utf8'));
const files=manifest.runtimeFiles;
assert.equal(new Set(files).size,files.length,'Duplicate runtime path');
async function exactFile(relative){
 assert(relative&&!path.isAbsolute(relative)&&!relative.split(/[\\/]/).includes('..'),'Unsafe path: '+relative);
 let folder=root;
 for(const part of relative.split('/')){
  assert((await readdir(folder)).includes(part),'Missing or wrong-case path: '+relative);
  folder=path.join(folder,part);
  assert(!(await lstat(folder)).isSymbolicLink(),'Symlinks are not included: '+relative);
 }
 const info=await lstat(folder);assert(info.isFile(),'Not a file: '+relative);return info;
}
const records=[];
for(const relative of files){
 const info=await exactFile(relative);
 assert(info.size<100*1024*1024,'File exceeds regular GitHub single-file limit: '+relative);
 records.push({file:relative,bytes:info.size});
 if(/\.(?:mjs|js|html)$/.test(relative)){
  const source=await readFile(path.join(root,relative),'utf8');
  const imports=source.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)(['"])([^'"]+)\1/g);
  for(const match of imports){
   const spec=match[2];
   if(spec.startsWith('.')){
    const target=path.posix.normalize(path.posix.join(path.posix.dirname(relative),spec));
    await exactFile(target);
    assert(files.includes(target),'Module not in deploy whitelist: '+target);
   }else assert(!/^https?:\/\//.test(spec),'Remote module dependency: '+spec);
  }
 }
}
// Track URLs are relative to index.html, not to the module that declares them.
const {MUSIC_TRACKS}=await import('../game/music-tracks.mjs');
assert.equal(MUSIC_TRACKS.length,8);
for(const track of MUSIC_TRACKS){assert(files.includes(track.file));await exactFile(track.file);}
assert(files.includes('vendor/three.core.js'));assert(files.includes('vendor/THREE-LICENSE.txt'));
assert.equal(files.filter(p=>/^PNG\/Default\/.+\.png$/.test(p)).length,7);
assert.equal(files.filter(p=>/^assets\/npc\/npc-\d\.png$/.test(p)).length,8);
for(const relative of ['index.html','启动游戏.cmd','package.json','README.md','DEPLOYMENT.md','docs/npc-generation-prompts.json']){
 const source=await readFile(path.join(root,relative),'utf8');
 assert(!/[A-Z]:[\\/]Users[\\/]/i.test(source),'Machine-local user path in public file: '+relative);
}
const total=records.reduce((sum,r)=>sum+r.bytes,0);assert(total<1024**3,'Static demo exceeds Pages site-size limit');
const largest=records.toSorted((a,b)=>b.bytes-a.bytes)[0];
const report={passed:true,runtimeFiles:records.length,totalBytes:total,largest,checks:['Runtime whitelist complete','Exact path case verified','No symlink dependencies','Relative import graph complete','Eight local music tracks','Only seven required Kenney PNGs','No developer-specific user paths in public launch/docs','Within standard GitHub file and Pages site-size limits'],files:records};
await mkdir(path.join(root,'verification'),{recursive:true});
await writeFile(path.join(root,'verification/static-check.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,runtimeFiles:records.length,totalBytes:total,largest},null,2));
