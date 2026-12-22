import {cp,lstat,mkdir,readFile,realpath,rename,rm,symlink,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const isSafeVersion=(version)=>typeof version==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(version);
const contained=(root,target)=>target===root || target.startsWith(root+path.sep);
async function ensureDirectory(dir, boundary, label) {
  await mkdir(dir,{recursive:true,mode:0o755});
  const info=await lstat(dir);
  if(!info.isDirectory() || info.isSymbolicLink())throw new Error(`${label} must be a real directory`);
  const actual=await realpath(dir);
  if(boundary && !contained(boundary,actual))throw new Error(`${label} escapes deployment root`);
  return actual;
}
export async function promoteLiveRelease({deployRoot,distRoot,version,generatedAt=new Date().toISOString()}) {
  if(!deployRoot||!distRoot||!version)throw new Error('deployRoot, distRoot and version are required');
  if(!isSafeVersion(version))throw new Error('version must be a safe release identifier');
  const deployPath=path.resolve(deployRoot), dist=path.resolve(distRoot);
  let built;
  try { built=JSON.parse(await readFile(path.join(dist,'status','status.json'),'utf8'))?.version; }
  catch(error) { throw new Error('valid status version is required before release promotion',{cause:error}); }
  if(typeof built!=='string' || !isSafeVersion(built))throw new Error('valid status version is required before release promotion');
  if(built!==version)throw new Error(`version mismatch: build ${built} != release ${version}`);
  const deploy=await ensureDirectory(deployPath,null,'deployment root');
  const releasesRoot=await ensureDirectory(path.join(deploy,'releases'),deploy,'releases directory');
  const assetsRoot=await ensureDirectory(path.join(deploy,'assets'),deploy,'assets directory');
  const release=path.join(releasesRoot,`${Date.now()}-${version.slice(0,16)}`);
  if(!contained(releasesRoot,release))throw new Error('release path escapes deploy root');
  await cp(dist,release,{recursive:true,force:false});
  await writeFile(path.join(release,'version.json'),JSON.stringify({version,generatedAt})+'\n',{mode:0o644});
  const assets=path.join(dist,'assets');
  await cp(assets,assetsRoot,{recursive:true,force:true});
  const next=path.join(deploy,'current-next');const current=path.join(deploy,'current');
  await rm(next,{recursive:true,force:true});await symlink(release,next,'dir');await rename(next,current);
  const releases=await import('node:fs/promises').then(({readdir})=>readdir(releasesRoot,{withFileTypes:true}));
  const old=releases.filter(x=>x.isDirectory()).map(x=>x.name).sort().slice(0,-3);
  for(const name of old)await rm(path.join(releasesRoot,name),{recursive:true,force:true});
  return {release,current,version};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const deployRoot=process.env.RIFTBOUND_DEPLOY_ROOT||path.join(root,'.live-deploy');
  const distRoot=process.env.RIFTBOUND_DIST_ROOT||path.join(root,'dist');
  const version=process.env.RIFTBOUND_VERSION;
  if(!version)throw new Error('RIFTBOUND_VERSION is required');
  console.log(JSON.stringify(await promoteLiveRelease({deployRoot,distRoot,version}),null,2));
}
