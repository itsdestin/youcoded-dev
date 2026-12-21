import { spawn } from 'node:child_process'; import fs from 'node:fs';
export const R='/home/user/agy';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function start(tag,{dbus=true,env={},cwd=R+'/work',args=[]}={}){
  const e={HOME:R+'/home',PATH:'/usr/bin:/bin',SHELL:'/bin/bash',LANG:'en_US.UTF-8',USER:process.env.USER,...(dbus?{DBUS_SESSION_BUS_ADDRESS:process.env.DBUS_SESSION_BUS_ADDRESS,XDG_RUNTIME_DIR:process.env.XDG_RUNTIME_DIR}:{}),BROWSER:'/bin/false',...env};
  const p=spawn(R+'/bin/agy',['acp','--disable-telemetry','--log-file',`${R}/rec/${tag}.log`,...args],{cwd,env:e,stdio:['pipe','pipe','pipe'],detached:true});
  const rec=fs.createWriteStream(`${R}/rec/${tag}.jsonl`); const t0=Date.now(); let buf='',nid=1; const pend=new Map(); const events=[]; const asks=[]; let handler=null;
  const red=s=>s.replace(/("(?:access|refresh|id)_?token"\s*:\s*")[^"]+/gi,'$1<r>');
  const log=(dir,msg)=>rec.write(red(JSON.stringify({t:Date.now()-t0,dir,msg}))+'\n');
  p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);if(!l.trim())continue;let m;try{m=JSON.parse(l)}catch{log('bad',l);continue}log('in',m);
    if(m.id!==undefined&&!m.method&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
    else if(m.method&&m.id!==undefined){asks.push(m);Promise.resolve(handler?handler(m):null).then(r=>{const o={jsonrpc:'2.0',id:m.id,...(r?{result:r}:{error:{code:-32601,message:'Method not found'}})};log('out',o);p.stdin.write(JSON.stringify(o)+'\n')})}
    else if(m.method)events.push({t:Date.now()-t0,...m})}});
  p.stderr.on('data',d=>log('err',String(d).slice(0,800))); p.on('exit',(c,s)=>log('exit',{c,s}));
  const call=(method,params,to=240000)=>new Promise(res=>{const id=nid++;const h=setTimeout(()=>{pend.delete(id);res({timeout:true})},to);pend.set(id,m=>{clearTimeout(h);res(m)});const o={jsonrpc:'2.0',id,method,params};log('out',o);p.stdin.write(JSON.stringify(o)+'\n')});
  const notify=(method,params)=>{const o={jsonrpc:'2.0',method,params};log('out',o);p.stdin.write(JSON.stringify(o)+'\n')};
  return {p,call,notify,events,asks,setHandler:h=>handler=h,close:async()=>{p.stdin.end();await sleep(800);try{process.kill(-p.pid,'SIGKILL')}catch{}}}}
export const CAPS=(x={})=>({protocolVersion:1,clientInfo:{name:'youcoded',version:'1'},clientCapabilities:{fs:{readTextFile:false,writeTextFile:false},terminal:false,auth:{terminal:false},...x}});
export const allow=m=>{if(m.method!=='session/request_permission')return null;const o=(m.params.options||[]).find(o=>o.kind==='allow_once');return {outcome:o?{outcome:'selected',optionId:o.optionId}:{outcome:'cancelled'}}};
export function summary(a){for(const e of a.events){const u=e.params?.update;if(!u){console.log(e.t,'NOTIF',e.method,JSON.stringify(e.params).slice(0,300));continue}
  const k=u.sessionUpdate; if(['agent_message_chunk','agent_thought_chunk'].includes(k)){console.log(e.t,k,u.messageId,JSON.stringify(u.content).slice(0,160));continue}
  if(k==='available_commands_update'||k==='config_option_update')continue;
  console.log(e.t,k,JSON.stringify({...u,sessionUpdate:undefined}).slice(0,700))}
  for(const q of a.asks)console.log('ASK',q.method,JSON.stringify(q.params).slice(0,900))}
