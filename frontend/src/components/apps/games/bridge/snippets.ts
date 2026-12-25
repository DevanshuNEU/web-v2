/**
 * What there is to type. On a computer: a few real lines from my projects,
 * cut to fit, each labelled with where it came from. On a phone, where
 * symbols are miserable to type, sentences from my opinions.
 */

import type { Mode } from './run';

export interface Line {
  id: string;
  from: string;
  text: string;
}

export const LINES: Record<Mode, Line[]> = {
  code: [
    {
      // overhear: src/domain/reconciler.ts
      id: 'overhear-identity',
      from: "Adapted from Overhear's ID check",
      text: '// verified before anything got booked?\nconst identityOk = !!firstVerify &&\n  mutations.every((m) => firstVerify.ts < m.ts);',
    },
    {
      // opencodeintel: backend/services/search_v2/hybrid_searcher.py, _rrf_fusion
      id: 'oci-rrf',
      from: "Adapted from OpenCodeIntel's rank fusion",
      text: '# reciprocal rank fusion, keyword pass\nfor rank, c in enumerate(by_bm25):\n    c.fused_score += bm25_weight / (k + rank + 1)',
    },
    {
      // this site: src/lib/conciergeContext.ts, clampMessages
      id: 'site-clamp',
      from: "Adapted from this site's AI chat",
      text: "// a thread has to open with a user turn\nwhile (start < sliced.length &&\n  sliced[start].role !== 'user') start += 1;",
    },
    {
      // writing: "My LLM judge missed a skipped ID check"
      id: 'writing-tool-log',
      from: 'From my writing',
      text: '// If a fact lives in your tool log,\n// check it in code.',
    },
  ],
  prose: [
    { id: 'opinion-llm', from: 'One of my opinions', text: "If code can check it, don't ask an LLM." },
    { id: 'opinion-tokens', from: 'One of my opinions', text: "You're paying for tokens the model isn't reading." },
    { id: 'opinion-moat', from: 'One of my opinions', text: 'Scale was never the moat.' },
    { id: 'opinion-rerankers', from: 'One of my opinions', text: 'Some rerankers make code search worse.' },
  ],
};
