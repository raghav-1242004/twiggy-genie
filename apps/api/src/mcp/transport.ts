// Streamable HTTP endpoint at POST /mcp. STATELESS mode: each request gets a fresh server + transport
// (sessionIdGenerator undefined), so nothing lives in memory between calls. That is what makes it safe on
// free hosting that restarts or sleeps. Auth is a Bearer JWT, checked before any MCP message is read.
import type { Express } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { requireAuth } from '../auth.js';
import { buildMcpServer } from './server.js';

export function mountMcp(app: Express) {
  app.post('/mcp', requireAuth, async (req, res) => {
    const server = buildMcpServer(req.user!.id);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => { transport.close(); server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (e) {
      console.error('mcp error', e);
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
    }
  });
  // Stateless servers have no SSE stream to offer and no session to delete.
  const notAllowed = (_: any, res: any) => res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed (stateless server, use POST)' }, id: null });
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);
}
