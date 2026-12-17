export function protocolError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

export async function serveRequests(lines, handle, send) {
  for await (const line of lines) {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      send(protocolError(null, -32700, 'Parse error'));
      continue;
    }

    if (!message || typeof message !== 'object') {
      send(protocolError(null, -32600, 'Invalid request'));
      continue;
    }

    let reply;
    try {
      reply = await handle(message);
    } catch {
      if (message.id !== undefined) reply = protocolError(message.id, -32603, 'Internal error');
    }
    if (reply) send(reply);
  }
}
