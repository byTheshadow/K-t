export type McpToolHandler = {
  id: string;
  title: string;
  needsAuth: boolean;
};

const tools = new Map<string, McpToolHandler>();

export function registerMcpTool(tool: McpToolHandler) {
  tools.set(tool.id, tool);
}

export function listMcpTools() {
  return [...tools.values()];
}
