const REQUEST_BLOCK_RE = /<(think|thinking|Thoughts)>[\s\S]*?<\/\1>\s*/g;
const REQUEST_TAG_RE = /<\/?(think|thinking|Thoughts)>/g;

const DISPLAY_BLOCK_RE = /<think(?:ing)?>([\s\S]*?)<\/think(?:ing)?>/gi;
const DISPLAY_OPEN_RE = /<think(?:ing)?>/i;

export function stripThinkBlocks(text: string): string {
  return text.replace(REQUEST_BLOCK_RE, "");
}

export function unwrapThinkTags(text: string): string {
  return text.replace(REQUEST_TAG_RE, "");
}

// A tag inside a code fence is text the model quoted, and cutting there hid the
// rest of a rewritten prompt.
function openOutsideFence(text: string): number {
  const re = new RegExp(DISPLAY_OPEN_RE.source, "gi");
  for (const m of text.matchAll(re)) {
    const fences = text.slice(0, m.index).match(/^\s*(```|~~~)/gm)?.length ?? 0;
    if (fences % 2 === 0) return m.index;
  }
  return -1;
}

export function stripThinkForDisplay(text: string): string {
  const stripped = text.replace(DISPLAY_BLOCK_RE, "");
  const openIdx = openOutsideFence(stripped);
  return openIdx === -1 ? stripped : stripped.slice(0, openIdx);
}
