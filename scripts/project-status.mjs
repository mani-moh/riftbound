import {execFileSync} from 'node:child_process';
import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export async function buildProjectStatus(projectRoot=root) {
  const git=(...args)=>execFileSync('git',args,{cwd:projectRoot,encoding:'utf8'}).trim();
  const hashes=git('log','-12','--format=%H').split('\n').filter(Boolean);
  const commits=hashes.map(hash=>{
    const [date,message]=git('show','-s','--format=%cI%n%s',hash).split('\n');
    const files=git('show','--pretty=format:','--name-only',hash).split('\n').filter(Boolean);
    return {commit:hash.slice(0,12),date,message,files};
  });
  let qa=null;
  let qaRunId=null;
  try {
    const dirs=(await readdir(path.join(projectRoot,'qa-screenshots'),{withFileTypes:true})).filter(x=>x.isDirectory()).map(x=>x.name).sort().reverse();
    for(const dir of dirs){try{qa=JSON.parse(await readFile(path.join(projectRoot,'qa-screenshots',dir,'report.json'),'utf8'));qaRunId=dir;break;}catch{}}
  } catch {}
  const branch=git('branch','--show-current');
  const statusVersion=git('rev-parse','HEAD');
  return {generatedAt:new Date().toISOString(),version:statusVersion,branch,commits,qa:qa?{passed:qa.passed===true,result:qa.result??null,captures:qa.captures?.length??0,warnings:qa.warnings?.length??0,errors:qa.errors?.length??0,renderer:qa.renderer??null,runId:qaRunId}:null,deployment:'versioned static release; game executes in player browser'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const status=await buildProjectStatus();
  const output=path.join(root,'dist/status/status.json');
  await mkdir(path.dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify(status,null,2)+'\n');
  console.log(`Project status updated: ${status.version.slice(0,12)} · ${status.commits.length} commits · ${status.qa?.result??'no QA report'}`);
}
