#!/usr/bin/env python3
# Mutation spot-check for the mesh crypto folder. Works ONLY on scratch/crypto (a copy). Usage: mutate.py
import subprocess, shutil, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
S = os.path.join(HERE, 'scratch')
ORIG = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/crypto'
MUTANTS = [
 ('M1 frames: skip replay check', 'frames.ts', "this.check(h); // cheap rejection before any decryption", "/* mutant */", ['crypto/frames.test.ts']),
 ('M2 frames: record counter BEFORE verify (junk poisons replay table)', 'frames.ts', "this.check(h); // cheap rejection before any decryption", "this.check(h); this.record(h);", ['crypto/frames.test.ts']),
 ('M3 frames: AEAD and signature both ignore header', 'frames.ts', "const aad = encode(headerValue(h)); // canonical, so equal to what the sender signed", "const aad = Buffer.alloc(0);", ['crypto/frames.test.ts']),
 ('M4 frames: no signature check', 'frames.ts', "if (!verifySig(signKey, sigMessage(aad, bodyBytes), sig)) throw new MeshCryptoError('bad-signature');", "", ['crypto/frames.test.ts']),
 ('M5 frames: frame key not bound to sender/session (nonce reuse across senders)', 'keys.ts', "return purposeKey(secret, setId, gen, 'frame', from, session);", "return purposeKey(secret, setId, gen, 'frame');", ['crypto/frames.test.ts','crypto/keys.test.ts']),
 ('M6 keys: new generation derived from old (no fresh random)', 'keys.ts', "export const newSetSecret = (): Buffer => random(SET_SECRET_LENGTH);", "export const newSetSecret = (): Buffer => Buffer.alloc(SET_SECRET_LENGTH, 7);", ['crypto/keys.test.ts','crypto/frames.test.ts']),
 ('M7 relay-auth: device does not check aud', 'relay-auth.ts', "if (ch.aud !== dialledHost) throw new MeshCryptoError('relay-mismatch');", "", ['crypto/relay-auth.test.ts']),
 ('M8 relay-auth: nonce not single use', 'relay-auth.ts', "this.pending.delete(k); // single use, even on failure", "", ['crypto/relay-auth.test.ts']),
 ('M9 relay-auth: room not in signed message', 'relay-auth.ts', "encode({ aud, room, nonce, dev })", "encode({ aud, nonce, dev })", ['crypto/relay-auth.test.ts']),
 ('M10 pairing: SAS reveal not checked against commit (N side on E)', 'pairing.ts', "if (!ctEqual(sasCommit('N', nonceN), c.commitN)) throw new MeshCryptoError('auth-failed', 'matching number commitment');", "", ['crypto/pairing.test.ts']),
 ('M11 pairing: failure budget unlimited', 'pairing.ts', "export const MAX_FAILURES = 3;", "export const MAX_FAILURES = 1000;", ['crypto/pairing.test.ts']),
 ('M12 pairing: code not spent on success', 'pairing.ts', "this.#used = true; // one successful pairing per code", "", ['crypto/pairing.test.ts']),
 ('M13 pairing: welcome sent before confirmation (no stage check on decide)', 'pairing.ts', "if (!c || c.stage !== 'await-decision' || !c.pending) return [];", "if (!c || !c.pending) return [];", ['crypto/pairing.test.ts']),
 ('M14 pairing: QR fingerprint pin not checked', 'pairing.ts', "if (this.#invite.fingerprint && !ctEqual(this.#invite.fingerprint, fingerprintFor(e.signKey, e.agreeKey))) return this.failWith('fingerprint mismatch'); // QR pin", "", ['crypto/pairing.test.ts']),
 ('M15 hpke/keygen: AAD (sender,recipient) dropped', 'keygen.ts', "const aad = (from: Bytes, to: Bytes): Buffer => concat(requireLen(from, 16, 'from id'), requireLen(to, 16, 'to id'));", "const aad = (from: Bytes, to: Bytes): Buffer => Buffer.alloc(0);", ['crypto/frames.test.ts','crypto/hpke.test.ts','crypto/pairing.test.ts','crypto/roster.test.ts']),
 ('M16 generation: statement signature not verified', 'generation.ts', "return verifySig(minterSignKey, sigMessage(s), s.signature);", "return true;", ['crypto/roster.test.ts','crypto/frames.test.ts']),
 ('M17 identity: low-order agree key accepted', 'identity.ts', "throw new MeshCryptoError('low-order-point', what);", "/* mutant */", ['crypto/pairing.test.ts','crypto/roster.test.ts']),
 ('M18 pairing: pop (proof of possession) of new device not checked', 'pairing.ts', "if (!verifySig(n.signKey, popN(c.isk, n.signKey, n.agreeKey), asBytes(hi.pop, 'pop', 64))) throw new MeshCryptoError('bad-signature', 'pop');", "", ['crypto/pairing.test.ts']),
]
def run(tests):
    env = dict(os.environ, HOME=tempfile.mkdtemp())
    p = subprocess.run(['node','node_modules/vitest/vitest.mjs','run',*tests,'--reporter=dot'], cwd=S, env=env, capture_output=True, text=True, timeout=600)
    out = p.stdout + p.stderr
    import re
    m = re.search(r'Tests\s+(.*)', out)
    return p.returncode, (m.group(1).strip() if m else out[-200:])
want = sys.argv[1:]
for name, f, old, new, tests in MUTANTS:
    if want and not any(name.startswith(w+' ') for w in want): continue
    src = os.path.join(S, 'crypto', f)
    shutil.copy(os.path.join(ORIG, f), src)
    txt = open(src).read()
    if old not in txt:
        print(name, '-> PATTERN NOT FOUND'); continue
    open(src,'w').write(txt.replace(old, new, 1))
    rc, summ = run(tests)
    print(f'{name}: {"KILLED (test failed)" if rc != 0 else "SURVIVED (all tests passed)"} | {summ}', flush=True)
    shutil.copy(os.path.join(ORIG, f), src)
