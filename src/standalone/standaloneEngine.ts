import { activeConfig } from '../connection';
import {
  BundledDoc,
  detectCrisis,
  getKnowledgeCatalogData,
  getKnowledgeDocData,
  PERSONA_PRESETS,
  PERSONA_PRESET_LIST,
  routeKnowledge,
  SKILL_KERNEL,
} from './standaloneKnowledge';
import {
  analyzeImagesDirect,
  callDirectLLM,
  extractJsonObject,
  modelSupportsNativeVision,
  StandaloneRuntimeConfig,
} from './standaloneLlm';
import {
  extractDisplayAndStickers,
  resolveStickerByToken,
  sanitizeForSpeech,
  splitSpeechChunks,
} from '../utils/stickerAndSpeech';
import type {
  ActionClosure,
  BootstrapResponse,
  CharacterEmotion,
  CharacterGender,
  ChatReplyResponse,
  CrisisAlert,
  DailyMemoryItem,
  DuoInteractResponse,
  DuoTranscriptEntry,
  FactBreakdown,
  ImageAttachment,
  MemoryItem,
  MemoryNotice,
  MemoryStatus,
  RelationshipObject,
  ReplyMode,
  ScriptOption,
  SessionItem,
  SpeakerMapping,
  StickerItem,
  StructuredCounselingCards,
} from '../types';

// ==================== Storage Keys ====================
const KEY_SESSIONS = 'xy_open_sessions_v1';
const KEY_MESSAGES = 'xy_open_messages_v1';
const KEY_DAILY_MEM = 'xy_open_daily_mem_v1';
const KEY_ARCHIVE = 'xy_open_archive_v1';

const KEEP_RECENT_VERBATIM = 6;
const COMPRESS_TRIGGER_MESSAGES = 10;
const COMPRESS_TRIGGER_CHARS = 3200;

// ==================== Internal Stored Types ====================
interface StoredSession extends SessionItem {
  compressed_summary: string;
}

interface StoredMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  meta: Record<string, unknown>;
  created_at: string;
  local_date: string;
  compressed: boolean;
}

interface DailyMemEntry {
  time: string;
  session_title: string;
  character_name: string;
  emotion: string;
  message_id: string;
  user_text: string;
  assistant_summary: string;
}

interface UserArchiveState {
  consent_enabled: boolean;
  consent_at: string | null;
  paused: boolean;
  items: MemoryItem[];
  undo_stack: { op_id: string; snapshot: MemoryItem[] }[];
}
// ==================== Helpers ====================
function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function localDateStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localTimeStr(d = new Date()): string {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function formatDateLabel(dateStr: string): string {
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  return `${Number(m[2])}月${Number(m[3])}日`;
}

function uidHex(len = 12): string {
  const chars = 'abcdef0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // quota guard
  }
}

const workspace = { user_id: 'local', username: 'local' };

function getAllSessions(): StoredSession[] {
  return readJson<StoredSession[]>(KEY_SESSIONS, []);
}

function saveAllSessions(list: StoredSession[]): void {
  writeJson(KEY_SESSIONS, list);
}

function getAllMessages(): StoredMessage[] {
  return readJson<StoredMessage[]>(KEY_MESSAGES, []);
}

function saveAllMessages(list: StoredMessage[]): void {
  writeJson(KEY_MESSAGES, list);
}

function ensureDefaultSessions(userId: string): StoredSession[] {
  const all = getAllSessions();
  const mine = all.filter((s) => s.user_id === userId);
  if (mine.length > 0) return mine;

  const cfg = activeConfig();
  const now = nowIso();
  const defaults: StoredSession[] = [
    {
      session_id: `sess_${uidHex(10)}`,
      user_id: userId,
      title: `${cfg.female_name} · 温柔治愈树洞`,
      subject_id: 'obj-a',
      character_gender: 'female',
      persona_key: 'warm_healing',
      persona_label: PERSONA_PRESETS.warm_healing.label,
      custom_persona: '',
      started_at: now,
      last_active_at: now,
      active_seconds: 0,
      turn_count: 0,
      last_preview: '',
      compressed_summary: '',
    },
    {
      session_id: `sess_${uidHex(10)}`,
      user_id: userId,
      title: `${cfg.male_name} · 清醒理性军师`,
      subject_id: 'obj-a',
      character_gender: 'male',
      persona_key: 'rational_mentor',
      persona_label: PERSONA_PRESETS.rational_mentor.label,
      custom_persona: '',
      started_at: now,
      last_active_at: now,
      active_seconds: 0,
      turn_count: 0,
      last_preview: '',
      compressed_summary: '',
    },
  ];
  saveAllSessions([...defaults, ...all]);
  return defaults;
}

function toPublicSession(s: StoredSession, messages: StoredMessage[]): SessionItem {
  const preset = PERSONA_PRESETS[s.persona_key] || PERSONA_PRESETS.warm_healing;
  const lastMsg = [...messages]
    .filter((m) => m.session_id === s.session_id && m.user_id === s.user_id)
    .pop();
  return {
    session_id: s.session_id,
    user_id: s.user_id,
    title: s.title,
    subject_id: s.subject_id,
    character_gender: s.character_gender,
    persona_key: s.persona_key,
    persona_label: preset.label,
    custom_persona: s.custom_persona,
    started_at: s.started_at,
    last_active_at: s.last_active_at,
    active_seconds: s.active_seconds,
    turn_count: s.turn_count,
    last_preview: lastMsg ? lastMsg.content.replace(/\n/g, ' ').slice(0, 48) : s.last_preview || '',
  };
}

// ==================== Date-Partitioned Daily Memory (Local Phone Only) ====================
type DailyMemStore = Record<string, Record<string, DailyMemEntry[]>>; // username -> YYYY-MM-DD -> entries

function getDailyMemStore(): DailyMemStore {
  return readJson<DailyMemStore>(KEY_DAILY_MEM, {});
}

function saveDailyMemStore(store: DailyMemStore): void {
  writeJson(KEY_DAILY_MEM, store);
}

function renderDailyMarkdown(username: string, dateStr: string, entries: DailyMemEntry[]): string {
  const label = formatDateLabel(dateStr);
  const header =
    `# ${dateStr}（${label}）情感陪伴记忆文档 [手机端独立存储]\n\n` +
    `- 本机空间：${username}\n` +
    `- 存储设备：手机端本地独立记忆（不与电脑端共享）\n` +
    `- 归档说明：本文件独立保存当天对话记忆；清理此日记忆后，模型将不再回忆当天内容。\n`;
  const blocks = entries.map(
    (e) =>
      `\n### ${e.time} · ${e.session_title}（${e.character_name} · ${e.emotion}） [id:${e.message_id}]\n` +
      `- **用户说**：${e.user_text.replace(/\n/g, ' ').slice(0, 320)}\n` +
      `- **${e.character_name}回应要点**：${e.assistant_summary.replace(/\n/g, ' ').slice(0, 320)}\n`
  );
  return header + blocks.join('');
}

function appendDailyMemory(
  username: string,
  entry: DailyMemEntry,
  dateStr = localDateStr()
): void {
  const store = getDailyMemStore();
  if (!store[username]) store[username] = {};
  if (!store[username][dateStr]) store[username][dateStr] = [];
  store[username][dateStr].push(entry);
  saveDailyMemStore(store);
}

function listUserDailyMemory(username: string): DailyMemoryItem[] {
  const store = getDailyMemStore();
  const userDays = store[username] || {};
  return Object.keys(userDays)
    .sort((a, b) => b.localeCompare(a))
    .map((dateStr) => {
      const entries = userDays[dateStr] || [];
      const md = renderDailyMarkdown(username, dateStr, entries);
      const last = entries[entries.length - 1];
      return {
        date: dateStr,
        label: formatDateLabel(dateStr),
        filename: `${dateStr}.md`,
        rel_path: `memory/${username}/mobile/${dateStr}.md`,
        entries: entries.length,
        char_count: md.length,
        preview: last ? `${last.user_text.slice(0, 60)}` : '',
      };
    });
}

function buildRecentDailyMemoryContext(username: string, maxDays = 5, maxChars = 2200): string {
  const store = getDailyMemStore();
  const userDays = store[username] || {};
  const dates = Object.keys(userDays).sort((a, b) => b.localeCompare(a)).slice(0, maxDays);
  const parts: string[] = [];
  let total = 0;
  for (const d of dates) {
    const entries = userDays[d] || [];
    if (!entries.length) continue;
    const lines = entries
      .slice(-8)
      .map(
        (e) =>
          `[${e.time} ${e.session_title}] 用户: ${e.user_text.slice(0, 120)} | ${e.character_name}: ${e.assistant_summary.slice(0, 120)}`
      );
    const block = `### ${d}（${formatDateLabel(d)}）\n${lines.join('\n')}`;
    if (total + block.length > maxChars && parts.length > 0) break;
    parts.push(block);
    total += block.length;
  }
  return parts.join('\n\n');
}

// ==================== Relationship Archive Store ====================
type ArchiveStoreMap = Record<string, UserArchiveState>;

function getUserArchive(userId: string): UserArchiveState {
  const all = readJson<ArchiveStoreMap>(KEY_ARCHIVE, {});
  return (
    all[userId] || {
      consent_enabled: false,
      consent_at: null,
      paused: false,
      items: [],
      undo_stack: [],
    }
  );
}

function saveUserArchive(userId: string, state: UserArchiveState): void {
  const all = readJson<ArchiveStoreMap>(KEY_ARCHIVE, {});
  all[userId] = state;
  writeJson(KEY_ARCHIVE, all);
}

function buildArchiveStatus(state: UserArchiveState): MemoryStatus {
  return {
    exists: state.items.length > 0 || state.consent_enabled,
    consent_enabled: state.consent_enabled,
    consent_at: state.consent_at,
    paused: state.paused,
    policy_version: '1',
    memory_count: state.items.length,
    undo_count: state.undo_stack.length,
  };
}

function deriveObjects(items: MemoryItem[]): RelationshipObject[] {
  const map = new Map<string, RelationshipObject>();
  for (const it of items) {
    if (it.subject_id && it.subject_id !== 'user') {
      if (!map.has(it.subject_id)) {
        map.set(it.subject_id, {
          subject_id: it.subject_id,
          display_label: it.subject_id === 'obj-a' ? '对象A' : it.subject_id,
          fields: {},
          events_count: 0,
        });
      }
      const obj = map.get(it.subject_id)!;
      if (it.field === 'label' || it.field === 'display_label') {
        obj.display_label = it.value;
      } else if (it.scope === 'event') {
        obj.events_count = (obj.events_count || 0) + 1;
      } else {
        obj.fields[it.field] = it.value;
      }
    }
  }
  if (map.size === 0) {
    map.set('obj-a', { subject_id: 'obj-a', display_label: '对象A', fields: {}, events_count: 0 });
  }
  return Array.from(map.values());
}

function applyArchiveDeltas(
  userId: string,
  deltas: Record<string, unknown>[],
  forceEvenIfNotConsented = false
): { op_ids: string[]; summaries: string[] } {
  const state = getUserArchive(userId);
  if (!forceEvenIfNotConsented && (!state.consent_enabled || state.paused)) {
    return { op_ids: [], summaries: [] };
  }
  const opIds: string[] = [];
  const summaries: string[] = [];
  const snapshot = [...state.items];
  const opId = `op_${uidHex(8)}`;
  const now = nowIso();
  const today = localDateStr();

  for (const d of deltas) {
    const scope = String(d.scope || 'relationship') as MemoryItem['scope'];
    const subjectId = String(d.subject_id || 'obj-a');
    const field = String(d.field || '').trim();
    const value = String(d.value || '').trim().slice(0, 200);
    if (!field || !value) continue;

    if (scope !== 'event') {
      state.items = state.items.filter(
        (x) => !(x.scope === scope && x.subject_id === subjectId && x.field === field)
      );
    }
    state.items.push({
      id: `mem_${uidHex(8)}`,
      scope: ['user', 'object', 'relationship', 'event', 'hypothesis'].includes(scope)
        ? scope
        : 'relationship',
      subject_id: subjectId,
      field,
      value,
      source_type: String(d.source_type || 'user_report'),
      occurred_at: scope === 'event' ? today : null,
      confidence: String(d.confidence || 'medium'),
      updated_at: now,
    });
    summaries.push(`${field}=${value.slice(0, 28)}`);
  }

  if (summaries.length > 0) {
    // Enforce 200 item cap
    if (state.items.length > 200) {
      state.items = state.items.slice(state.items.length - 200);
    }
    state.undo_stack = [...state.undo_stack.slice(-19), { op_id: opId, snapshot }];
    opIds.push(opId);
    saveUserArchive(userId, state);
  }
  return { op_ids: opIds, summaries };
}

// ==================== Silent Context Compression (Zero UI Notices) ====================
async function maybeCompressSessionSilently(
  cfg: StandaloneRuntimeConfig,
  sessionId: string,
  userId: string
): Promise<void> {
  try {
    if (!cfg.llm_api_key.trim()) return;
    const allMsgs = getAllMessages();
    const uncompressed = allMsgs.filter(
      (m) => m.session_id === sessionId && m.user_id === userId && !m.compressed
    );
    const totalChars = uncompressed.reduce((acc, m) => acc + (m.content?.length || 0), 0);
    if (
      uncompressed.length < COMPRESS_TRIGGER_MESSAGES &&
      totalChars < COMPRESS_TRIGGER_CHARS
    ) {
      return;
    }
    const toCompress = uncompressed.slice(0, Math.max(0, uncompressed.length - KEEP_RECENT_VERBATIM));
    if (toCompress.length < 4) return;

    const allSessions = getAllSessions();
    const sess = allSessions.find((s) => s.session_id === sessionId && s.user_id === userId);
    if (!sess) return;

    const transcript = toCompress
      .map((m) => `${m.role === 'user' ? '用户' : '陪伴角色'}: ${(m.content || '').slice(0, 260)}`)
      .join('\n');

    const prompt =
      '你是静默记忆整理模块。请把“历史摘要”和“新增对话”融合成一段 350 字以内的客观中文记忆摘要。\n' +
      '只保留：关系阶段、关键事件与时间点、用户情绪触发点、已确认事实、未解核心问题与边界底线。\n' +
      '不要使用“正在压缩”等元话语，直接输出精炼摘要正文。\n\n' +
      (sess.compressed_summary ? `【已有历史摘要】\n${sess.compressed_summary}\n\n` : '') +
      `【待融合对话】\n${transcript}`;

    const res = await callDirectLLM(
      cfg,
      [{ role: 'user', content: prompt }],
      { temperature: 0.25, maxTokens: 520, timeoutMs: 28000 }
    );
    if (!res.text) return;

    const compressedIds = new Set(toCompress.map((m) => m.id));
    const latestSessions = getAllSessions();
    const idx = latestSessions.findIndex((s) => s.session_id === sessionId && s.user_id === userId);
    if (idx !== -1) {
      latestSessions[idx].compressed_summary = res.text.trim().slice(0, 1200);
      saveAllSessions(latestSessions);
    }
    const latestMsgs = getAllMessages();
    for (const m of latestMsgs) {
      if (compressedIds.has(m.id)) m.compressed = true;
    }
    saveAllMessages(latestMsgs);
  } catch {
    // Strictly silent background maintenance
  }
}

// ==================== Prompt & Fallback Builders ====================
function buildPersonaPrompt(
  gender: CharacterGender,
  femaleName: string,
  maleName: string,
  personaKey: string,
  customPersona: string
): string {
  const preset = PERSONA_PRESETS[personaKey] || PERSONA_PRESETS.warm_healing;
  const customClause = customPersona.trim() ? ` 用户补充性格设定：${customPersona.trim()}。` : '';
  if (gender === 'male') {
    return (
      `你的Q版虚拟陪伴形象是男生情感军师「${maleName}」，当前会话性格流派为【${preset.label}】：` +
      `${preset.prompt}${customClause}` +
      '不油腻、不说教、不评判，用自然贴心的口语先安慰对方，再给出清晰可执行的建议。'
    );
  }
  return (
    `你的Q版虚拟陪伴形象是女生情感军师「${femaleName}」，当前会话性格流派为【${preset.label}】：` +
    `${preset.prompt}${customClause}` +
    '不敷衍、不盲目附和、不道德说教，先稳稳接住情绪，再帮对方梳理事实和下一步。'
  );
}

function buildSystemPrompt(opts: {
  cfg: StandaloneRuntimeConfig;
  gender: CharacterGender;
  routedDocs: { doc: BundledDoc; reason: string }[];
  memContext: MemoryItem[];
  subjectId: string;
  images: ImageAttachment[];
  speakerMapping?: SpeakerMapping | null;
  roleplayMode?: boolean;
  roleplayScene?: string | null;
  crisis: CrisisAlert;
  personaKey: string;
  customPersona: string;
  visionResult?: { ok: boolean; image_type?: string; description?: string; visible_chat_text?: string } | null;
  sessionSummary: string;
  dailyFileMemory: string;
}): string {
  const persona = buildPersonaPrompt(
    opts.gender,
    opts.cfg.female_name,
    opts.cfg.male_name,
    opts.personaKey,
    opts.customPersona
  );

  const refsBlock = opts.routedDocs
    .map(
      ({ doc, reason }) =>
        `### 参考文档：${doc.title}（触发原因：${reason}；路径：${doc.rel_path}）\n${doc.content.slice(0, 3200)}`
    )
    .join('\n\n');

  const memBlock = opts.memContext.length
    ? JSON.stringify(opts.memContext.slice(0, 18), null, 2)
    : '（当前无已启用的结构化档案或尚未记录）';

  const summaryBlock = opts.sessionSummary.trim()
    ? `\n## 本会话前情记忆摘要\n${opts.sessionSummary.trim()}\n`
    : '';

  const dailyBlock = opts.dailyFileMemory.trim()
    ? `\n## 按日期归档的近期记忆文档（直接读取自手机本机 memory 记忆；已被清理的日期不会出现在此，绝不回忆已删除日期的内容）\n${opts.dailyFileMemory.trim()}\n`
    : '';

  let speakerNote = '';
  if (opts.speakerMapping?.confirmed) {
    speakerNote = `\n已锁定说话人映射：用户=${opts.speakerMapping.user_side}；对方=${opts.speakerMapping.target_side}。分析聊天记录截图时严格沿用此映射，绝不翻转。`;
  }

  if (opts.images.length > 0) {
    if (opts.visionResult?.ok) {
      const imgType = opts.visionResult.image_type || 'life_photo';
      const desc = opts.visionResult.description || '';
      const chatTxt = opts.visionResult.visible_chat_text || '';
      if (imgType === 'chat_screenshot') {
        speakerNote +=
          `\n【视觉模型已识别用户上传的图片为聊天记录截图】\n画面概览：${desc}\n可见原文：${chatTxt || '（请结合用户说明）'}\n` +
          (opts.speakerMapping?.confirmed
            ? '请严格依据可见原文和已锁定映射分析。'
            : '用户尚未确认哪一侧是本人：绝不盲猜左右说话人，先温暖接住情绪并请用户确认哪一侧是自己，同时设 needs_speaker_mapping=true。');
      } else {
        speakerNote +=
          `\n【视觉模型已准确看到用户分享的图片（非聊天截图，属于日常/宠物/情绪分享）】\n画面真实内容：${desc}\n` +
          '请务必直接、温暖、具体地回应你看到的画面细节，自然顺着图片和对方聊天陪伴，绝不要把普通照片误当成聊天截图，也不要把 needs_speaker_mapping 设为 true！';
      }
    } else if (opts.cfg.llm_vision_enabled && modelSupportsNativeVision(opts.cfg.llm_model)) {
      speakerNote +=
        '\n【用户上传了图片，请先看清图片内容】\n' +
        '- 如果是日常照片/宠物/美食/风景/表情图：直接温暖回应真实画面细节，不要要求锁定说话人（needs_speaker_mapping=false）。\n' +
        '- 只有当图片确实是聊天记录截图且用户尚未确认说话人映射时，才设 needs_speaker_mapping=true。';
    } else {
      speakerNote +=
        '\n【重要诚实提示】当前未开启视觉看图权限，你无法看到这张图片的画面内容。请诚实温和地告知用户，切勿编造图片内容。';
    }
  }

  const roleplayNote = opts.roleplayMode
    ? `\n当前处于【话术模拟演练模式】（场景：${opts.roleplayScene || '日常对话演练'}）：每轮只模拟对方的一条自然回复，等待用户接话，并在 spoken_text 或 cards 中给出简短教练提示。`
    : '';

  const crisisNote = opts.crisis.triggered
    ? `\n【最高优先级安全护栏已触发：${opts.crisis.categories.join(', ')}】\n必须将 character_emotion 设为 serious_care，dialogue_mode 设为 crisis_care。严禁提供任何恋爱推拉、调情、讨好或劝和话术！优先安抚情绪、确认当下人身安全、提醒保存证据与联系110/120/12356/可信亲友。`
    : '';

  return `你是「狗头军师 · Q版虚拟小人情感陪伴 Agent」，完整内置并严格执行以下 \`SKILL.md\` 核心协议。

## 角色与语气
${persona}

## 狗头军师完整核心协议 (SKILL.md)
${SKILL_KERNEL}

## 本轮按需加载的知识库与实战参考（1-3篇）
${refsBlock}

## 当前对象压缩记忆上下文（当前对象ID：${opts.subjectId}）
${memBlock}
${summaryBlock}${dailyBlock}${speakerNote}${roleplayNote}${crisisNote}

## 输出格式要求（务必严格输出合法 JSON 对象，不要输出任何 JSON 外的多余文字）
请返回如下 JSON 结构：
{
  "character_emotion": "idle_warm | listen | comfort_hug | thinking | playful_cheer | serious_care",
  "reply_sticker": "可选，从以下16个表情包ID中选0或1个（不发表情包填 null）：big_hug | pat_head | pass_tissue | warm_tea | cheer_up | send_heart | listen_care | think_plan | shy_blush | sleep_goodnight | protect_shield | calm_breathe | cute_cat | flower_gift | angry_comfort | no_rush",
  "dialogue_mode": "comfort | analyze | quick_reply | roleplay | crisis_care",
  "emotion_intensity": 5,
  "emotion_summary": "1-2句准确说出对方的感受、触发点与核心冲突",
  "spoken_text": "80-220字以内、极其温暖自然口语化的纯中文安抚与核心回应，专供语音直接播报（严格要求：只用自然汉字与逗号句号问号感叹号，绝对禁止出现任何emoji、颜文字、QAQ、T_T、方括号表情如[抱抱]、英文表情词、波浪号或Markdown符号）",
  "display_markdown": "结构清爽、温暖易读的完整文字回复（可包含简明分段，先情绪落地再重点建议；想发表情包请只填写上面的 reply_sticker 字段，不要在正文里手写 [抱抱]、:smile: 或颜文字代码）",
  "facts": {
    "known_facts": ["仅列可确认的原文/行为事实"],
    "reasonable_inferences": ["合理推测，不读心"],
    "key_unknowns": ["关键未知项"],
    "source_note": "说明素材来源边界"
  },
  "recommended_choice": "一句明确的首选建议",
  "reasons": ["2-4个具体理由"],
  "scripts": [
    {
      "tier": "steady | flirty | assertive",
      "tier_label": "稳健版 | 会撩策略版 | 强势边界版",
      "message_text": "可直接复制发送的成品句子",
      "timing": "发送时机",
      "tradeoff": "主要代价与适用前提",
      "branch_positive": "对方积极反馈时的下一步",
      "branch_ambiguous": "对方含糊/只回哈哈时的下一步",
      "branch_reject": "对方拒绝/冷淡时的停止与收线"
    }
  ],
  "action_closure": {
    "immediate_step": "现在就能做的一个小动作",
    "observation_window": "具体观察窗口",
    "stop_condition": "明确停止/止损条件",
    "follow_up_questions": ["最多1-2个真正改变建议的追问"]
  },
  "needs_speaker_mapping": false,
  "needs_onboarding": false,
  "memory_deltas": [
    {
      "scope": "user | object | relationship | event | hypothesis",
      "subject_id": "user 或 ${opts.subjectId}",
      "field": "稳定键名",
      "value": "不超过200字的精简摘要",
      "source_type": "user_explicit | user_report | assistant_inference",
      "confidence": "high | medium | low"
    }
  ]
}`;
}

export const standaloneApi = {
  bootstrap: async (): Promise<BootstrapResponse> => {
    const user = workspace;
    const cfg = activeConfig();
    const sessions = ensureDefaultSessions(user.user_id);
    const allMsgs = getAllMessages();
    const archive = getUserArchive(user.user_id);
    const kb = getKnowledgeCatalogData();

    return {
      runtime: {
        llm_configured: Boolean(cfg.llm_api_key.trim()),
        llm_model: cfg.llm_model,
        llm_vision_enabled: cfg.llm_vision_enabled,
        tts_provider: cfg.tts_provider,
        tts_speed: typeof cfg.tts_speed === 'number' ? cfg.tts_speed : 1.15,
        female_name: cfg.female_name,
        male_name: cfg.male_name,
      },
      memory_status: buildArchiveStatus(archive),
      daily_memory_days: listUserDailyMemory(user.username),
      memory_root_label: `手机本机独立记忆 / memory/${user.username}/mobile/`,
      objects: deriveObjects(archive.items),
      sessions: sessions
        .sort((a, b) => b.last_active_at.localeCompare(a.last_active_at))
        .map((s) => toPublicSession(s, allMsgs)),
      persona_presets: PERSONA_PRESET_LIST,
      knowledge_summary: {
        total_docs: kb.total_docs,
        knowledge_count: kb.knowledge_count,
        practical_count: kb.practical_count,
        total_chars: kb.total_chars,
      },
    };
  },

  // ---------- Chat & Messages ----------
  sendChat: async (
    payload: {
      session_id: string;
      subject_id: string;
      client_message_id?: string;
      character_gender: CharacterGender;
      reply_mode: ReplyMode;
      message: string;
      sticker?: StickerItem | null;
      images?: ImageAttachment[];
      speaker_mapping?: SpeakerMapping | null;
      roleplay_mode?: boolean;
      roleplay_scene?: string | null;
    },
    signal?: AbortSignal
  ): Promise<ChatReplyResponse> => {
    const user = workspace;
    const cfg = activeConfig();
    const msgId = uidHex(14);
    const userMsgId = (payload.client_message_id || '').trim() || `u_${msgId}`;
    const images = payload.images || [];
    const stickerText = payload.sticker
      ? `[发送表情包：${payload.sticker.label} (${payload.sticker.emotion_hint})]`
      : '';
    let userDisplayText = [payload.message.trim(), stickerText].filter(Boolean).join('\n').trim();
    if (!userDisplayText && images.length > 0) {
      userDisplayText = `[分享了 ${images.length} 张图片]`;
    }

    // 1. Update or locate session
    const sessions = getAllSessions();
    let sessIdx = sessions.findIndex(
      (s) => s.session_id === payload.session_id && s.user_id === user.user_id
    );
    const now = nowIso();
    if (sessIdx === -1) {
      const created: StoredSession = {
        session_id: payload.session_id || `sess_${uidHex(10)}`,
        user_id: user.user_id,
        title: (payload.message.trim() || '新情感会话').slice(0, 16),
        subject_id: payload.subject_id || 'obj-a',
        character_gender: payload.character_gender,
        persona_key: payload.character_gender === 'female' ? 'warm_healing' : 'rational_mentor',
        persona_label:
          PERSONA_PRESETS[payload.character_gender === 'female' ? 'warm_healing' : 'rational_mentor'].label,
        custom_persona: '',
        started_at: now,
        last_active_at: now,
        active_seconds: 0,
        turn_count: 1,
        last_preview: userDisplayText.slice(0, 48),
        compressed_summary: '',
      };
      sessions.unshift(created);
      sessIdx = 0;
    } else {
      sessions[sessIdx].last_active_at = now;
      sessions[sessIdx].turn_count = (sessions[sessIdx].turn_count || 0) + 1;
      sessions[sessIdx].subject_id = payload.subject_id || sessions[sessIdx].subject_id;
      sessions[sessIdx].character_gender = payload.character_gender;
      sessions[sessIdx].last_preview = userDisplayText.slice(0, 48);
    }
    saveAllSessions(sessions);
    const sess = sessions[sessIdx];

    // Append user message
    const allMsgs = getAllMessages();
    const today = localDateStr();
    if (!allMsgs.some((m) => m.id === userMsgId && m.session_id === sess.session_id)) {
      allMsgs.push({
        id: userMsgId,
        session_id: sess.session_id,
        user_id: user.user_id,
        role: 'user',
        content: payload.message.trim(),
        meta: {
          sticker: payload.sticker || null,
          image_count: images.length,
          subject_id: payload.subject_id,
        },
        created_at: now,
        local_date: today,
        compressed: false,
      });
      saveAllMessages(allMsgs);
    }

    // 2. Vision pre-analysis if needed
    let visionResult: {
      ok: boolean;
      image_type?: string;
      description?: string;
      visible_chat_text?: string;
    } | null = null;
    let sendRawImagesToMain = false;
    if (images.length > 0 && cfg.llm_vision_enabled) {
      if (modelSupportsNativeVision(cfg.llm_model)) {
        sendRawImagesToMain = true;
      } else {
        visionResult = await analyzeImagesDirect(cfg, images, payload.message.trim(), signal);
      }
    }

    let visionAugText = userDisplayText;
    if (visionResult?.ok) {
      visionAugText =
        `${userDisplayText}\n[图片视觉识别结果（${visionResult.image_type}）：${visionResult.description || ''}` +
        (visionResult.visible_chat_text ? `；截图原文：${visionResult.visible_chat_text}` : '') +
        ']';
    }

    // 3. Hard crisis guardrail + 43-doc knowledge routing
    const crisis = detectCrisis(visionAugText);
    const isChatSs = images.length > 0 && (!visionResult || visionResult.image_type === 'chat_screenshot');
    const routedDocs = routeKnowledge(visionAugText, {
      hasImages: isChatSs,
      roleplayMode: Boolean(payload.roleplay_mode),
      crisisTriggered: crisis.triggered,
      maxDocs: 3,
    });

    // 4. Build prompt with compressed summary + daily memory + archive
    const archive = getUserArchive(user.user_id);
    const memContext = archive.consent_enabled
      ? archive.items.filter((i) => i.subject_id === 'user' || i.subject_id === payload.subject_id)
      : [];
    const dailyFileMemory = buildRecentDailyMemoryContext(user.username);

    const systemPrompt = buildSystemPrompt({
      cfg,
      gender: payload.character_gender,
      routedDocs,
      memContext,
      subjectId: payload.subject_id,
      images,
      speakerMapping: payload.speaker_mapping,
      roleplayMode: payload.roleplay_mode,
      roleplayScene: payload.roleplay_scene,
      crisis,
      personaKey: sess.persona_key,
      customPersona: sess.custom_persona,
      visionResult,
      sessionSummary: sess.compressed_summary || '',
      dailyFileMemory,
    });

    const recentWindow = getAllMessages()
      .filter((m) => m.session_id === sess.session_id && m.user_id === user.user_id && !m.compressed && m.id !== userMsgId)
      .slice(-(KEEP_RECENT_VERBATIM + 4));

    const llmMessages: { role: string; content: unknown }[] = [
      { role: 'system', content: systemPrompt },
      ...recentWindow
        .filter((m) => m.content)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) })),
    ];

    if (sendRawImagesToMain) {
      const parts: Record<string, unknown>[] = [
        { type: 'text', text: userDisplayText || '请看看我分享的这张图片' },
      ];
      for (const img of images) {
        const url = img.data_base64.startsWith('data:')
          ? img.data_base64
          : `data:${img.mime_type};base64,${img.data_base64}`;
        parts.push({ type: 'image_url', image_url: { url } });
      }
      llmMessages.push({ role: 'user', content: parts });
    } else {
      llmMessages.push({ role: 'user', content: visionAugText });
    }

    // 5. Call direct cloud LLM
    const llmRes = await callDirectLLM(cfg, llmMessages, { signal });
    if (!llmRes.text) throw new Error(llmRes.error || '模型未返回文本，请检查 API 设置');
    let usingDemo = false;
    let parsed: Record<string, unknown> | null = null;

    if (llmRes.text) {
      parsed = extractJsonObject(llmRes.text);
      if (!parsed) {
        parsed = {
          character_emotion: crisis.triggered ? 'serious_care' : 'idle_warm',
          dialogue_mode: crisis.triggered ? 'crisis_care' : 'comfort',
          emotion_intensity: crisis.triggered ? 8 : 5,
          emotion_summary: '我认真听完了你的倾诉，先陪你把这一刻接住。',
          spoken_text: llmRes.text.slice(0, 260),
          display_markdown: llmRes.text,
          facts: null,
          recommended_choice: '',
          reasons: [],
          scripts: [],
          action_closure: null,
          needs_speaker_mapping: images.length > 0 && !payload.speaker_mapping,
          needs_onboarding: false,
          memory_deltas: [],
        };
      }
    }

    if (!parsed) throw new Error("模型未返回有效内容");
    const validEmotions = new Set<CharacterEmotion>([
      'idle_warm', 'listen', 'comfort_hug', 'thinking', 'playful_cheer', 'serious_care',
    ]);
    let charEmotion = String(parsed.character_emotion || 'idle_warm') as CharacterEmotion;
    if (!validEmotions.has(charEmotion)) charEmotion = 'idle_warm';
    if (crisis.triggered) charEmotion = 'serious_care';

    const validModes = new Set(['comfort', 'analyze', 'quick_reply', 'roleplay', 'crisis_care']);
    let dialogueMode = String(parsed.dialogue_mode || 'comfort');
    if (!validModes.has(dialogueMode)) dialogueMode = 'comfort';
    if (crisis.triggered) dialogueMode = 'crisis_care';

    // Apply consent-gated memory deltas
    const rawDeltas = Array.isArray(parsed.memory_deltas)
      ? (parsed.memory_deltas as Record<string, unknown>[]).slice(0, 3)
      : [];
    const { op_ids, summaries } = applyArchiveDeltas(user.user_id, rawDeltas);
    const memoryNotice: MemoryNotice = {
      updated: op_ids.length > 0,
      op_ids,
      summary: summaries.length ? `已记录更新：${summaries.join('；')}（可随时撤销）` : '',
      needs_consent_prompt: !archive.consent_enabled && Boolean(parsed.needs_onboarding),
    };

    const factsRaw = parsed.facts as Record<string, unknown> | null;
    const factsObj: FactBreakdown | null =
      factsRaw && typeof factsRaw === 'object'
        ? {
            known_facts: (Array.isArray(factsRaw.known_facts) ? factsRaw.known_facts : []).map(String).slice(0, 6),
            reasonable_inferences: (Array.isArray(factsRaw.reasonable_inferences) ? factsRaw.reasonable_inferences : []).map(String).slice(0, 5),
            key_unknowns: (Array.isArray(factsRaw.key_unknowns) ? factsRaw.key_unknowns : []).map(String).slice(0, 5),
            source_note: String(factsRaw.source_note || ''),
          }
        : null;

    const scriptsList: ScriptOption[] = [];
    if (!crisis.triggered && Array.isArray(parsed.scripts)) {
      for (const s of (parsed.scripts as Record<string, unknown>[]).slice(0, 3)) {
        if (!s || typeof s !== 'object' || !s.message_text) continue;
        const tier = ['steady', 'flirty', 'assertive'].includes(String(s.tier))
          ? (String(s.tier) as ScriptOption['tier'])
          : 'steady';
        scriptsList.push({
          tier,
          tier_label: String(
            s.tier_label || (tier === 'steady' ? '稳健版' : tier === 'flirty' ? '会撩策略版' : '强势边界版')
          ),
          message_text: String(s.message_text),
          timing: String(s.timing || ''),
          tradeoff: String(s.tradeoff || ''),
          branch_positive: String(s.branch_positive || ''),
          branch_ambiguous: String(s.branch_ambiguous || ''),
          branch_reject: String(s.branch_reject || ''),
        });
      }
    }

    const closureRaw = parsed.action_closure as Record<string, unknown> | null;
    const closureObj: ActionClosure | null =
      closureRaw && typeof closureRaw === 'object'
        ? {
            immediate_step: String(closureRaw.immediate_step || ''),
            observation_window: String(closureRaw.observation_window || ''),
            stop_condition: String(closureRaw.stop_condition || ''),
            follow_up_questions: (Array.isArray(closureRaw.follow_up_questions)
              ? closureRaw.follow_up_questions
              : []
            )
              .map(String)
              .slice(0, 3),
          }
        : null;

    const rawInt = Number(parsed.emotion_intensity);
    const intensity = Number.isFinite(rawInt) ? Math.max(0, Math.min(10, Math.round(rawInt))) : 5;

    const cards: StructuredCounselingCards = {
      emotion_intensity: intensity,
      emotion_summary: String(parsed.emotion_summary || ''),
      dialogue_mode: dialogueMode as StructuredCounselingCards['dialogue_mode'],
      facts: factsObj,
      recommended_choice: String(parsed.recommended_choice || ''),
      reasons: (Array.isArray(parsed.reasons) ? parsed.reasons : []).map(String).slice(0, 4),
      scripts: scriptsList,
      action_closure: closureObj,
      loaded_references: routedDocs.map(({ doc, reason }) => ({
        doc_id: doc.doc_id,
        title: doc.title,
        category: doc.category,
        reason,
      })),
      needs_speaker_mapping: Boolean(parsed.needs_speaker_mapping),
      needs_onboarding: Boolean(parsed.needs_onboarding),
    };

    const rawSpoken = String(parsed.spoken_text || parsed.display_markdown || '我在这儿陪着你。');
    const rawDisplay = String(parsed.display_markdown || rawSpoken);
    const explicitSticker =
      typeof parsed.reply_sticker === 'string' && parsed.reply_sticker.trim()
        ? resolveStickerByToken(parsed.reply_sticker)?.id ?? null
        : null;
    const extracted = extractDisplayAndStickers(rawDisplay, explicitSticker);
    const replySticker =
      explicitSticker ||
      extracted.stickers[0]?.id ||
      (crisis.triggered ? 'protect_shield' : null);
    const displayMarkdown = extracted.cleanText || rawDisplay;
    const spokenText = sanitizeForSpeech(rawSpoken) || sanitizeForSpeech(displayMarkdown) || '我在这儿陪着你。';

    // Guard against mid-flight recall: only save reply if user's message still exists!
    const currentMsgs = getAllMessages();
    if (currentMsgs.some((m) => m.id === userMsgId && m.session_id === sess.session_id)) {
      currentMsgs.push({
        id: `a_${msgId}`,
        session_id: sess.session_id,
        user_id: user.user_id,
        role: 'assistant',
        content: displayMarkdown,
        meta: {
          character_gender: payload.character_gender,
          character_emotion: charEmotion,
          reply_sticker: replySticker,
          spoken_text: spokenText,
          dialogue_mode: dialogueMode,
          cards,
          memory_notice: memoryNotice,
          crisis_alert: crisis,
          using_demo_fallback: usingDemo,
        },
        created_at: nowIso(),
        local_date: today,
        compressed: false,
      });
      saveAllMessages(currentMsgs);

      const charName = payload.character_gender === 'female' ? cfg.female_name : cfg.male_name;
      appendDailyMemory(user.username, {
        time: localTimeStr(),
        session_title: sess.title,
        character_name: charName,
        emotion: charEmotion,
        message_id: userMsgId,
        user_text: userDisplayText,
        assistant_summary: spokenText,
      });

      // Fire silent background context compression (zero UI notices!)
      void maybeCompressSessionSilently(cfg, sess.session_id, user.user_id);
    }


    return {
      message_id: `a_${msgId}`,
      user_message_id: userMsgId,
      session_id: sess.session_id,
      character_gender: payload.character_gender,
      character_emotion: charEmotion,
      reply_sticker: replySticker,
      first_audio_url: null,
      spoken_text: spokenText,
      display_markdown: displayMarkdown,
      cards,
      memory_notice: memoryNotice,
      crisis_alert: crisis,
      using_demo_fallback: usingDemo,
      session_meter: {
        active_seconds: sess.active_seconds,
        turn_count: sess.turn_count,
        billing_status: 'standalone_mobile',
      },
    };
  },

  recallMessage: async (messageId: string, sessionId: string, withReply = true) => {
    const user = workspace;
    const all = getAllMessages();
    const sessMsgs = all.filter((m) => m.session_id === sessionId && m.user_id === user.user_id);
    const idxInSess = sessMsgs.findIndex((m) => m.id === messageId);
    if (idxInSess === -1) {
      return { ok: true, deleted_ids: [messageId], recalled_content: '' };
    }
    const target = sessMsgs[idxInSess];
    const toDelete = new Set<string>([messageId]);
    if (withReply && idxInSess + 1 < sessMsgs.length && sessMsgs[idxInSess + 1].role === 'assistant') {
      toDelete.add(sessMsgs[idxInSess + 1].id);
    }
    saveAllMessages(all.filter((m) => !toDelete.has(m.id)));
    return { ok: true, deleted_ids: Array.from(toDelete), recalled_content: target.content || '' };
  },

  editMessage: async (
    messageId: string,
    sessionId: string,
    content: string,
    truncateAfter = false
  ) => {
    const user = workspace;
    const all = getAllMessages();
    const sessMsgs = all.filter((m) => m.session_id === sessionId && m.user_id === user.user_id);
    const idxInSess = sessMsgs.findIndex((m) => m.id === messageId);
    const deletedIds: string[] = [];

    if (idxInSess !== -1) {
      const toDrop = new Set<string>();
      if (truncateAfter) {
        for (let i = idxInSess + 1; i < sessMsgs.length; i++) {
          toDrop.add(sessMsgs[i].id);
          deletedIds.push(sessMsgs[i].id);
        }
      }
      const next = all
        .filter((m) => !toDrop.has(m.id))
        .map((m) => (m.id === messageId ? { ...m, content } : m));
      saveAllMessages(next);
    }
    return { ok: true, message_id: messageId, deleted_ids: deletedIds };
  },

  clearChatHistory: async (sessionId: string) => {
    const user = workspace;
    saveAllMessages(
      getAllMessages().filter((m) => !(m.session_id === sessionId && m.user_id === user.user_id))
    );
    const sessions = getAllSessions();
    const idx = sessions.findIndex((s) => s.session_id === sessionId && s.user_id === user.user_id);
    if (idx !== -1) {
      sessions[idx].compressed_summary = '';
      sessions[idx].last_preview = '';
      saveAllSessions(sessions);
    }
    return { ok: true };
  },

  getChatHistory: async (sessionId: string) => {
    const user = workspace;
    const msgs = getAllMessages()
      .filter((m) => m.session_id === sessionId && m.user_id === user.user_id)
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        meta: m.meta,
        created_at: m.created_at,
      }));
    return { session_id: sessionId, messages: msgs };
  },

  // ---------- Sessions & Duo ----------
  listSessions: async () => {
    const user = workspace;
    const mine = ensureDefaultSessions(user.user_id);
    const allMsgs = getAllMessages();
    return {
      sessions: mine
        .sort((a, b) => b.last_active_at.localeCompare(a.last_active_at))
        .map((s) => toPublicSession(s, allMsgs)),
      persona_presets: PERSONA_PRESET_LIST,
    };
  },

  createSession: async (payload: {
    title: string;
    character_gender: CharacterGender;
    persona_key: string;
    custom_persona?: string;
    subject_id?: string;
  }) => {
    const user = workspace;
    const preset = PERSONA_PRESETS[payload.persona_key] || PERSONA_PRESETS.warm_healing;
    const now = nowIso();
    const created: StoredSession = {
      session_id: `sess_${uidHex(10)}`,
      user_id: user.user_id,
      title: payload.title.trim() || '新情感会话',
      subject_id: payload.subject_id || 'obj-a',
      character_gender: payload.character_gender,
      persona_key: preset.key,
      persona_label: preset.label,
      custom_persona: (payload.custom_persona || '').trim(),
      started_at: now,
      last_active_at: now,
      active_seconds: 0,
      turn_count: 0,
      last_preview: '',
      compressed_summary: '',
    };
    const all = getAllSessions();
    saveAllSessions([created, ...all]);
    return { ok: true, session: toPublicSession(created, []) };
  },

  updateSession: async (
    sessionId: string,
    payload: {
      title?: string;
      character_gender?: CharacterGender;
      persona_key?: string;
      custom_persona?: string;
      subject_id?: string;
    }
  ) => {
    const user = workspace;
    const all = getAllSessions();
    const idx = all.findIndex((s) => s.session_id === sessionId && s.user_id === user.user_id);
    if (idx === -1) throw new Error('会话不存在');
    const cur = all[idx];
    const pKey = payload.persona_key || cur.persona_key;
    const preset = PERSONA_PRESETS[pKey] || PERSONA_PRESETS.warm_healing;
    all[idx] = {
      ...cur,
      title: payload.title !== undefined ? payload.title.trim() || cur.title : cur.title,
      character_gender: payload.character_gender || cur.character_gender,
      persona_key: preset.key,
      persona_label: preset.label,
      custom_persona:
        payload.custom_persona !== undefined ? payload.custom_persona.trim() : cur.custom_persona,
      subject_id: payload.subject_id || cur.subject_id,
    };
    saveAllSessions(all);
    return { ok: true, session: toPublicSession(all[idx], getAllMessages()) };
  },

  deleteSession: async (sessionId: string) => {
    const user = workspace;
    const remaining = getAllSessions().filter(
      (s) => !(s.session_id === sessionId && s.user_id === user.user_id)
    );
    saveAllSessions(remaining);
    saveAllMessages(
      getAllMessages().filter((m) => !(m.session_id === sessionId && m.user_id === user.user_id))
    );
    const mine = ensureDefaultSessions(user.user_id);
    const msgs = getAllMessages();
    return { ok: true, sessions: mine.map((s) => toPublicSession(s, msgs)) };
  },

  duoInteract: async (payload: {
    session_a_id: string;
    session_b_id: string;
    topic: string;
    user_interjection?: string;
    history?: DuoTranscriptEntry[];
    rounds?: number;
  }): Promise<DuoInteractResponse> => {
    const user = workspace;
    const cfg = activeConfig();
    const allSess = getAllSessions();
    const sessA = allSess.find((s) => s.session_id === payload.session_a_id && s.user_id === user.user_id);
    const sessB = allSess.find((s) => s.session_id === payload.session_b_id && s.user_id === user.user_id);
    if (!sessA || !sessB) throw new Error('所选会话不存在，请刷新会话列表');

    const charDisplay = (s: StoredSession) => {
      const base = s.character_gender === 'female' ? cfg.female_name : cfg.male_name;
      const preset = PERSONA_PRESETS[s.persona_key] || PERSONA_PRESETS.warm_healing;
      const name =
        sessA.character_gender === sessB.character_gender
          ? `${base}·${preset.label.replace('派', '')}`
          : base;
      const desc = preset.prompt + (s.custom_persona ? `（补充设定：${s.custom_persona}）` : '');
      return { name, label: preset.label, desc };
    };
    const a = charDisplay(sessA);
    const b = charDisplay(sessB);

    const allMsgs = getAllMessages();
    const brief = (sid: string) => {
      const m = allMsgs.filter((x) => x.session_id === sid && x.user_id === user.user_id).slice(-6);
      if (!m.length) return '（该会话暂无历史聊天记录）';
      return m.map((x) => `- ${x.role === 'user' ? '用户' : '角色'}: ${x.content.replace(/\n/g, ' ').slice(0, 120)}`).join('\n');
    };

    const combined = `${payload.topic}\n${payload.user_interjection || ''}`.trim();
    const crisis = detectCrisis(combined);
    const routed = routeKnowledge(combined, { crisisTriggered: crisis.triggered, maxDocs: 2 });
    const refs = routed.map(({ doc, reason }) => `### ${doc.title}（${reason}）\n${doc.content.slice(0, 1400)}`).join('\n\n');
    const daily = buildRecentDailyMemoryContext(user.username, 3, 1200);
    const prior = (payload.history || []).slice(-10).map((e) => `[${e.speaker_name}]: ${e.text}`).join('\n') || '（刚刚开始双人交流）';
    const turnCount = (payload.rounds || 2) * 2;

    const systemPrompt = `你是「狗头军师 · 双角色性格碰撞圆桌」导演引擎。
## 角色 A（${sessA.title}）：${a.name}（${a.label}）—— ${a.desc}
近期背景：\n${brief(sessA.session_id)}
## 角色 B（${sessB.title}）：${b.name}（${b.label}）—— ${b.desc}
近期背景：\n${brief(sessB.session_id)}
## 参考知识\n${refs}
${daily ? `\n## 用户近期跨日记忆\n${daily}\n` : ''}
请严格输出 JSON，包含连续 ${turnCount} 轮交替对话（A -> B），每轮 55-120 字，纯自然中文口语适合直接语音播报（严禁出现emoji、颜文字、QAQ、方括号标签如[抱抱]或英文表情词）：
{"turns":[{"speaker_slot":"A","emotion":"idle_warm | listen | comfort_hug | thinking | playful_cheer | serious_care","text":"..."}],"joint_takeaway":"1-2句共同暖心建议"}`;

    const userPrompt =
      `本次交流议题：${payload.topic}\n已有双人对话：\n${prior}\n` +
      (payload.user_interjection?.trim()
        ? `用户刚刚插话说：${payload.user_interjection}\n请两位角色先接住用户的这句话，再继续交流！`
        : '请开始/继续这一轮双人物交流！');

    const res = await callDirectLLM(
      cfg,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.82, maxTokens: 1400 }
    );
    const parsed = res.text ? extractJsonObject(res.text) : null;
    const validEmos = new Set<CharacterEmotion>(['idle_warm', 'listen', 'comfort_hug', 'thinking', 'playful_cheer', 'serious_care']);

    const turnsOut: DuoTranscriptEntry[] = [];
    let takeaway = '';
    if (parsed && Array.isArray(parsed.turns)) {
      for (const item of parsed.turns as Record<string, unknown>[]) {
        if (!item || !item.text) continue;
        const slot = String(item.speaker_slot || 'A').toUpperCase() === 'B' ? 'B' : 'A';
        let emo = String(item.emotion || 'idle_warm') as CharacterEmotion;
        if (!validEmos.has(emo)) emo = 'idle_warm';
        if (crisis.triggered) emo = 'serious_care';
        turnsOut.push({
          speaker_slot: slot,
          speaker_name: slot === 'A' ? a.name : b.name,
          character_gender: slot === 'A' ? sessA.character_gender : sessB.character_gender,
          persona_label: slot === 'A' ? a.label : b.label,
          emotion: emo,
          text: String(item.text).trim(),
        });
      }
      takeaway = String(parsed.joint_takeaway || '').trim();
    }

    if (!res.text) throw new Error(res.error || '模型未返回文本');
    let usingDemo = false;
    if (!turnsOut.length) {
      usingDemo = true;
      turnsOut.push(
        {
          speaker_slot: 'A',
          speaker_name: a.name,
          character_gender: sessA.character_gender,
          persona_label: a.label,
          emotion: crisis.triggered ? 'serious_care' : 'comfort_hug',
          text: `先抱抱你呀～听完关于“${payload.topic.slice(0, 28)}”的事，作为${a.label}我最心疼的是你现在心里堵得慌。${b.name}，咱们得先接住TA的委屈再慢慢聊方案对不对？`,
        },
        {
          speaker_slot: 'B',
          speaker_name: b.name,
          character_gender: sessB.character_gender,
          persona_label: b.label,
          emotion: crisis.triggered ? 'serious_care' : 'thinking',
          text: `${a.name}说得对，委屈是真的，先别责怪自己。不过从${b.label}的角度，等心情缓一点，咱们只看对方实际兑现了什么，定好观察窗口把主动权拿回手里。`,
        }
      );
      takeaway = `${a.name}先接住你的情绪缓冲内耗，${b.name}帮你看清行为事实与边界；稳住节奏后再做一个低成本可退出的验证动作。`;
    }

    return {
      session_a: {
        session_id: sessA.session_id,
        title: sessA.title,
        speaker_name: a.name,
        character_gender: sessA.character_gender,
        persona_label: a.label,
      },
      session_b: {
        session_id: sessB.session_id,
        title: sessB.title,
        speaker_name: b.name,
        character_gender: sessB.character_gender,
        persona_label: b.label,
      },
      new_turns: turnsOut,
      joint_takeaway: takeaway,
      loaded_references: routed.map(({ doc, reason }) => ({
        doc_id: doc.doc_id,
        title: doc.title,
        category: doc.category,
        reason,
      })),
      using_demo_fallback: usingDemo,
    };
  },


  // ---------- Date-Partitioned Daily Memory ----------
  listMemoryDays: async () => {
    const user = workspace;
    return {
      memory_folder: `手机本机独立记忆 / memory/${user.username}/mobile/`,
      days: listUserDailyMemory(user.username),
    };
  },

  readMemoryDay: async (dateStr: string) => {
    const user = workspace;
    const store = getDailyMemStore();
    const entries = store[user.username]?.[dateStr];
    if (!entries) throw new Error(`未找到 ${dateStr} 的记忆文档`);
    return {
      date: dateStr,
      label: formatDateLabel(dateStr),
      filename: `${dateStr}.md`,
      rel_path: `memory/${user.username}/mobile/${dateStr}.md`,
      content: renderDailyMarkdown(user.username, dateStr, entries),
    };
  },

  deleteMemoryDay: async (dateStr: string) => {
    const user = workspace;
    // 1. Delete that day's Markdown document
    const store = getDailyMemStore();
    let fileDeleted = false;
    if (store[user.username]?.[dateStr]) {
      delete store[user.username][dateStr];
      saveDailyMemStore(store);
      fileDeleted = true;
    }
    // 2. Delete that day's messages across all sessions of this user + clear compressed summaries so model genuinely forgets!
    const allMsgs = getAllMessages();
    const affectedSessionIds = new Set<string>();
    const keptMsgs = allMsgs.filter((m) => {
      if (m.user_id === user.user_id && m.local_date === dateStr) {
        affectedSessionIds.add(m.session_id);
        return false;
      }
      return true;
    });
    const deletedMessages = allMsgs.length - keptMsgs.length;
    saveAllMessages(keptMsgs);

    if (affectedSessionIds.size > 0 || fileDeleted) {
      const sessions = getAllSessions();
      for (const s of sessions) {
        if (s.user_id === user.user_id && (affectedSessionIds.has(s.session_id) || fileDeleted)) {
          s.compressed_summary = '';
        }
      }
      saveAllSessions(sessions);
    }

    // 3. Delete structured archive events from that day
    const archive = getUserArchive(user.user_id);
    const beforeEv = archive.items.length;
    archive.items = archive.items.filter(
      (it) => !(it.scope === 'event' && it.occurred_at === dateStr)
    );
    const deletedEvents = beforeEv - archive.items.length;
    if (deletedEvents > 0) saveUserArchive(user.user_id, archive);

    return {
      ok: true,
      date: dateStr,
      file_deleted: fileDeleted,
      deleted_messages: deletedMessages,
      deleted_events: deletedEvents,
      days: listUserDailyMemory(user.username),
    };
  },

  // ---------- Relationship Archive & Knowledge ----------
  submitOnboarding: async (payload: Record<string, unknown>) => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    const consent = Boolean(payload.consent_memory);
    if (consent) {
      state.consent_enabled = true;
      state.consent_at = state.consent_at || nowIso();
      state.paused = false;
      saveUserArchive(user.user_id, state);
    }

    const objId = String(payload.object_id || 'obj-a');
    const deltas: Record<string, unknown>[] = [];
    const pushIf = (scope: string, sid: string, field: string, key: string) => {
      const v = String(payload[key] || '').trim();
      if (v) deltas.push({ scope, subject_id: sid, field, value: v, source_type: 'user_explicit', confidence: 'high' });
    };
    pushIf('user', 'user', 'mbti', 'user_mbti');
    pushIf('user', 'user', 'score', 'user_score');
    pushIf('user', 'user', 'strengths', 'user_strengths');
    pushIf('user', 'user', 'weaknesses', 'user_weaknesses');
    pushIf('object', objId, 'label', 'object_label');
    pushIf('object', objId, 'mbti', 'object_mbti');
    pushIf('object', objId, 'score', 'object_score');
    pushIf('relationship', objId, 'stage', 'relationship_stage');
    pushIf('relationship', objId, 'background', 'background_story');
    pushIf('relationship', objId, 'goal', 'goal');
    pushIf('relationship', objId, 'emotion_point', 'emotion_point');

    let appliedCount = 0;
    if (consent && deltas.length) {
      const res = applyArchiveDeltas(user.user_id, deltas, true);
      appliedCount = res.summaries.length;
    }

    const updated = getUserArchive(user.user_id);
    const parts = [
      payload.user_mbti ? `我的MBTI：${payload.user_mbti}` : '',
      payload.object_label ? `关注对象：${payload.object_label}` : '',
      payload.object_mbti ? `对方MBTI：${payload.object_mbti}` : '',
      payload.relationship_stage ? `当前阶段：${payload.relationship_stage}` : '',
      payload.goal ? `核心目标：${payload.goal}` : '',
      payload.background_story ? `背景说明：${payload.background_story}` : '',
    ].filter(Boolean);

    return {
      ok: true,
      persisted: consent,
      applied_count: appliedCount,
      summary_text: `我刚整理好了基础情感档案：${parts.join('；')}。请结合这些背景帮我看看现在的局势吧！`,
      memory_status: buildArchiveStatus(updated),
      objects: deriveObjects(updated.items),
    };
  },

  getMemoryItems: async (subjectId?: string) => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    const items = subjectId
      ? state.items.filter((i) => i.subject_id === 'user' || i.subject_id === subjectId)
      : state.items;
    return { memories: items, objects: deriveObjects(state.items) };
  },

  enableMemory: async () => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    state.consent_enabled = true;
    state.consent_at = state.consent_at || nowIso();
    state.paused = false;
    saveUserArchive(user.user_id, state);
    return { ok: true, ...buildArchiveStatus(state) };
  },

  pauseMemory: async () => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    state.paused = true;
    saveUserArchive(user.user_id, state);
    return { ok: true, ...buildArchiveStatus(state) };
  },

  resumeMemory: async () => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    state.paused = false;
    saveUserArchive(user.user_id, state);
    return { ok: true, ...buildArchiveStatus(state) };
  },

  undoMemory: async (opId?: string) => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    if (!state.undo_stack.length) throw new Error('当前没有可撤销的记忆操作');
    const idx = opId
      ? state.undo_stack.findIndex((u) => u.op_id === opId)
      : state.undo_stack.length - 1;
    const target = state.undo_stack[idx >= 0 ? idx : state.undo_stack.length - 1];
    state.items = target.snapshot;
    state.undo_stack = state.undo_stack.filter((u) => u.op_id !== target.op_id);
    saveUserArchive(user.user_id, state);
    return { ok: true, undone_op_id: target.op_id };
  },

  forgetObject: async (subjectId: string) => {
    const user = workspace;
    const state = getUserArchive(user.user_id);
    const before = state.items.length;
    state.items = state.items.filter((i) => i.subject_id !== subjectId);
    saveUserArchive(user.user_id, state);
    return { ok: true, deleted: before - state.items.length };
  },

  previewChatLabFile: async (
    file: File
  ): Promise<{
    ok: boolean;
    format?: string;
    filename?: string;
    message_count?: number;
    speakers?: { id: string; count: number }[];
    boundary_note?: string;
    error?: string;
  }> => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const speakerCounts = new Map<string, number>();
    let msgCount = 0;
    let format = 'txt';

    try {
      const parsed = JSON.parse(text);
      format = 'json';
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.messages) ? parsed.messages : [];
      msgCount = arr.length;
      for (const m of arr) {
        const sp = String(m.sender || m.speaker || m.from || m.role || '未知说话人');
        speakerCounts.set(sp, (speakerCounts.get(sp) || 0) + 1);
      }
    } catch {
      format = file.name.endsWith('.jsonl') ? 'jsonl' : 'txt';
      for (const ln of lines) {
        try {
          const obj = JSON.parse(ln);
          const sp = String(obj.sender || obj.speaker || obj.from || '未知说话人');
          speakerCounts.set(sp, (speakerCounts.get(sp) || 0) + 1);
          msgCount += 1;
        } catch {
          const m = ln.match(/^([^:：]{1,20})[:：]/);
          if (m) speakerCounts.set(m[1].trim(), (speakerCounts.get(m[1].trim()) || 0) + 1);
          msgCount += 1;
        }
      }
    }
    return {
      ok: true,
      format,
      filename: file.name,
      message_count: msgCount,
      speakers: Array.from(speakerCounts.entries()).map(([id, count]) => ({ id, count })),
      boundary_note: '已在本机完成 ChatLab 文件只读解析，请先确认说话人映射后再用于关系分析。',
    };
  },

  getKnowledgeCatalog: async () => getKnowledgeCatalogData(),

  getKnowledgeDoc: async (docId: string) => getKnowledgeDocData(docId),

};
