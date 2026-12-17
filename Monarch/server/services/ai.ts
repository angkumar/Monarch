export interface AiConfig {
  enabled: boolean;
  key: string;
  baseUrl: string;
  model: string;
}

export function aiConfig(): AiConfig {
  const key = (process.env.AI_API_KEY ?? '').trim();
  return {
    enabled: key.length > 0,
    key,
    baseUrl: (process.env.AI_BASE_URL ?? 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL ?? 'llama-3.3-70b-versatile',
  };
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function aiChat(
  messages: ChatMessage[],
  options: { json?: boolean; maxTokens?: number; timeoutMs?: number } = {},
): Promise<string | null> {
  const config = aiConfig();
  if (!config.enabled) return null;

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0,
        max_tokens: options.maxTokens ?? 900,
        ...(options.json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
    if (!response.ok) {
      console.warn(`AI request failed with status ${response.status}`);
      return null;
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim().length > 0 ? content : null;
  } catch (error) {
    console.warn('AI request failed', error instanceof Error ? error.message : error);
    return null;
  }
}
