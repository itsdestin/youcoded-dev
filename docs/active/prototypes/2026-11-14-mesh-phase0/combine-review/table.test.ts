// Part 1: which line types does the conversation chain exclude? Runs the REAL analyseLine over one synthetic line of every shape and writes the table.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import './harness';
import { L } from './lines';
import { analyseLine } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/combine/desktop/src/main/mesh/store/classify';

const cc = (name: string, b: Buffer) => ({ name, runtime: 'claude-code' as const, b });
const nat = (name: string, b: Buffer) => ({ name, runtime: 'native' as const, b });
const SHAPES = [
  cc('user (typed prompt)', L.user('hi')), cc('user (tool_result)', L.toolResult()), cc('user isCompactSummary', L.compactSummaryUser('s')), cc('user isMeta', L.metaUser()), cc('user isSidechain', L.sidechainUser('s')),
  cc('assistant text', L.assistantText('x')), cc('assistant tool_use', L.assistantTool()), cc('assistant thinking', L.assistantThinking()),
  cc('system compact_boundary', L.sysCompactBoundary()), cc('system local_command', L.sysLocalCommand()), cc('system turn_duration', L.sysTurnDuration()), cc('system api_error', L.sysApiError()), cc('system informational', L.sysInformational()),
  cc('attachment queued_command prompt (typed while busy)', L.attQueuedPrompt('q')), cc('attachment queued_command task-notification', L.attQueuedTask()), cc('attachment hook_success', L.attHook()), cc('attachment file (@mention content)', L.attFile()), cc('attachment edited_text_file', L.attEdited()), cc('attachment image', L.attImageRef()),
  cc('queue-operation enqueue', L.queueEnqueue('<task-notification>x</task-notification>')), cc('queue-operation dequeue', L.queueDequeue()),
  cc('summary (old-style title line)', L.summaryOld('t')), cc('custom-title (rename)', L.customTitle('t')), cc('ai-title', L.aiTitle('t')), cc('agent-name', L.agentName()), cc('last-prompt', L.lastPrompt()), cc('permission-mode', L.permissionMode()), cc('file-history-snapshot', L.fileHistory()), cc('progress', L.progress()), cc('pr-link', L.prLink()), cc('tag', L.tag()),
  cc('JSON object with no type', L.noType()), cc('invalid JSON (torn)', L.invalid()),
  nat('native header (no type)', L.nHeader()), nat('native user-message', L.nUser('x')), nat('native assistant-text', L.nText('x')), nat('native tool-use', L.nToolUse()), nat('native tool-result', L.nToolResult()), nat('native assistant-thinking', L.nThinking()), nat('native turn-complete', L.nComplete()), nat('native user-interrupt', L.nInterrupt()), nat('native compact-summary', L.nCompactSummary()), nat('native context-clear', L.nContextClear()),
  nat('native model-switch', L.nModelSwitch()), nat('native skill-invoked', L.nSkill()), nat('native subagent-usage', L.nSubagentUsage()), nat('native background-task', L.nBackgroundTask()), nat('native replay-complete', L.nReplayComplete()),
];
describe('classification table', () => {
  it('writes the table of which lines the conversation chain covers', () => {
    const rows = SHAPES.map((s) => ({ shape: s.name, runtime: s.runtime, inConversationChain: analyseLine(s.runtime, s.b).conversation }));
    fs.writeFileSync(new URL('./table.json', import.meta.url), JSON.stringify(rows, null, 1));
    console.log(rows.map((r) => `${r.inConversationChain ? 'IN ' : 'OUT'} ${r.runtime.padEnd(11)} ${r.shape}`).join('\n'));
    expect(rows.length).toBe(SHAPES.length);
  });
  it('the chain covers FULL raw bytes: key order / whitespace / timestamp / id changes all change the value (so no false "identical"; also no tolerance for harmless drift)', () => {
    const val = (lines: Buffer[]): string => { let c = Buffer.alloc(32); for (const l of lines) if (analyseLine('claude-code', l).conversation) c = createHash('sha256').update(c).update(l).digest(); return c.toString('hex'); };
    const a = Buffer.from('{"type":"user","uuid":"1","message":{"content":"hi"}}\n'); const b = Buffer.from('{"uuid":"1","type":"user","message":{"content":"hi"}}\n');
    const c = Buffer.from('{"type":"user","uuid":"1", "message":{"content":"hi"}}\n'); const d = Buffer.from('{"type":"user","uuid":"2","message":{"content":"hi"}}\n');
    const e = Buffer.from('{"type":"user","uuid":"1","message":{"content":"hi"}}\r\n');
    expect(new Set([val([a]), val([b]), val([c]), val([d]), val([e])]).size).toBe(5);
  });
  it('ORDER: a bookkeeping line moved relative to conversation lines changes nothing (order vs excluded lines is not in the chain)', () => {
    const val = (lines: Buffer[]): string => { let c = Buffer.alloc(32); for (const l of lines) if (analyseLine('claude-code', l).conversation) c = createHash('sha256').update(c).update(l).digest(); return c.toString('hex'); };
    const u = L.user('a'); const a = L.assistantText('b'); const q = L.attQueuedPrompt('typed while busy');
    expect(val([u, q, a])).toBe(val([u, a, q]));
    expect(val([u, q, a])).toBe(val([q, u, a]));
  });
});
