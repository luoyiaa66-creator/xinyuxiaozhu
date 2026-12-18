import { callDirectLLM, type StandaloneRuntimeConfig } from './standalone/standaloneLlm';

let session: StandaloneRuntimeConfig | undefined;

export function activeConfig() {
  if (!session) throw new Error('请先连接模型');
  return session;
}

export function disconnect() {
  session = undefined;
}

export async function connect(base: string, model: string, key: string) {
  disconnect();
  let url: URL;
  try { url = new URL(base.trim()); } catch { throw new Error('请填写完整的 HTTPS 接口地址'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('请使用 HTTPS 地址，地址中不能包含账号、密码、查询参数或片段');
  }
  if (!model.trim() || !key.trim() || /\s/.test(key.trim())) throw new Error('请检查模型 ID 和 API Key');
  const config: StandaloneRuntimeConfig = {
    llm_base_url: url.href.replace(/\/+$/, ''),
    llm_api_key: key.trim(),
    llm_model: model.trim(),
    llm_vision_enabled: true,
    llm_vision_model: model.trim(),
    llm_temperature: 0.7,
    llm_max_tokens: 1800,
    tts_provider: 'browser',
    tts_speed: 1.1,
    female_name: '小暖',
    male_name: '小屿',
    updated_at: new Date().toISOString(),
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const result = await callDirectLLM(config, [{ role: 'user', content: '请只回复 OK' }],
      { maxTokens: 128, timeoutMs: 30000, signal: controller.signal });
    if (result.demo || !result.text?.trim()) {
      const help: Record<string, string> = {
        'HTTP 401': '密钥无效，请检查 API Key（401）',
        'HTTP 403': '当前密钥没有调用权限（403）',
        'HTTP 404': '请检查接口路径和模型 ID（404）',
        'HTTP 429': '请求过多或额度不足，请稍后再试（429）',
      };
      throw new Error(help[result.error ?? ''] || result.error || '模型没有返回有效文本，请检查接口格式或换用非推理聊天模型');
    }
    session = config;
  } catch (e) {
    if (controller.signal.aborted) throw new Error('连接超时，请检查网络后重试');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
