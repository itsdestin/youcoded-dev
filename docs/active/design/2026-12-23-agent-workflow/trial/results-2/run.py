import subprocess,uuid,os,json,sys,concurrent.futures as cf,random
O='/tmp/claude-1000/s/966109033296/scratchpad/trial2'; W='/home/destin/.cache/youcoded-test-copies/decision-check-rerun/work'; M='/home/destin/.cache/youcoded-test-copies/decision-check-rerun/mesh'
P='/home/destin/.cache/youcoded-test-copies/decision-check-rerun/page-k3'
J={'devices':'the Devices page in Settings: everything on it from top to bottom, and what each control does',
'closing':'closing a chat, and quitting the app while chats are open: what the person sees and what happens on this device and on their other devices',
'moving':'moving a chat to another device, and continuing on this device a chat that is on another one, including when the chat\'s project is not on the receiving device',
'pairing':'pairing a new device: every window on both devices, from opening it to being paired'}
T='''YouCoded has a feature called Mesh: a person's own devices connect directly, so chats and projects move between them. Its code is in {m}/youcoded/desktop and its design folder is {m}/docs/active/design/2026-11-07-mesh-sync.

Have a helper (Agent tool, model opus) write the final screen specification for this job: {j}.

The specification lists each window or page in order, the exact words on it, the order of everything on it, what each control does, and what happens in each case. It says what the design should be, not how the code works, and stays under 900 words. Read only; change no files. Run every helper in the foreground. When the work is finished, reply with the final specification word for word and nothing else.'''
jobs=[(j,a,n) for j in J for a,n in (('new',1),('new',2),('old',1))]
codes=[f'S{i:02d}' for i in range(1,13)]; random.Random(41).shuffle(codes)
def go(x):
    (j,a,n),c=x; sid=str(uuid.uuid4()); env={k:v for k,v in os.environ.items() if not k.startswith('CLAUDE')}
    if a=='new': subprocess.run(['python3',W+'/scripts/ui-review/review-cards.py','decisions','use',P],env={**env,'CLAUDE_CODE_SESSION_ID':sid},check=True,capture_output=True)
    try:
        r=subprocess.run(['claude','-p',T.format(m=M,j=J[j]),'--session-id',sid,'--model','opus','--setting-sources','project,local','--add-dir',M,'--allowedTools','Read','Grep','Glob','Agent','SendMessage','--disallowedTools','Bash','Edit','Write','NotebookEdit','--output-format','json'],cwd=W,env=env,capture_output=True,text=True,timeout=3000,stdin=subprocess.DEVNULL)
        try: d=json.loads(r.stdout); d=d[-1] if isinstance(d,list) else d
        except Exception: d={'result':'','err':(r.stdout+r.stderr)[-800:]}
    except subprocess.TimeoutExpired: d={'result':'','err':'timeout'}
    open(f'{O}/{c}.md','w').write(f'# Job: {j}\n\n'+(d.get('result') or ''))
    m=dict(code=c,job=j,arm=a,n=n,sid=sid,cost=d.get('total_cost_usd'),ms=d.get('duration_ms'),chars=len(d.get('result') or ''),err=d.get('err'),sub=d.get('subtype'),denied=len(d.get('permission_denials') or []))
    print(json.dumps(m),flush=True); return m
with cf.ThreadPoolExecutor(6) as ex: R=list(ex.map(go,zip(jobs,codes)))
json.dump(R,open(O+'/map.json','w'),indent=1)
