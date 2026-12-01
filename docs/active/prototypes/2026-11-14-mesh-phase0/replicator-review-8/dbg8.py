import os,shutil,subprocess,sys
P='/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-8'
D='/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop'
T=P+'/scratch/dbg'
shutil.rmtree(T,ignore_errors=True); os.makedirs(T+'/tests')
subprocess.check_call(['cp','-al',D+'/src',T+'/src']); subprocess.check_call(['cp','-al',D+'/shared',T+'/shared'])
for f in ['__mocks__','setup-waitfor.ts']: subprocess.check_call(['cp','-r',D+'/tests/'+f,T+'/tests/'+f])
subprocess.check_call(['cp','-r',D+'/tests/mesh',T+'/tests/mesh'])
for f in os.listdir(D+'/tests'):
    if f.endswith('.ts') and not os.path.exists(T+'/tests/'+f): shutil.copy(D+'/tests/'+f,T+'/tests/'+f)
os.symlink(D+'/node_modules',T+'/node_modules')
for f in ['package.json','tsconfig.json']: shutil.copy(D+'/'+f,T+'/'+f)
mp=T+'/tests/mesh/replicator-model.ts'
s=open(mp).read()
old="fail(`${n} calls version ${v.toString('hex').slice(0, 6)} in-sync with nothing registered`); continue; }"
new="{ const lst: any = 'n/a'; const inc: string[] = []; for (let i = 0; i < 12; i++) { const id = (await import('../../src/main/mesh/replicator/idmap')).incarnationId(v, i); try { const hh = await dev.store.head(id); inc.push(i + ':ok' + hh.lines); } catch (e) { inc.push(i + ':' + ((e as {code?:string}).code ?? 'err')); } } fail(`${n} calls version ${v.toString('hex').slice(0, 6)} in-sync with nothing registered DEBUG status=${JSON.stringify(st)} incs=${inc.join(',')} counters=${JSON.stringify(dev.rep.counters())} list=${Array.isArray(lst) ? lst.length : String(lst)}`); } continue; }"
assert old in s
open(mp,'w').write(s.replace(old,new))
open(T+'/vitest.config.ts','w').write(f"""import {{ defineConfig }} from '{D}/node_modules/vitest/dist/config.js';
import path from 'path';
export default defineConfig({{ root: '{T}', server: {{ fs: {{ strict: false }} }}, resolve: {{ alias: {{ vitest: '{D}/node_modules/vitest/dist/index.js', electron: path.resolve('{T}', 'tests/__mocks__/electron.ts') }} }}, test: {{ include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 600000, hookTimeout: 60000, setupFiles: ['{T}/tests/setup-waitfor.ts'], env: {{ YOUCODED_NO_ANALYTICS: '1' }} }} }});
""")
r=subprocess.run(f"cd {T} && MESH_REPLICATOR_FUZZ_SEEDS=1 MESH_REPLICATOR_FUZZ_START={sys.argv[1]} VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout 600 node_modules/.bin/vitest run --config {T}/vitest.config.ts tests/mesh/replicator-fuzz.test.ts -t 'seeds from' 2>&1 | grep -E 'DEBUG|Tests ' | head -5 | cut -c1-1500",shell=True,capture_output=True,text=True)
print(r.stdout)
