// Local operator helper. Credentials stay in memory and are never written or logged.
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const credentials=execFileSync('git',['-c','credential.interactive=false','credential','fill'],{input:'protocol=https\nhost=github.com\nusername=apazplayertv\n\n',encoding:'utf8',stdio:['pipe','pipe','pipe']});
const token=credentials.split(/\r?\n/).find(line=>line.startsWith('password='))?.slice(9);
if(!token)throw Error('Connexion GitHub apazplayertv requise.');
const base='https://api.github.com/repos/apazplayertv/apazplayer';
async function get(path,raw=false){const response=await fetch(base+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});if(!response.ok)throw Error('GitHub HTTP '+response.status+' '+path);return raw?response:response.json();}
const mode=process.argv[2]||'status';
if(mode==='watch'){
 const started=Date.now();let previous='';
 while(Date.now()-started<45*60*1000){
  const data=await get('/actions/runs?per_page=1');const run=data.workflow_runs[0];
  const jobs=await get('/actions/runs/'+run.id+'/jobs');
  const summary={id:run.id,url:run.html_url,status:run.status,conclusion:run.conclusion,jobs:jobs.jobs.map(j=>({id:j.id,status:j.status,steps:j.steps.filter(s=>s.status!=='queued').map(s=>({name:s.name,status:s.status,conclusion:s.conclusion}))}))};
  const serialized=JSON.stringify(summary);if(serialized!==previous){console.log(serialized);previous=serialized;}
  if(run.status==='completed')break;
  await new Promise(resolve=>setTimeout(resolve,30000));
 }
}else if(mode==='status'){
 const data=await get('/actions/runs?per_page=1');
 for(const run of data.workflow_runs){const jobs=await get('/actions/runs/'+run.id+'/jobs');console.log(JSON.stringify({id:run.id,url:run.html_url,status:run.status,conclusion:run.conclusion,jobs:jobs.jobs.map(j=>({id:j.id,status:j.status,conclusion:j.conclusion,labels:j.labels,runner:j.runner_name,steps:j.steps.map(s=>({name:s.name,status:s.status,conclusion:s.conclusion}))}))},null,2));}
}else if(mode==='diagnose'){
 const data=await get('/actions/runs?per_page=2');
 for(const run of data.workflow_runs){console.log(JSON.stringify({id:run.id,created:run.created_at,status:run.status,conclusion:run.conclusion},null,2));const checks=await get('/check-suites/'+run.check_suite_id+'/check-runs');console.log(JSON.stringify(checks.check_runs.map(c=>({name:c.name,status:c.status,conclusion:c.conclusion,output:c.output})),null,2));}
}else if(mode==='retry'){
 const id=Number(process.argv[3]);if(!Number.isSafeInteger(id)||id<=0)throw Error('Run invalide.');
 const response=await fetch(base+'/actions/runs/'+id+'/rerun',{method:'POST',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
 if(!response.ok)throw Error('Relance GitHub HTTP '+response.status);
 console.log('Relance demandée : https://github.com/apazplayertv/apazplayer/actions/runs/'+id);
}else if(mode==='annotations'){
 const rows=await get('/check-runs/'+Number(process.argv[3])+'/annotations');console.log(JSON.stringify(rows.map(r=>({title:r.title,message:r.message})),null,2));
}else if(mode==='logs'){
 const response=await get('/actions/jobs/'+Number(process.argv[3])+'/logs',true);
 const log=await response.text();console.log(log.slice(-22000));
}else if(mode==='download'){
 const data=await get('/actions/runs/'+Number(process.argv[3])+'/artifacts');
 const artifact=data.artifacts.find(a=>a.name==='ApazPlayer-Mac-AppleSilicon-test'&&!a.expired);
 if(!artifact)throw Error('Artefact absent.');
 const response=await get('/actions/artifacts/'+artifact.id+'/zip',true);
 const destination=resolve('livraison/mac');await mkdir(destination,{recursive:true});
 const path=join(destination,'ApazPlayer-Mac-GitHub.zip');
 await writeFile(path,Buffer.from(await response.arrayBuffer()));console.log(path);
}
