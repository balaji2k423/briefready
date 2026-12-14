import { applyReply, type Analysis, type Item } from "./analyse";

export type ReplyHistoryEntry = { id: string; text: string; createdAt: string; items: Item[]; conflicts: string[]; resolutions?: Record<string, "accept" | "keep"> };

export function replyEvidence(analysis: Analysis, text: string): Item[] {
  const unanswered = {
    ...analysis,
    items: analysis.items.map((item) => ({ ...item, status: "missing" as const, quote: "", start: -1, end: -1, source: "request" as const })),
  };
  return applyReply(unanswered, text).filter((item) => item.status === "confirmed" && item.source === "reply");
}

export function applyReplyHistory(analysis: Analysis, history: ReplyHistoryEntry[]): Item[] {
  return history.reduce((items, entry) => {
    const resetForAcceptedConflicts = items.map((item) => {
      if (!entry.conflicts.includes(item.id) || entry.resolutions?.[item.id] !== "accept") return item;
      return { ...item, status: "missing" as const, quote: "", start: -1, end: -1, source: "request" as const };
    });
    const updated = applyReply({ ...analysis, items: resetForAcceptedConflicts }, entry.text);
    return items.map((item) => entry.conflicts.includes(item.id) && entry.resolutions?.[item.id] !== "accept"
      ? item
      : updated.find((candidate) => candidate.id === item.id) ?? item);
  }, analysis.items);
}

export function findReplyConflicts(analysis: Analysis, history: ReplyHistoryEntry[], next: Item[]): string[] {
  const previous = applyReplyHistory(analysis, history);
  return [...new Set(next.filter((item) => previous.some((old) => old.id === item.id && old.status === "confirmed" && old.quote.toLowerCase() !== item.quote.toLowerCase())).map((item) => item.id))];
}
