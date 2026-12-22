import assert from 'node:assert/strict';
import {createServer} from 'vite';
const map=new Map();
globalThis.window={localStorage:{getItem:key=>map.get(key)??null,setItem:(key,value)=>{if(globalThis.window.localStorage.failPrimary&&key==='riftbound_omni_extraction_save_v1')throw new Error('quota');map.set(key,String(value));},removeItem:key=>map.delete(key),failPrimary:false}};
const vite=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true}});
try{
 const {writeSaveEnvelopeKeepingBackup,writeSaveEnvelope,createSaveEnvelope,createSaveBackup,hasSaveBackup}=await vite.ssrLoadModule('/systems/saveSchema.ts');
 const original=createSaveEnvelope({credits:10,stash:{}});
 const replacement=createSaveEnvelope({credits:20,stash:{}});
 assert.equal(writeSaveEnvelope(original),true);
 assert.equal(createSaveBackup(),true);
 const primaryBefore=window.localStorage.getItem('riftbound_omni_extraction_save_v1');
 const backupBefore=window.localStorage.getItem('riftbound_save_backup');
 window.localStorage.failPrimary=true;
 assert.equal(writeSaveEnvelopeKeepingBackup(replacement),false);
 assert.equal(window.localStorage.getItem('riftbound_omni_extraction_save_v1'),primaryBefore);
 assert.equal(window.localStorage.getItem('riftbound_save_backup'),backupBefore);
 assert.equal(hasSaveBackup(),true);
 console.log('saveRestore: PASS');
}finally{await vite.close();delete globalThis.window;}
