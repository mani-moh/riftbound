import {useEffect,useRef,useState} from 'react';
import {createCloudSaveClient} from '../systems/cloudSaveClient';
import {SAVE_KEY,createSaveBackup,migrateSave,writeSaveEnvelopeKeepingBackup} from '../systems/saveSchema';
import {createDefaultSave} from '../storage';

function localSave():unknown {
  try {return JSON.parse(localStorage.getItem(SAVE_KEY)||'null');} catch {return null;}
}
export function LiveServices({visible}:{visible:boolean}) {
  const client=useRef(createCloudSaveClient());
  const [state,setState]=useState(client.current.getState());
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState('');
  const [updated,setUpdated]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    if(!__LIVE_ENABLED__)return;
    let disposed=false;
    const refresh=()=>{if(!disposed)setState(client.current.getState());};
    const start=async()=>{
      const params=new URLSearchParams(location.hash.slice(1));
      const token=params.get('pair');
      if(token){
        history.replaceState(null,'',location.pathname+location.search);
        try {
          const r=await fetch('/api/session',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),signal:AbortSignal.timeout(10000)});
          if(!r.ok)throw Error();
        } catch {if(!disposed)setMessage('Pairing failed. Use your private play link again.');}
      }
      await client.current.connect(localSave());refresh();
    };
    void start();
    const interval=window.setInterval(async()=>{
      if(lock.current)return;
      lock.current=true;
      try{
        const current=client.current.getState();
        const save=localSave();
        if(current.status==='offline')await client.current.connect(save);
        else if(current.status==='synced'&&save&&JSON.stringify(save)!==JSON.stringify(current.save))await client.current.upload(save);
        refresh();
        const r=await fetch('/api/version',{cache:'no-store',signal:AbortSignal.timeout(10000)});
        if(r.ok){const version=await r.json();if(!disposed)setUpdated(version.version!==__LIVE_VERSION__);}
      }catch{/* Local play is unaffected by an unavailable server. */}
      finally{lock.current=false;}
    },10000);
    return()=>{disposed=true;window.clearInterval(interval);};
  },[]);
  if(!__LIVE_ENABLED__||(!visible&&!updated))return null;
  const action=async(task:()=>Promise<void>)=>{
    if(busy||lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{await task();}catch{setMessage('Could not complete that action. Your local save is unchanged.');}
    finally{setState(client.current.getState());setBusy(false);lock.current=false;}
  };
  const download=()=>{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw){setMessage('No local progress saved yet.');return;}
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='riftbound-save.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const label={disconnected:'Local saves only',synced:'Cloud backed up',conflict:'Choose save to keep',offline:'Offline · saved on this PC',syncing:'Backing up…'}[state.status];
  return <aside data-testid="live-services" style={{position:'fixed',right:12,top:12,zIndex:10000,maxWidth:'min(360px,calc(100vw - 24px))',background:'#101c26',color:'#e2edf3',border:'1px solid #47606b',borderRadius:10,padding:8,fontSize:13}}>
    <button data-testid="live-toggle" onClick={()=>setOpen(!open)} style={{minHeight:44,padding:'8px 12px',textAlign:'left'}}>Build {__LIVE_VERSION__.slice(0,7)} · {updated?'Update ready':label}</button>
    {open&&<div style={{padding:8,display:'grid',gap:8}}>
      <p>Gameplay runs on your PC. The server only delivers game files and private save backups.</p>
      <p role="status">{label}{state.revision>0?' · revision '+state.revision:''}</p>
      {state.status==='disconnected'&&<p>Open your private pairing link to enable backups. Anyone without it can play, but cannot read your save.</p>}
      {state.status==='conflict'&&<p>Local and cloud progress differ. Neither has been overwritten. Choose below; do not play on two tabs at once.</p>}
      <button style={{minHeight:44,border:'1px solid #47606b'}} onClick={download}>Download local save</button>
      {state.status!=='disconnected'&&<><button disabled={busy} style={{minHeight:44,border:'1px solid #47606b'}} onClick={()=>void action(async()=>{
        const remote=await client.current.readRemote();
        if(!remote.save){setMessage('No cloud backup yet.');return;}
        if(!window.confirm('Replace progress on this PC with the latest cloud save? A local backup is kept.'))return;
        if(!createSaveBackup()&&localSave())throw Error();
        const migrated=migrateSave(remote.save,createDefaultSave);
        if(!writeSaveEnvelopeKeepingBackup(migrated.envelope))throw Error();
        location.reload();
      })}>Restore cloud save &amp; reload</button>
      <button disabled={busy} style={{minHeight:44,border:'1px solid #47606b'}} onClick={()=>void action(async()=>{
        const save=localSave();if(!save){setMessage('No local save yet.');return;}
        if(!window.confirm('Use this PC’s progress for cloud backups? The previous cloud snapshot is kept on the server.'))return;
        await client.current.chooseLocal(save);
      })}>Use this PC’s save for cloud</button></>}
      {updated&&<button style={{minHeight:44,border:'1px solid #83cfbc'}} onClick={()=>{if(window.confirm('Reload the game to apply the update? Finish your current run first.'))location.reload();}}>Apply update &amp; reload</button>}
      <a style={{minHeight:44,paddingTop:12}} href="/status/" target="_blank" rel="noreferrer">Project status &amp; change log ↗</a>
      {message&&<p role="alert">{message}</p>}
    </div>}
  </aside>;
}
