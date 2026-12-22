import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import os from 'node:os';import path from 'node:path';
import {buildProjectStatus} from './project-status.mjs';
const tmp=await mkdtemp(path.join(os.tmpdir(),'rift-status-'));
try{
  execFileSync('git',['init','-q'],{cwd:tmp});execFileSync('git',['config','user.email','qa@example.test'],{cwd:tmp});execFileSync('git',['config','user.name','QA'],{cwd:tmp});
  await writeFile(path.join(tmp,'one'),'one');execFileSync('git',['add','.'],{cwd:tmp});execFileSync('git',['commit','-qm','first status fixture'],{cwd:tmp});
  const qaDir=path.join(tmp,'qa-screenshots','2099-01-02T03-04-05');await mkdir(qaDir,{recursive:true});
  await writeFile(path.join(qaDir,'report.json'),JSON.stringify({passed:true,result:'22/22 PASS',captures:Array(9),errors:[],warnings:[],renderer:'fixture'}));
  await writeFile(path.join(tmp,'local-user-secret-name.txt'),'untracked');
  const status=await buildProjectStatus(tmp);
  assert.equal(status.version,execFileSync('git',['rev-parse','HEAD'],{cwd:tmp,encoding:'utf8'}).trim());
  assert.equal(status.commits.length,1);assert.equal(status.commits[0].message,'first status fixture');assert.deepEqual(status.commits[0].files,['one']);
  assert.equal(status.qa.result,'22/22 PASS');assert.equal(status.qa.runId,'2099-01-02T03-04-05');
  assert.equal(status.qa.passed,true);assert.equal(status.qa.captures,9);assert.equal(status.qa.errors,0);assert.equal('workingTree' in status,false);
  console.log('projectStatus: PASS');
}finally{await rm(tmp,{recursive:true,force:true});}
