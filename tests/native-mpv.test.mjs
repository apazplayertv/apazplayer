import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import net from 'node:net';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

test('native MPV loads audio/subtitle menu and sends next-episode events without a provider stream',{skip:process.platform!=='win32',timeout:15000},async()=>{
 const pipe='\\\\.\\pipe\\apaz-menu-test-'+process.pid;
 const processPlayer=spawn(resolve('.tooling/desktop/mpv/mpv.exe'),['--no-config','--no-terminal','--idle=yes','--keep-open=yes','--vo=null','--ao=null','--input-ipc-server='+pipe,'--script='+resolve('desktop/player-menu.lua')],{windowsHide:true,stdio:'ignore'});
 let socket;
 try{
  for(let i=0;i<60;i++){try{socket=await new Promise((resolve,reject)=>{const candidate=net.createConnection(pipe);candidate.once('connect',()=>resolve(candidate));candidate.once('error',e=>{candidate.destroy();reject(e);});});break;}catch{await delay(100);}}
  assert.ok(socket,'MPV IPC ready');let pending='';const events=[],errors=[];
  socket.on('data',chunk=>{pending+=chunk;let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const data=JSON.parse(line);events.push(data);if(data.event==='log-message'&&data.level==='error')errors.push(data.text);}catch{}}});
  const send=command=>socket.write(JSON.stringify({command})+'\n');
  send(['request_log_messages','warn']);await delay(200);
  send(['keypress','s']);await delay(100);send(['keypress','ENTER']);await delay(100);
  send(['keypress','a']);await delay(100);send(['keypress','ENTER']);await delay(100);
  send(['keypress','n']);await delay(150);
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-track'&&e.args[1]==='sub'&&e.args[3]==='no'));
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-track'&&e.args[1]==='audio'&&e.args[2]==='auto'));
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-next'));
  assert.deepEqual(errors,[]);send(['request_log_messages','no']);
  send(['observe_property',1,'eof-reached']);send(['loadfile',resolve('tests/fixtures/one-second.mp4'),'replace']);
  for(let i=0;i<40&&!events.some(e=>e.event==='property-change'&&e.name==='eof-reached'&&e.data===true);i++)await delay(100);
  assert.ok(events.some(e=>e.event==='property-change'&&e.name==='eof-reached'&&e.data===true),'EOF detected while last frame stays open');
 }finally{socket?.destroy();processPlayer.kill();}
});

test('custom ApazPlayer OSC loads cleanly with zero Lua errors and handles track/seek/pause actions',{skip:process.platform!=='win32',timeout:15000},async()=>{
 const pipe='\\\\.\\pipe\\apaz-osc-test-'+process.pid;
 const processPlayer=spawn(resolve('.tooling/desktop/mpv/mpv.exe'),['--no-config','--no-terminal','--idle=yes','--keep-open=yes','--osc=no','--osd-bar=no','--vo=null','--ao=null','--input-ipc-server='+pipe,'--script='+resolve('desktop/apaz-osc.lua'),'--script-opts=apaz-lang=fr,apaz-live=no,apaz-has-next=yes'],{windowsHide:true,stdio:'ignore'});
 let socket;
 try{
  for(let i=0;i<60;i++){try{socket=await new Promise((resolve,reject)=>{const candidate=net.createConnection(pipe);candidate.once('connect',()=>resolve(candidate));candidate.once('error',e=>{candidate.destroy();reject(e);});});break;}catch{await delay(100);}}
  assert.ok(socket,'MPV IPC ready');let pending='';const events=[],errors=[];
  socket.on('data',chunk=>{pending+=chunk;let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const data=JSON.parse(line);events.push(data);if(data.event==='log-message'&&(data.level==='error'||data.level==='fatal'))errors.push(data.text);}catch{}}});
  const send=command=>socket.write(JSON.stringify({command})+'\n');
  send(['request_log_messages','warn']);await delay(250);
  send(['loadfile',resolve('tests/fixtures/one-second.mp4'),'replace']);await delay(250);
  send(['keypress','SPACE']);await delay(100);
  send(['keypress','RIGHT']);await delay(100);
  send(['keypress','LEFT']);await delay(100);
  send(['keypress','s']);await delay(100);send(['keypress','ENTER']);await delay(100);
  send(['keypress','a']);await delay(100);send(['keypress','ENTER']);await delay(100);
  send(['keypress','n']);await delay(150);
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-track'&&e.args[1]==='sub'&&e.args[3]==='no'),'OSC subtitle menu emitted apaz-track');
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-track'&&e.args[1]==='audio'&&e.args[2]==='auto'),'OSC audio menu emitted apaz-track');
  assert.ok(events.some(e=>e.event==='client-message'&&e.args?.[0]==='apaz-next'),'OSC emitted apaz-next');
  assert.deepEqual(errors,[],'No Lua or MPV errors in apaz-osc.lua');
 }finally{socket?.destroy();processPlayer.kill();}
});
