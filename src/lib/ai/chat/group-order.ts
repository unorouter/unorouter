import { wholeWordRegex } from "@/lib/utils/base";
import { seededRand } from "./calc";

type GroupMember = {
  id: string;
  name: string;
  talkness: number | null;
  orderIndex: number;
};

// Where any word of the name first appears, -1 when none does.
function mentionIndex(name: string, text: string): number {
  const hits = name
    .split(/[\s·・]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu, ""))
    .filter(Boolean)
    .map((w) => text.search(wholeWordRegex(w)))
    .filter((i) => i >= 0);
  return hits.length > 0 ? Math.min(...hits) : -1;
}

export function groupOrder(
  members: GroupMember[],
  lastUserText: string,
  opts: { orderByOrder?: boolean; lastSpeakerId?: string | null } = {},
): GroupMember[] {
  if (members.length === 0) return [];

  if (opts.orderByOrder) {
    return [...members].sort((a, b) => a.orderIndex - b.orderIndex);
  }

  const order: GroupMember[] = [];
  const taken = new Set<string>();

  const mentioned = members
    .map((m) => ({ member: m, at: mentionIndex(m.name, lastUserText) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at);
  for (const x of mentioned) {
    order.push(x.member);
    taken.add(x.member.id);
  }

  for (const m of members) {
    if (taken.has(m.id)) continue;
    if (seededRand(`${m.id}:${lastUserText}`) <= (m.talkness ?? 0.5)) {
      order.push(m);
      taken.add(m.id);
    }
  }

  if (order.length === 0) order.push(members[0]);

  const filtered = order.filter((m) => m.id !== opts.lastSpeakerId);
  return filtered.length > 0 ? filtered : order;
}
