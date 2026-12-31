/* Turns a flat list of messages into WhatsApp-style conversations. Pure, so it can be tested on its own. */

// System notes ("GIC Assist", "GIC Support") have no sender; they get their own read-only chat.
export const chatKey = (m, me) => {
  const from = m.from ? String(m.from._id || m.from) : null;
  if (from === me) return String(m.to?._id || m.to);
  return from || `sys:${m.fromLabel || "GIC"}`;
};

// `messages` must be newest first. Returns chats newest first, each with its messages oldest first.
export function groupChats(messages, me) {
  const chats = new Map();
  for (const m of messages) {
    const key = chatKey(m, me);
    const mine = !!m.from && String(m.from._id || m.from) === me;
    if (!chats.has(key)) chats.set(key, { key, name: null, system: key.startsWith("sys:"), unread: 0, messages: [] });
    const c = chats.get(key);
    c.name ||= mine ? m.to?.name : m.fromLabel || m.from?.name;
    if (!mine && !m.read) c.unread += 1;
    c.messages.unshift({ id: String(m._id), body: m.body, createdAt: m.createdAt, read: m.read, mine, file: m.attachment?.fileName ? { name: m.attachment.fileName, size: m.attachment.size } : null });
  }
  return [...chats.values()].map((c) => ({ ...c, name: c.name || "GIC" }));
}
