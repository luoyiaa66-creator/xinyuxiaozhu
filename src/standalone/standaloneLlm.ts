import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { CharacterGender, ImageAttachment } from '../types';

export interface StandaloneRuntimeConfig {
  llm_base_url: string;
  llm_api_key: string;
  llm_model: string;
  llm_vision_enabled: boolean;
  llm_vision_model: string;
  llm_temperature: number;
  llm_max_tokens: number;
  tts_provider: 'browser';
  tts_speed: number;
  female_name: string;
  male_name: string;
  updated_at: string;
}

export function isAnthropicEndpoint(baseUrl: string): boolean {
  return (baseUrl || '').trim().toLowerCase().includes('anthropic');
}

export function modelSupportsNativeVision(modelName: string): boolean {
  const m = (modelName || '').trim().toLowerCase();
  return [
    '-vl',
    'vl-',
    'vision',
    'omni',
    'gpt-4o',
    'gpt-4.1',
    'gemini',
    'claude-3',
    'claude-4',
    'qvq',
  ].some((kw) => m.includes(kw));
}

function buildAnthropicMessagesUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (clean.endsWith('/messages')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/messages`;
  return `${clean}/v1/messages`;
}

export function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const text = (rawText || '').trim();
  if (!text) return null;

  if (text.includes('```')) {
    for (const block of text.split('```')) {
      let candidate = block.trim();
      if (candidate.toLowerCase().startsWith('json')) {
        candidate = candidate.slice(4).trim();
      }
      if (candidate.startsWith('{') && candidate.endsWith('}')) {
        try {
          const obj = JSON.parse(candidate);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
        } catch {
          // continue
        }
      }
    }
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1));
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
    } catch {
      return null;
    }
  }
  return null;
}

interface HttpJsonResult {
  status: number;
  data: unknown;
  rawText: string;
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener('abort', onAbort);
        reject(e);
      }
    );
  });
}

async function nativeOrFetchJson(opts: {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<HttpJsonResult> {
  const method = opts.method || 'GET';
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (Capacitor.isNativePlatform()) {
    const reqPromise = CapacitorHttp.request({
      url: opts.url,
      disableRedirects: true,
      method,
      headers,
      data: opts.body,
      connectTimeout: 25000,
      readTimeout: opts.timeoutMs ?? 65000,
    }).then((res) => {
      let parsed: unknown = res.data;
      let rawText = '';
      if (typeof res.data === 'string') {
        rawText = res.data;
        try {
          parsed = JSON.parse(res.data);
        } catch {
          parsed = res.data;
        }
      } else {
        rawText = JSON.stringify(res.data ?? '');
      }
      return { status: res.status, data: parsed, rawText };
    });
    return raceWithAbort(reqPromise, opts.signal);
  }

  const res = await fetch(opts.url, {
    method,
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });
  const rawText = await res.text();
  let parsed: unknown = rawText;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // keep raw string
  }
  return { status: res.status, data: parsed, rawText };
}

function convertMessagesToAnthropic(
  messages: { role: string; content: unknown }[]
): { system: string; messages: { role: 'user' | 'assistant'; content: unknown[] }[] } {
  const systemParts: string[] = [];
  const converted: { role: 'user' | 'assistant'; content: unknown[] }[] = [];

  for (const msg of messages) {
    const role = msg.role || 'user';
    const content = msg.content;
    if (role === 'system') {
      if (typeof content === 'string' && content.trim()) systemParts.push(content.trim());
      continue;
    }

    const anthRole: 'user' | 'assistant' = role === 'assistant' ? 'assistant' : 'user';
    const blocks: unknown[] = [];

    if (typeof content === 'string') {
      if (content.trim()) blocks.push({ type: 'text', text: content });
    } else if (Array.isArray(content)) {
      for (const part of content) {
        if (!part || typeof part !== 'object') continue;
        const p = part as Record<string, unknown>;
        if (p.type === 'text' && p.text) {
          blocks.push({ type: 'text', text: String(p.text) });
        } else if (p.type === 'image_url') {
          const url = String(((p.image_url as Record<string, unknown>) || {}).url || '');
          if (url.startsWith('data:') && url.includes(';base64,')) {
            const [header, b64] = url.split(';base64,', 2);
            const mediaType = header.replace('data:', '').trim() || 'image/png';
            blocks.push({
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: b64 },
            });
          }
        }
      }
    }

    if (!blocks.length) continue;
    if (converted.length > 0 && converted[converted.length - 1].role === anthRole) {
      converted[converted.length - 1].content.push(...blocks);
    } else {
      converted.push({ role: anthRole, content: blocks });
    }
  }

  if (!converted.length) {
    converted.push({ role: 'user', content: [{ type: 'text', text: '你好' }] });
  } else if (converted[0].role !== 'user') {
    converted.unshift({ role: 'user', content: [{ type: 'text', text: '开始对话' }] });
  }
  return { system: systemParts.join('\n\n'), messages: converted };
}

export async function callDirectLLM(
  cfg: StandaloneRuntimeConfig,
  messages: { role: string; content: unknown }[],
  opts: {
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {}
): Promise<{ text: string | null; demo: boolean; error?: string; elapsedMs?: number }> {
  const apiKey = (opts.apiKey !== undefined ? opts.apiKey : cfg.llm_api_key).trim();
  if (!apiKey) {
    return { text: null, demo: true, error: '尚未填写 API Key' };
  }
  const baseUrl = (opts.baseUrl || cfg.llm_base_url).trim().replace(/\/+$/, '');
  const model = (opts.model || cfg.llm_model).trim();
  const temp = opts.temperature ?? cfg.llm_temperature ?? 0.7;
  const maxTokens = opts.maxTokens ?? cfg.llm_max_tokens ?? 1800;

  const started = Date.now();
  const redact = (text: string) => text.split(apiKey).join('[已隐藏密钥]');
  try {
    if (isAnthropicEndpoint(baseUrl)) {
      const url = buildAnthropicMessagesUrl(baseUrl);
      const { system, messages: anthMsgs } = convertMessagesToAnthropic(messages);
      const payload: Record<string, unknown> = {
        model,
        max_tokens: maxTokens,
        messages: anthMsgs,
        temperature: Math.min(1, Math.max(0, temp)),
      };
      if (system) payload.system = system;

      const res = await nativeOrFetchJson({
        url,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          Authorization: `Bearer ${apiKey}`,
          'anthropic-version': '2023-06-01',
        },
        body: payload,
        timeoutMs: opts.timeoutMs ?? 65000,
        signal: opts.signal,
      });

      if (res.status < 200 || res.status >= 300) {
        throw new Error(`HTTP ${res.status}`);
      }
      const dataObj = (res.data || {}) as { content?: { type?: string; text?: string }[] };
      const chunks = (dataObj.content || [])
        .filter((b) => b && b.type === 'text')
        .map((b) => typeof b.text === 'string' ? b.text : '');
      return { text: redact(chunks.join('\n').trim()), demo: false, elapsedMs: Date.now() - started };
    }

    const url = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;
    const res = await nativeOrFetchJson({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: {
        model,
        messages,
        temperature: temp,
        max_tokens: maxTokens,
      },
      timeoutMs: opts.timeoutMs ?? 65000,
      signal: opts.signal,
    });

    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`);
    }
    const dataObj = (res.data || {}) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = (dataObj.choices?.[0]?.message?.content || '').trim();
    return { text: redact(text), demo: false, elapsedMs: Date.now() - started };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return {
      text: null,
      demo: true,
      error: err instanceof Error && /^HTTP \d{3}$/.test(err.message) ? err.message : '连接失败，请检查网络、接口地址及跨域权限',
      elapsedMs: Date.now() - started,
    };
  }
}

export async function analyzeImagesDirect(
  cfg: StandaloneRuntimeConfig,
  images: ImageAttachment[],
  userHint = '',
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  image_type?: string;
  description?: string;
  visible_chat_text?: string;
  error?: string;
}> {
  if (!cfg.llm_api_key.trim() || !cfg.llm_vision_enabled) {
    return { ok: false, error: '未开启视觉看图或未配置 API Key' };
  }
  const visionModel = (
    modelSupportsNativeVision(cfg.llm_model)
      ? cfg.llm_model
      : cfg.llm_vision_model || cfg.llm_model
  ).trim();

  const prompt =
    '请仔细观察用户上传的图片，用简洁准确的中文输出 JSON：\n' +
    '{"image_type":"life_photo | chat_screenshot | meme_or_other",' +
    '"description":"如实详细描述画面主体、细节、氛围或情绪（例如宠物外观颜色动作、场景物品等）",' +
    '"visible_chat_text":"仅当为聊天记录截图时，按从上到下顺序忠实摘录可见对话原文并标注左侧/右侧气泡；非聊天截图请留空字符串"}\n' +
    '严禁编造画面里不存在的内容。' +
    (userHint ? `\n用户附言：${userHint}` : '');

  const parts: Record<string, unknown>[] = [{ type: 'text', text: prompt }];
  for (const img of images.slice(0, 4)) {
    const b64 = img.data_base64 || '';
    const mime = img.mime_type || 'image/png';
    const url = b64.startsWith('data:') ? b64 : `data:${mime};base64,${b64}`;
    parts.push({ type: 'image_url', image_url: { url } });
  }

  const res = await callDirectLLM(cfg, [{ role: 'user', content: parts }], {
    model: visionModel,
    temperature: 0.2,
    maxTokens: 700,
    timeoutMs: 38000,
    signal,
  });

  if (!res.text) return { ok: false, error: res.error || '视觉模型无返回' };
  const parsed = extractJsonObject(res.text);
  if (parsed && parsed.description) {
    return {
      ok: true,
      image_type: String(parsed.image_type || 'life_photo'),
      description: String(parsed.description || '').trim(),
      visible_chat_text: String(parsed.visible_chat_text || '').trim(),
    };
  }
  return {
    ok: true,
    image_type: res.text.includes('气泡') && res.text.includes('聊天') ? 'chat_screenshot' : 'life_photo',
    description: res.text.slice(0, 600),
    visible_chat_text: '',
  };
}
