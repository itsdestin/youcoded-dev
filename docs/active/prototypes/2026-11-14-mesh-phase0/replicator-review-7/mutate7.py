#!/usr/bin/env python3
# Mutation runner: ONE textual mutation at a time on the COPY in desktop/.r9/mut (never the checkout), runs the project's replicator tests with --bail 1, restores the copy.
import subprocess, sys, json, os, time
ROOT = os.path.dirname(os.path.abspath(__file__)); D = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop'; MUT = D + '/.r9/' + os.environ.get('MUTDIR', 'mut')
R = 'src/main/mesh/replicator/'
mutants = json.load(open(ROOT + '/mutants7.json')); only = sys.argv[1:]
if len(only)==1 and only[0].startswith('part'): a,b=[int(x) for x in only[0][4:].split('of')]; ids=[m['id'] for m in mutants]; only=[i for k,i in enumerate(ids) if k%b==a-1]
res = []
for m in mutants:
    if only and m['id'] not in only: continue
    f = MUT + '/' + R + m['file']; src = open(f).read(); orig = src
    if src.count(m['old']) != 1: print(m['id'], 'BAD-PATTERN', flush=True); continue
    open(f, 'w').write(src.replace(m['old'], m['new'])); t0 = time.time()
    try:
        p = subprocess.run([D + '/node_modules/.bin/vitest', 'run', '--config', 'vitest.mut.config.ts', '--bail', '1'] + os.environ.get('TESTS', '').split(), cwd=MUT, capture_output=True, text=True, timeout=1500, env={**os.environ, 'VITE_CONFIG_NATIVE_IGNORE_WARNING': 'true'})
        out = p.stdout + p.stderr; failed = [l.strip() for l in out.splitlines() if ' FAIL ' in l or l.strip().startswith('FAIL')]
        v = 'KILLED' if p.returncode != 0 else 'SURVIVED'; res.append((m['id'], v)); print(m['id'], v, round(time.time()-t0), 's', (failed[:1] or [''])[0][:170], flush=True)
    except subprocess.TimeoutExpired:
        res.append((m['id'], 'TIMEOUT')); print(m['id'], 'TIMEOUT', flush=True)
    finally: open(f, 'w').write(orig)
json.dump(res, open(ROOT + '/scratch/out/mutation7-%s.json' % (os.environ.get('SUFFIX','all')), 'w'))
