import { market } from "./market.js";

// Server-sent events: one long-lived connection per open tab. Every client gets
// price ticks; a user's own tabs also get their account updates and notices.

const clients = new Map(); // userId -> Set of responses

const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

const forUser = (userId, event, data) => {
  for (const res of clients.get(userId) ?? []) send(res, event, data);
};

market.onTick(() => {
  const prices = { ...market.latest(), t: Date.now() };
  for (const set of clients.values()) for (const res of set) send(res, "prices", prices);
});

export const stream = {
  /** Express handler: keeps the response open and registers it for the signed-in user. */
  connect(req, res) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 3000\n\n");

    const userId = req.user.id;
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(res);

    // A comment line every 25s keeps proxies from closing an idle connection.
    const keepAlive = setInterval(() => res.write(": ping\n\n"), 25_000);
    req.on("close", () => {
      clearInterval(keepAlive);
      clients.get(userId)?.delete(res);
      if (clients.get(userId)?.size === 0) clients.delete(userId);
    });
  },

  account: (userId, acc) => forUser(userId, "account", acc),
  notice: (userId, message, kind = "success") => forUser(userId, "notice", { message, kind }),

  /** Ends a user's streams, e.g. after they sign out or delete their account. */
  disconnect(userId) {
    for (const res of clients.get(userId) ?? []) res.end();
    clients.delete(userId);
  },
};
