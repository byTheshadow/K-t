import { readAiEndpoint, type AiEndpointSetting } from '../../data/settingsRepository';

const PRIMARY_KEY = 'ai.text.primary';
const BACKUP_KEY = 'ai.text.backup';

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type TextCompletionOptions = {
  messages: ChatMessage[];
  temperature?: number;
  signal?: AbortSignal;
};

export type TextCompletionResult = {
  content: string;
  endpointLabel: '主 API' | '备用 API';
  modelId: string;
};

function isConfigured(endpoint: AiEndpointSetting): boolean {
  return Boolean(endpoint.baseUrl.trim() && endpoint.modelId.trim());
}

function completionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  return `${trimmed}/chat/completions`;
}

function extractMessageContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const record = payload as {
    choices?: Array<{
      message?: { content?: string | Array<{ type?: string; text?: string }> };
      text?: string;
    }>;
    output_text?: string;
  };
  const first = record.choices?.[0];
  const raw = first?.message?.content ?? first?.text ?? record.output_text ?? '';
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

async function invokeEndpoint(
  endpoint: AiEndpointSetting,
  label: '主 API' | '备用 API',
  options: TextCompletionOptions,
): Promise<TextCompletionResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (endpoint.apiKey.trim()) {
    headers.Authorization = `Bearer ${endpoint.apiKey.trim()}`;
  }

  const response = await fetch(completionsUrl(endpoint.baseUrl), {
    method: 'POST',
    headers,
    signal: options.signal,
    body: JSON.stringify({
      model: endpoint.modelId.trim(),
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
    }),
  });

  if (!response.ok) {
    let detail = '';
    try {
      const text = await response.text();
      detail = text.slice(0, 180).trim();
    } catch {
      detail = '';
    }
    throw new Error(`${label}请求失败（HTTP ${response.status}）${detail ? `：${detail}` : ''}`);
  }

  const payload = (await response.json()) as unknown;
  const content = extractMessageContent(payload);
  if (!content) {
    throw new Error(`${label}返回了空内容。`);
  }

  return { content, endpointLabel: label, modelId: endpoint.modelId.trim() };
}

/**
 * 薄模型请求层：优先调用设置中的主 API，失败时自动尝试备用 API。
 * 仅发送完成本次请求所需的 messages，不持有业务状态。
 */
export async function requestTextCompletion(options: TextCompletionOptions): Promise<TextCompletionResult> {
  const [primary, backup] = await Promise.all([readAiEndpoint(PRIMARY_KEY), readAiEndpoint(BACKUP_KEY)]);

  const candidates: Array<{ label: '主 API' | '备用 API'; endpoint: AiEndpointSetting }> = [];
  if (isConfigured(primary)) candidates.push({ label: '主 API', endpoint: primary });
  if (isConfigured(backup)) candidates.push({ label: '备用 API', endpoint: backup });

  if (candidates.length === 0) {
    throw new Error('尚未配置可用的 AI 接口或模型。请先前往设置页填写 API Base URL、密钥并获取模型。');
  }

  const errors: string[] = [];
  for (const candidate of candidates) {
    try {
      return await invokeEndpoint(candidate.endpoint, candidate.label, options);
    } catch (error) {
      if (options.signal?.aborted) {
        throw new Error('已取消本次 API 调用。');
      }
      errors.push(error instanceof Error ? error.message : `${candidate.label}调用失败`);
    }
  }

  throw new Error(errors.join('；'));
}
