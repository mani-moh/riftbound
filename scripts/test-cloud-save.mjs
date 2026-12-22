import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true}});
try {
  const {createCloudSaveClient} = await vite.ssrLoadModule('/systems/cloudSaveClient.ts');
  let remote={revision:0,save:null}, fail=false, writes=0;
  const fetcher=async(path,opts={})=>{
    if(fail) throw Error('offline');
    if(path==='/api/session') return Response.json({authenticated:true});
    if(opts.method==='PUT'){
      const body=JSON.parse(opts.body); writes++;
      if(body.baseRevision!==remote.revision) return Response.json({}, {status:409});
      remote={revision:remote.revision+1,save:body.save}; return Response.json(remote);
    }
    return Response.json(remote);
  };
  const first={schemaVersion:2,meta:{},data:{credits:5,stash:{}}};
  const client=createCloudSaveClient(fetcher);
  await client.connect(first);
  assert.equal(client.getState().status,'synced');
  assert.equal(remote.revision,1);
  remote={revision:2,save:{...first,data:{credits:10,stash:{}}}};
  await client.upload(first);
  assert.equal(client.getState().status,'conflict');
  assert.equal(remote.save.data.credits,10);
  assert.equal(writes,2);
  const second=createCloudSaveClient(fetcher);
  await second.connect(first);
  assert.equal(second.getState().status,'conflict');
  assert.equal(writes,2,'connect never overwrites different cloud progress');
  const baseline=remote.save;
  const resilience=createCloudSaveClient(fetcher);
  await resilience.connect(baseline);
  const changed={...baseline,data:{credits:11,stash:{}}};
  fail=true;await resilience.upload(changed);
  assert.equal(resilience.getState().status,'offline');
  fail=false;await resilience.connect(changed);
  assert.equal(resilience.getState().status,'synced');
  assert.equal(remote.save.data.credits,11,'offline progress resyncs only when remote still matches the known baseline');
  assert.equal(first.data.credits,5,'network errors never mutate local progress');
  console.log('cloudSaveClient: PASS');
} finally {await vite.close();}
