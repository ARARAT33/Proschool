import { handleMcpRequest } from './mcp-worker';

export default {
  async fetch(request: Request): Promise<Response> {
    return handleMcpRequest(request);
  },
};
