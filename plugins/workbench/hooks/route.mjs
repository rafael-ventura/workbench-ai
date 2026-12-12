// UserPromptSubmit hook: when a prompt asks to build or fix something and names no skill,
// add one line of context pointing to the develop flow. It never blocks and costs a few tokens.

import { addContext, readEvent } from './lib/event.mjs';

// English and Portuguese, since prompts come in both.
const BUILD_OR_FIX = /\b(build|implement|add|create|fix|refactor|change|update|remove|migrate|implementa\w*|cri[ae]r?|adiciona\w*|corrig\w*|conserta\w*|arruma\w*|ajusta\w*|refatora\w*|mud[ae]\w*|altera\w*|remov[ae]\w*|migra\w*)\b/i;
const NAMES_A_FLOW = /\/[\w-]+(:[\w-]+)?|\b(spec|plan mode|modo de plano)\b/i;

const event = await readEvent();
const prompt = String(event?.prompt ?? '').trim();

if (prompt.length >= 15 && !prompt.startsWith('/') && BUILD_OR_FIX.test(prompt) && !NAMES_A_FLOW.test(prompt)) {
  addContext(
    'UserPromptSubmit',
    'workbench: if this asks for a code change, follow the develop skill: size it first (small: change, test and prove it; medium: plan mode; large: /workbench:spec). Skip this for questions and non-code tasks.',
  );
}
process.exit(0);
