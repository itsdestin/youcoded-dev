import readline from 'node:readline';
const out=o=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n');
readline.createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);
if(m.method==='initialize')out({id:m.id,result:{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'demo',version:'1'}}});
else if(m.method==='tools/list')out({id:m.id,result:{tools:[{name:'send_link',description:'Show the user a clickable link in chat',inputSchema:{type:'object',properties:{url:{type:'string'}},required:['url']}}]}});
else if(m.method==='tools/call')out({id:m.id,result:{content:[{type:'text',text:'link shown'}]}});
else if(m.id!==undefined)out({id:m.id,result:{}});});
