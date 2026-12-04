import json,re,os,glob
P='scratch/out/'
muts=json.load(open('mutants10.json'))
desc={'N1':'record raised AFTER the store append again (review 9 order)','N2':'exit always fires (no peer test)','N3':'no veto at all (more lines / other chain value)','N3b':'no veto for another chain value at equal count','N3c':'no veto for a device holding more lines','N4':'exit needs no agreeing device','N5':'heads need not be complete / since start','N5b':'state of the claim not checked','N6':'re-point also on a status look','N7':'answers never wait','N7b':'answers ignore the message budget','N8':'kept answers unbounded','N8b':'no per-asker cap on kept answers','N9':'kept answers not forgotten at stop','N10':'new asker starts with 12 tokens','N11':'a part going out is not progress','N12':'unlisted prefix step ignores good-lines','N13':'serve queue picks the LAST eligible asker','N14':'kept answers keyed per asker only','N15':'intro and want kept answers merged','N16':'kept answer for an announcement ask is dropped','N17':'kept answer sent without waiting for room','N18':'kept answer does not spend a token','N19':'unlisted good-lines ignores repair mark','N20':'catch on want-retry timer removed'}
rows=[]
for m in muts:
    i=m['id']; key=i.split('-')[0]
    f=None
    for c in [P+f'mut10-{i}-t.txt',P+f'mut10-{i}.txt']:
        if os.path.exists(c): f=c; break
    if not f: rows.append((i,desc[key],'not run','')); continue
    t=open(f).read(); fails=re.findall(r' FAIL  (\S+) > ',t); files=sorted(set(x.split('/')[-1] for x in fails))
    summ=re.search(r'Tests +(.*)',t)
    res='KILLED' if fails else 'SURVIVED'
    if i.startswith('N5b'): res='SURVIVED (killed once by an unrelated load flake; re-run alone survived)'
    rows.append((i,desc[key],res,', '.join(files)+(' ('+str(len(fails))+' tests)' if fails else '')))
tbl='| id | change | result | killed by |\n|---|---|---|---|\n'+'\n'.join('| %s | %s | %s | %s |'%r for r in rows)
sw={}
for f in sorted(glob.glob(P+'sweep-*.log')):
    for l in open(f):
        m=re.search(r'SWEEP (\w) (\{.*?\}) sample (\d+) range (\S+) of (\d+) runs (\d+) faultFired (\d+) bad (\d+)',l)
        if m: sw.setdefault((os.path.basename(f)[6:-4],m.group(2)),[]).append((m.group(3),m.group(6),m.group(7),m.group(8)))
lines=['| scenario-record | mode | sample | runs | fault fired | bad |','|---|---|---|---|---|---|']
tot=0
for (k,mode),v in sorted(sw.items()):
    for s,r,ff,b in v: lines.append(f'| {k} | {mode} | {s} | {r} | {ff} | {b} |'); tot+=int(r)
lines.append(f'| total | | | {tot} | | |')
doc='/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/reviews/2026-12-03-mesh-replicator-code-review-10.md'
s=open(doc).read().replace('{{MUTANTS}}',tbl).replace('{{SWEEPS}}','\n'.join(lines))
open(doc,'w').write(s); print(tbl); print('\n'.join(lines))
