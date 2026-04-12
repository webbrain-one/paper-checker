/**
 * Deepseek LLM API 客户端
 * 用于 AIGC 深度检测和语义级改写
 */

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';

interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export async function callLLM(
  messages: LLMMessage[],
  options: LLMOptions = {}
): Promise<string> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY 未配置');
  }

  const {
    temperature = 0.7,
    maxTokens = 4096,
    model = 'deepseek-chat',
  } = options;

  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: false,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Deepseek API 错误 (${response.status}): ${err}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content || '';
}

/**
 * 带超时和重试的调用
 */
export async function callLLMWithRetry(
  messages: LLMMessage[],
  options: LLMOptions = {},
  retries = 2
): Promise<string> {
  let lastError: Error | null = null;

  for (let i = 0; i <= retries; i++) {
    try {
      return await callLLM(messages, options);
    } catch (error: any) {
      lastError = error;
      if (i < retries) {
        // 指数退避
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
    }
  }

  throw lastError;
}
