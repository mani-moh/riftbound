import http from 'node:http';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
const MAX_BODY = 1024 * 1024;
const COOKIE = 'riftbound_session';
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.wasm':'application/wasm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm'};

const sha256 = (value) => createHash('sha256').update(String(value)).digest();
const safeEqual = (a,b) => timingSafeEqual(sha256(a),sha256(b));
const sessionHash = (token) => createHash('sha256').update(String(token)).digest('hex');
async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }
async function atomicWrite(filename, content) {
  const temporary=`${filename}.${randomBytes(8).toString('hex')}.tmp`;
  let handle;
  try {
    handle=await fs.open(temporary,'wx',0o600);
    await handle.writeFile(content);
    await handle.sync();
    await handle.close();
    handle=null;
    await fs.rename(temporary,filename);
  } finally {
    if(handle) await handle.close().catch(()=>{});
    await fs.rm(temporary,{force:true}).catch(()=>{});
  }
}
function json(res,status,obj,headers={}) {
  const body=Buffer.from(JSON.stringify(obj)); res.writeHead(status, {'content-type':'application/json; charset=utf-8','cache-control':'no-store','content-length':body.length, ...headers}); res.end(body);
}
function parseCookie(req,name) {
  const h=req.headers.cookie||''; for (const part of h.split(';')) { const [k,...v]=part.trim().split('='); if(k===name) { try { return decodeURIComponent(v.join('=')); } catch { return null; } } } return null;
}
function originAllowed(req, expected) {
  if (req.headers['sec-fetch-site']==='cross-site') return false;
  if (!expected) return true;
  const origin=req.headers.origin;
  if (origin !== expected) return false;
  return true;
}
async function body(req) {
  const n=Number(req.headers['content-length']);
  if (Number.isFinite(n) && n>MAX_BODY) { req.resume(); const e=new Error('too large'); e.code='TOO_LARGE'; throw e; }
  const chunks=[]; let total=0,tooLarge=false;
  for await (const c of req) {
    total+=c.length;
    if(total>MAX_BODY) { tooLarge=true; chunks.length=0; }
    else if(!tooLarge) chunks.push(c);
  }
  if(tooLarge) { const e=new Error('too large'); e.code='TOO_LARGE'; throw e; }
  return Buffer.concat(chunks).toString('utf8');
}
function hasEncoding(header,encoding) {
  const entries=String(header||'').toLowerCase().split(',').map(x=>x.trim());
  const exact=entries.find(x=>x.split(';',1)[0].trim()===encoding);
  const wildcard=entries.find(x=>x.split(';',1)[0].trim()==='*');
  const entry=exact??wildcard;
  return Boolean(entry && !/(?:^|;)\s*q=0(?:\.0*)?\s*(?:;|$)/.test(entry));
}
const contained=(root,target)=>target!==root && target.startsWith(root+path.sep);
const BLOCKED_SEGMENTS=new Set(['src','source','server','scripts','test','tests','data','node_modules','.git','.env','env']);
const BLOCKED_EXTENSIONS=new Set(['.map','.ts','.tsx','.jsx','.mjs','.cjs','.br','.gz']);
const publicRelative=(root,target)=>{
  const relative=path.relative(root,target);
  if(!relative || relative.startsWith('..'+path.sep) || path.isAbsolute(relative)) return false;
  const parts=relative.split(path.sep);
  if(parts.some(x=>!x || x.startsWith('.') || BLOCKED_SEGMENTS.has(x.toLowerCase()))) return false;
  return !BLOCKED_EXTENSIONS.has(path.extname(relative).toLowerCase());
};
function validSave(s) {
  if (!s || typeof s!=='object' || Array.isArray(s) || s.schemaVersion!==2 || !s.meta || typeof s.meta!=='object' || Array.isArray(s.meta) || !s.data || typeof s.data!=='object' || Array.isArray(s.data)) return false;
  const d=s.data;
  if (!Number.isFinite(d.credits) || d.credits<0 || !d.stash || typeof d.stash!=='object' || Array.isArray(d.stash)) return false;
  return true;
}
export async function createLiveServer({releaseRoot,dataDir,pairingToken,secureCookies=true,publicOrigin}={}) {
  if (typeof pairingToken!=='string' || !/^[A-Za-z0-9_-]{32,}$/.test(pairingToken)) throw new Error('pairingToken must be at least 32 URL-safe random characters');
  if (!releaseRoot || !dataDir) throw new Error('releaseRoot and dataDir are required');
  if(publicOrigin!==undefined && publicOrigin!==null) {
    let parsed;
    try { parsed=new URL(publicOrigin); } catch { throw new Error('publicOrigin must be an HTTP(S) origin'); }
    if(!['http:','https:'].includes(parsed.protocol) || parsed.origin!==publicOrigin) throw new Error('publicOrigin must be an HTTP(S) origin');
  }
  await fs.mkdir(dataDir,{recursive:true,mode:0o700});
  const dataInfo=await fs.lstat(dataDir);
  if(!dataInfo.isDirectory() || dataInfo.isSymbolicLink()) throw new Error('dataDir must be a real directory');
  await fs.chmod(dataDir,0o700);
  const sessionFile=path.join(dataDir,'sessions.json');
  let sessions=new Set();
  try {
    const parsed=JSON.parse(await fs.readFile(sessionFile,'utf8'));
    if(!Array.isArray(parsed) || parsed.some(x=>typeof x!=='string' || !/^[a-f0-9]{64}$/.test(x))) throw new Error('invalid session store');
    sessions=new Set(parsed);
  } catch(e) { if(e.code!=='ENOENT') throw new Error('Cannot read private session store',{cause:e}); }
  let sessionWriting=Promise.resolve();
  const persistSession=async(hash)=>{
    let next;
    sessionWriting=sessionWriting.catch(()=>{}).then(async()=>{
      next=new Set(sessions); next.add(hash);
      await atomicWrite(sessionFile,JSON.stringify([...next]));
      sessions=next;
    });
    await sessionWriting;
  };
  const saveFile=path.join(dataDir,'save.json'), historyDir=path.join(dataDir,'history');
  await fs.mkdir(historyDir,{recursive:true});
  let saveState={revision:0,save:null,updatedAt:null};
  try {
    const parsed=JSON.parse(await fs.readFile(saveFile,'utf8'));
    if(!parsed || !Number.isSafeInteger(parsed.revision) || parsed.revision<1 || !validSave(parsed.save) || typeof parsed.updatedAt!=='string' || !Number.isFinite(Date.parse(parsed.updatedAt))) throw new Error('invalid save store');
    saveState=parsed;
  } catch(e) { if(e.code!=='ENOENT') throw new Error('Cannot read private save store',{cause:e}); }
  let writing=Promise.resolve(); const rate=new Map();
  const historyInfo=await fs.lstat(historyDir);
  if(!historyInfo.isDirectory() || historyInfo.isSymbolicLink()) throw new Error('history directory must be a real directory');
  await fs.chmod(historyDir,0o700);
  const currentRoot=()=>path.join(releaseRoot,'current');
  const readVersion=async()=>{
    const deploy=await fs.realpath(releaseRoot), root=await fs.realpath(currentRoot());
    if(!contained(deploy,root)) throw new Error('release path escapes deploy root');
    const target=await fs.realpath(path.join(root,'version.json'));
    if(!contained(root,target) || !(await fs.stat(target)).isFile()) throw new Error('version file escapes release');
    const parsed=JSON.parse(await fs.readFile(target,'utf8'));
    if(typeof parsed?.version!=='string') throw new Error('invalid version file');
    return parsed.version;
  };
  const sendStatic=async(req,res,urlPath)=>{
    let decoded; try { decoded=decodeURIComponent(urlPath); } catch { res.writeHead(400); return res.end(); }
    if(decoded.includes('\0') || decoded.includes('\\') || decoded.split('/').some(x=>x==='..')) { res.writeHead(404); return res.end(); }
    let relative=decoded.replace(/^\/+/, '');
    if(relative==='' || relative.endsWith('/')) relative += 'index.html';
    const parts=relative.split('/');
    if(parts.some(x=>!x || x.startsWith('.') || BLOCKED_SEGMENTS.has(x.toLowerCase())) || parts.some(x=>BLOCKED_EXTENSIONS.has(path.extname(x).toLowerCase()))) { res.writeHead(404); return res.end(); }
    const root = relative.startsWith('assets/') ? path.join(releaseRoot,'assets') : currentRoot();
    const rel = relative.startsWith('assets/') ? relative.slice(7) : relative;
    if(!rel || rel.split('/').some(x=>x.startsWith('.'))) { res.writeHead(404); return res.end(); }
    const target=path.resolve(root,rel);
    try {
      const deploy=await fs.realpath(releaseRoot), realRoot=await fs.realpath(root), real=await fs.realpath(target);
      if(!contained(deploy,realRoot) || !contained(realRoot,real) || !publicRelative(realRoot,real)) { res.writeHead(404); return res.end(); }
      const realRelative=path.relative(realRoot,real);
      if(realRelative.split(path.sep).some(x=>x.startsWith('.'))) { res.writeHead(404); return res.end(); }
      const st=await fs.stat(real); if(!st.isFile()) { res.writeHead(404); return res.end(); }
      let chosen=real, encoding;
      const ae=req.headers['accept-encoding'];
      const hasBr=await exists(real+'.br'), hasGzip=await exists(real+'.gz');
      if(hasBr && hasEncoding(ae,'br')) { chosen=real+'.br'; encoding='br'; }
      else if(hasGzip && hasEncoding(ae,'gzip')) { chosen=real+'.gz'; encoding='gzip'; }
      const chosenReal=await fs.realpath(chosen).catch(()=>null);
      const isCompressed=Boolean(encoding);
      const chosenInfo=await fs.lstat(chosen).catch(()=>null);
      if(!chosenReal || !contained(realRoot,chosenReal) || !chosenInfo?.isFile() || chosenInfo.isSymbolicLink() || (!isCompressed && !publicRelative(realRoot,chosenReal))) { res.writeHead(404); return res.end(); }
      const data=await fs.readFile(chosenReal), ext=path.extname(real).toLowerCase();
      const immutable=/[-._][a-f0-9]{6,}\./i.test(path.basename(real)) || /-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(path.basename(real));
      const headers={'content-type':MIME[ext]||'application/octet-stream','content-length':data.length,'cache-control':immutable?'public, max-age=31536000, immutable':'no-cache'};
      if(encoding) headers['content-encoding']=encoding;
      if(hasBr || hasGzip) headers.vary='Accept-Encoding';
      res.writeHead(200,headers); res.end(data);
    } catch { res.writeHead(404); res.end(); }
  };
  const server=http.createServer(async(req,res)=>{
    res.setHeader('x-content-type-options','nosniff');
    res.setHeader('referrer-policy','no-referrer');
    try {
      const target=String(req.url||'/'), p=target.split('?',1)[0];
      if(!p.startsWith('/') || p.startsWith('//')) { res.writeHead(400); return res.end(); }
      if(req.method==='GET' && p==='/api/health') return json(res,200,{ok:true});
      if(req.method==='GET' && p==='/api/version') {
        try { return json(res,200,{version:await readVersion()}); }
        catch { return json(res,404,{error:'version unavailable'}); }
      }
      if(req.method==='GET' && p==='/api/session') {
        const sid=parseCookie(req,COOKIE);
        return json(res,200,{authenticated:typeof sid==='string' && sessions.has(sessionHash(sid))});
      }
      if((req.method==='POST'||req.method==='PUT') && !originAllowed(req,publicOrigin)) return json(res,403,{error:'origin denied'});
      if(req.method==='POST' && p==='/api/session') {
        if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json') return json(res,415,{error:'application/json required'});
        let raw; try { raw=await body(req); } catch(e) { return json(res,e.code==='TOO_LARGE'?413:400,{error:'invalid body'}); }
        let token; try { token=JSON.parse(raw).token; } catch { return json(res,400,{error:'invalid json'}); }
        const now=Date.now();
        for(const [ip,times] of rate) if(times.every(t=>now-t>=60000)) rate.delete(ip);
        const address=req.socket.remoteAddress||'unknown', arr=rate.get(address)||[]; const recent=arr.filter(t=>now-t<60000);
        if(recent.length>=5) return json(res,429,{error:'rate limited'});
        if(!safeEqual(token,pairingToken)) { recent.push(now); rate.set(address,recent); return json(res,401,{error:'invalid token'}); }
        const sid=randomBytes(32).toString('base64url'); await persistSession(sessionHash(sid));
        const attrs=['Path=/','HttpOnly','SameSite=Strict']; if(secureCookies) attrs.push('Secure');
        return json(res,200,{authenticated:true},{'set-cookie':`${COOKIE}=${encodeURIComponent(sid)}; ${attrs.join('; ')}`});
      }
      const sid=parseCookie(req,COOKIE), authenticated=typeof sid==='string' && sessions.has(sessionHash(sid));
      if(req.method==='GET' && p==='/api/save') {
        if(!authenticated) return json(res,401,{error:'unauthorized'}); return json(res,200,saveState);
      }
      if((req.method==='PUT'||req.method==='POST') && p==='/api/save') {
        if(!authenticated) return json(res,401,{error:'unauthorized'});
        if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json') return json(res,415,{error:'application/json required'});
        let raw; try { raw=await body(req); } catch(e) { return json(res,e.code==='TOO_LARGE'?413:400,{error:'invalid body'}); }
        let input; try { input=JSON.parse(raw); } catch { return json(res,400,{error:'invalid json'}); }
        if(!Number.isSafeInteger(input?.baseRevision) || input.baseRevision<0 || !validSave(input.save)) return json(res,400,{error:'invalid save'});
        let out; writing=writing.then(async()=>{
          if(input.baseRevision!==saveState.revision) { out={status:409,body:{error:'stale revision',revision:saveState.revision,save:saveState.save,updatedAt:saveState.updatedAt}}; return; }
          if(saveState.revision>=Number.MAX_SAFE_INTEGER) { out={status:409,body:{error:'revision exhausted'}}; return; }
          const next={revision:saveState.revision+1,save:input.save,updatedAt:new Date().toISOString()};
          await fs.mkdir(historyDir,{recursive:true});
          if(await exists(saveFile)) { const h=path.join(historyDir, String(saveState.revision).padStart(16,'0')+'-'+Date.now()+'-'+randomBytes(4).toString('hex')+'.json'); await fs.copyFile(saveFile,h); const files=(await fs.readdir(historyDir)).sort(); for(const f of files.slice(0,-20)) await fs.rm(path.join(historyDir,f),{force:true}); }
          await atomicWrite(saveFile,JSON.stringify(next)); saveState=next; out={status:200,body:next};
        }).catch(e=>{out={status:500,body:{error:'save failed'}}}); await writing; return json(res,out.status,out.body);
      }
      if(req.method==='GET' && !p.startsWith('/api/')) return sendStatic(req,res,p);
      res.writeHead(404); res.end();
    } catch { if(!res.headersSent) json(res,500,{error:'internal error'}); else res.destroy(); }
  });
  server.requestTimeout=15000; server.headersTimeout=10000; server.keepAliveTimeout=5000; server.timeout=30000; server.maxConnections=128; server.maxRequestsPerSocket=100;
  return server;
}
