import { describe, it, expect } from 'vitest';
import {
  toAction,
  createActionStreamParser,
  encodeActionFrame,
  stripMarks,
  matchLocalIntent,
  buildDevTools,
  describeAction,
  DEVAI_TOOL_RULES,
  MAX_ACTIONS_PER_REPLY,
  OPENABLE_APPS,
} from '@/lib/devaiActions';

describe('toAction', () => {
  it('accepts known targets by slug and maps them to projectMeta keys', () => {
    expect(toAction('open_project', { project: 'overhear' })).toEqual({ kind: 'open_project', key: 'overhear' });
    expect(toAction('open_project', { project: 'saar' })).toEqual({ kind: 'open_project', key: 'lco' });
    expect(toAction('open_sandbox', { project: 'callbudget' })).toEqual({ kind: 'open_sandbox', key: 'callbudget' });
    expect(toAction('open_post', { post: 'rerankers-code-search' })).toEqual({ kind: 'open_post', slug: 'rerankers-code-search' });
    expect(toAction('open_app', { app: 'resume' })).toEqual({ kind: 'open_app', app: 'resume' });
  });

  it('rejects anything outside the allowlists', () => {
    expect(toAction('send_email', { to: 'x@example.com' })).toBeNull();
    expect(toAction('open_app', { app: 'display-options' })).toBeNull();
    expect(toAction('open_app', { app: 'dev-ai' })).toBeNull();
    expect(toAction('open_project', { project: 'not-a-project' })).toBeNull();
    expect(toAction('open_sandbox', { project: 'saar' })).toBeNull();
    expect(toAction('open_post', { post: '../../etc/passwd' })).toBeNull();
    expect(toAction('open_app', null)).toBeNull();
    expect(toAction(42, {})).toBeNull();
  });
});

describe('stream framing', () => {
  it('splits text and actions, even when a frame is cut across chunks', () => {
    const wire = `Here it is. ${encodeActionFrame('open_project', { project: 'overhear' })}`;
    const feed = createActionStreamParser();
    const cut = 20;
    const a = feed(wire.slice(0, cut));
    const b = feed(wire.slice(cut));
    expect(a.text + b.text).toBe('Here it is. ');
    expect([...a.actions, ...b.actions]).toEqual([{ kind: 'open_project', key: 'overhear' }]);
  });

  it('drops malformed frames, duplicates and anything past the cap', () => {
    const feed = createActionStreamParser();
    const wire =
      '\u001E{not json\u001E' +
      encodeActionFrame('open_app', { app: 'resume' }) +
      encodeActionFrame('open_app', { app: 'resume' }) +
      encodeActionFrame('open_app', { app: 'contact' }) +
      encodeActionFrame('open_app', { app: 'terminal' });
    const { text, actions } = feed(wire);
    expect(text).toBe('');
    expect(actions).toHaveLength(MAX_ACTIONS_PER_REPLY);
    expect(actions.map((x) => x.kind === 'open_app' && x.app)).toEqual(['resume', 'contact']);
  });

  it('model text can never open a frame', () => {
    expect(stripMarks('a\u001Eb')).toBe('ab');
  });
});

describe('matchLocalIntent (offline fallback)', () => {
  it('opens what a plain "show me" names', () => {
    expect(matchLocalIntent('Show me Overhear')).toEqual({ kind: 'open_project', key: 'overhear' });
    expect(matchLocalIntent('let me try OpenCodeIntel')).toEqual({ kind: 'open_sandbox', key: 'opencodeintel' });
    expect(matchLocalIntent('open your resume')).toEqual({ kind: 'open_app', app: 'resume' });
  });
  it('leaves questions alone', () => {
    expect(matchLocalIntent('What is Overhear?')).toBeNull();
    expect(matchLocalIntent('What roles are you open to?')).toBeNull();
  });
});

describe('tools', () => {
  it('are byte-stable across builds, so they stay in the cached prefix', () => {
    expect(JSON.stringify(buildDevTools())).toBe(JSON.stringify(buildDevTools()));
  });
  it('offer no way to send, submit or leave the site', () => {
    const names = buildDevTools().map((t) => t.name);
    expect(names.sort()).toEqual(['open_app', 'open_post', 'open_project', 'open_sandbox']);
    expect(OPENABLE_APPS).not.toContain('browser');
  });
});

describe('voice', () => {
  const NO_DASH = /[\u2013\u2014\u2015]/;
  it('confirmations are plain, first-hand and dash-free', () => {
    const samples = [
      describeAction({ kind: 'open_project', key: 'overhear' }),
      describeAction({ kind: 'open_sandbox', key: 'opencodeintel' }),
      describeAction({ kind: 'open_post', slug: 'llm-judge-missed-id-check' }),
      describeAction({ kind: 'open_app', app: 'contact' }),
    ];
    for (const s of samples) {
      for (const line of [s.todo, s.done]) {
        expect(line).not.toMatch(NO_DASH);
        expect(line).not.toMatch(/!|for you|Sure|Certainly|Successfully/);
      }
    }
  });
  it('tool rules keep the persona and ban assistant narration', () => {
    expect(DEVAI_TOOL_RULES).not.toMatch(NO_DASH);
    expect(DEVAI_TOOL_RULES).toMatch(/does not change who you are/);
    expect(DEVAI_TOOL_RULES).toMatch(/first person as me/);
    expect(DEVAI_TOOL_RULES).toMatch(/Never narrate the tool/);
  });
});
