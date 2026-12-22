export type CloudStatus = 'disconnected' | 'synced' | 'conflict' | 'offline' | 'syncing';
type Snapshot = {revision:number;save:unknown;updatedAt?:string|null};
type State = {status:CloudStatus;revision:number;save:unknown};
export function createCloudSaveClient(fetcher:typeof fetch = fetch) {
  let state:State = {status:'disconnected',revision:0,save:null};
  let onSync:((save:unknown)=>void)|null=null;
  const json = async (path:string, options?:RequestInit) => {
    const response = await fetcher(path,{credentials:'same-origin',cache:'no-store',...options});
    if(!response.ok) throw Object.assign(new Error('Cloud request failed'),{status:response.status});
    return response.json();
  };
  const upload = async (save:unknown) => {
    if(state.status==='conflict' || state.status==='disconnected') return;
    state={...state,status:'syncing'};
    try {
      const result:Snapshot = await json('/api/save',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({baseRevision:state.revision,save})});
      state={status:'synced',revision:result.revision,save:result.save ?? save};
      onSync?.(state.save);
    } catch(error) {
      state={...state,status:(error as {status?:number}).status===409?'conflict':'offline'};
    }
  };
  return {
    getState:()=>({...state}),
    setSyncHandler:(handler:((save:unknown)=>void)|null)=>{onSync=handler;},
    async connect(local:unknown) {
      try {
        const session = await json('/api/session');
        if(!session.authenticated){state={...state,status:'disconnected'};return;}
        const result:Snapshot = await json('/api/save');
        const previous=state;
        state={status:'synced',revision:result.revision,save:result.save};
        if(result.save && JSON.stringify(result.save)!==JSON.stringify(local)) {
          if(previous.status==='offline' && previous.revision===result.revision && JSON.stringify(previous.save)===JSON.stringify(result.save) && local) await upload(local);
          else state.status='conflict';
        } else if(!result.save && local) await upload(local);
      } catch {state={...state,status:'offline'};}
    },
    upload,
    async readRemote():Promise<Snapshot> { return json('/api/save'); },
    async chooseLocal(save:unknown) {
      try {
        const remote:Snapshot=await json('/api/save');
        state={status:'synced',revision:remote.revision,save:remote.save};
        await upload(save);
      } catch { state={...state,status:'offline'}; }
    },
  };
}
