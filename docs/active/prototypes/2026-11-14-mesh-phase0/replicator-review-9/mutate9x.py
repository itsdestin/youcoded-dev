#!/usr/bin/env python3
# usage: mutate9.py <id> [tests...]  : builds scratch/mut9-<id> as a hardlinked copy of desktop/src (+ copies of tests), applies the mutant, runs the tests there.
import json,os,shutil,subprocess,sys,re
P='/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-9'
D='/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop'
mid=sys.argv[1]; tests=sys.argv[2:]
ms={m['id']:m for m in json.load(open(P+'/mutants9.json'))}
m=ms[mid] if mid!='BASE' else None
T=f'{P}/scratch/mut9x-{mid}'
shutil.rmtree(T,ignore_errors=True); os.makedirs(T+'/tests')
subprocess.check_call(['cp','-al',D+'/src',T+'/src']); subprocess.check_call(['cp','-al',D+'/shared',T+'/shared']) if os.path.exists(D+'/shared') else None
for f in ['__mocks__','setup-waitfor.ts']: subprocess.check_call(['cp','-r',D+'/tests/'+f,T+'/tests/'+f])
subprocess.check_call(['cp','-r',D+'/tests/mesh',T+'/tests/mesh'])
for f in os.listdir(D+'/tests'):
    if f.endswith('.ts') and not os.path.exists(T+'/tests/'+f): shutil.copy(D+'/tests/'+f,T+'/tests/'+f)
os.symlink(D+'/node_modules',T+'/node_modules')
for f in ['package.json','tsconfig.json']: shutil.copy(D+'/'+f,T+'/'+f)
if m:
    fp=f"{T}/src/main/mesh/{m['file']}"
    s=open(fp).read(); assert s.count(m['old'])==1,(mid,'old text count',s.count(m['old']))
    os.unlink(fp); open(fp,'w').write(s.replace(m['old'],m['new']))
# my own tests, pointed at the mutant tree
for t in os.listdir(P):
    if t.endswith('.ts') and (t.startswith(('d','h9'))) and 'config' not in t:
        s=open(P+'/'+t).read().replace(D+'/',T+'/'); open(f'{T}/tests/{t}','w').write(s)
open(f'{T}/vitest.config.ts','w').write(f"""import {{ defineConfig }} from '{D}/node_modules/vitest/dist/config.js';
import path from 'path';
export default defineConfig({{ root: '{T}', server: {{ fs: {{ strict: false }} }}, resolve: {{ alias: {{ vitest: '{D}/node_modules/vitest/dist/index.js', electron: path.resolve('{T}', 'tests/__mocks__/electron.ts') }} }}, test: {{ include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 600000, hookTimeout: 60000, setupFiles: ['{T}/tests/setup-waitfor.ts'], env: {{ YOUCODED_NO_ANALYTICS: '1' }} }} }});
""")
r=subprocess.run(f"cd {T} && VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout 2400 node_modules/.bin/vitest run --disableConsoleIntercept --config {T}/vitest.config.ts {' '.join(tests)} 2>&1 | grep -E 'R9|^ *(×|FAIL)|Tests |Test Files ' | head -200",shell=True,capture_output=True,text=True)
out=r.stdout
killed = 'failed' in out or 'FAIL' in out
open(f'{P}/scratch/out/mut9x-{mid}.txt','w').write(out)
print(mid,'KILLED' if killed else 'SURVIVED', ' | '.join(l for l in out.split('\n') if 'R9 A status' in l or 'R9 append' in l or 'R9 end A' in l or '×' in l or 'Tests ' in l)[:700])
shutil.rmtree(T,ignore_errors=True)
