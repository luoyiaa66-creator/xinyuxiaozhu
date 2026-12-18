/**
 * Unified Companion Sticker System + Text Cleaner + Strict Speech Sanitizer.
 *
 * Solves two UX bugs completely:
 * 1. Whenever the AI returns a structured `reply_sticker` OR writes inline sticker tags
 *    like `[抱抱]`, `[摸摸头]`, `:hug:`, `[发送表情包：...]`, `(つ´ω`)つ`, `QAQ`,
 *    they are parsed into real, adorable visual Q-version sticker cards and removed from prose.
 * 2. Before TTS (Aliyun Qwen3-TTS or Browser SpeechSynthesis), ALL non-spoken characters
 *    (brackets, emojis, kaomoji, English sticker codes/IDs, markdown symbols, URLs) are
 *    stripped cleanly so the voice ONLY reads natural spoken Chinese text.
 */

export interface CompanionStickerDef {
  id: string;
  label: string;
  sublabel: string;
  emoji: string;
  accentEmoji: string;
  gradient: string;
  border: string;
  textColor: string;
  aliases: string[];
}

export const AI_REPLY_STICKERS: CompanionStickerDef[] = [
  {
    id: 'big_hug',
    label: '给你大抱抱',
    sublabel: '乖，我一直都在',
    emoji: '🤗',
    accentEmoji: '💗',
    gradient: 'from-[#FFF0F3] via-[#FFF6F2] to-[#FFE8EE]',
    border: 'border-[#F7CAD5]',
    textColor: 'text-[#B84C65]',
    aliases: ['抱抱', '大抱抱', '给你抱抱', '抱紧', '贴贴', '求抱抱', '拥抱', 'hug', 'big_hug', 'hug_me', 'comfort_hug', 'cuddle'],
  },
  {
    id: 'pat_head',
    label: '温柔摸摸头',
    sublabel: '委屈都交给我',
    emoji: '🥰',
    accentEmoji: '✨',
    gradient: 'from-[#FFF6EB] via-[#FFFBF5] to-[#FFEDD8]',
    border: 'border-[#F4D3B2]',
    textColor: 'text-[#B46334]',
    aliases: ['摸摸头', '摸头', '拍拍', '拍拍背', '顺毛', '乖乖', '安抚', 'pat', 'pat_head', 'pat_pat'],
  },
  {
    id: 'pass_tissue',
    label: '递上小纸巾',
    sublabel: '想哭就哭一会吧',
    emoji: '🥺',
    accentEmoji: '🫧',
    gradient: 'from-[#EFF7FF] via-[#F7FBFF] to-[#E2F0FF]',
    border: 'border-[#C5DDF7]',
    textColor: 'text-[#396796]',
    aliases: ['递纸巾', '擦眼泪', '纸巾', '别哭', '哭哭', '大哭', '委屈', '流泪', '心碎', 'tissue', 'pass_tissue', 'cry', 'crying_hard', 'heartbreak', 'sob'],
  },
  {
    id: 'warm_tea',
    label: '喝杯热奶茶',
    sublabel: '先暖暖心歇一会',
    emoji: '🧋',
    accentEmoji: '☁️',
    gradient: 'from-[#FDF5EC] via-[#FFFBF6] to-[#F7E7D4]',
    border: 'border-[#E8CEB2]',
    textColor: 'text-[#8D5B34]',
    aliases: ['喝奶茶', '热奶茶', '递热茶', '喝茶', '喝水', '喝口水', '咖啡', '暖暖', '休息一下', 'tea', 'warm_tea', 'coffee'],
  },
  {
    id: 'cheer_up',
    label: '元气打气中',
    sublabel: '你真的超级棒',
    emoji: '🌟',
    accentEmoji: '🎉',
    gradient: 'from-[#FFF9E6] via-[#FFFDF2] to-[#FFF0C2]',
    border: 'border-[#F3D88C]',
    textColor: 'text-[#A8721E]',
    aliases: ['加油', '打气', '冲呀', '你超棒', '夸夸', '棒棒', '点赞', '鼓掌', '元气', '约会', 'cheer', 'cheer_up', 'playful_cheer', 'sparkle_date', 'fighting', 'clap'],
  },
  {
    id: 'send_heart',
    label: '暖心比个心',
    sublabel: '偏爱永远给你',
    emoji: '💖',
    accentEmoji: '🌸',
    gradient: 'from-[#FFF0F6] via-[#FFF8FB] to-[#FFE0EE]',
    border: 'border-[#F7C2DA]',
    textColor: 'text-[#C2457A]',
    aliases: ['比心', '爱心', '小心心', '喜欢', '心动', '甜甜', '撒娇', '笔芯', 'heart', 'love', 'send_heart', 'send_love', 'flutter'],
  },
  {
    id: 'listen_care',
    label: '认真听你说',
    sublabel: '每句话我都记得',
    emoji: '🎧',
    accentEmoji: '💭',
    gradient: 'from-[#F1F6FF] via-[#F9FBFF] to-[#E6EEFF]',
    border: 'border-[#CCDDF8]',
    textColor: 'text-[#42629A]',
    aliases: ['倾听', '认真听', '洗耳恭听', '在听', '托腮', '听你说', '竖起耳朵', '已读不回', 'listen', 'listen_care', 'read_no_reply'],
  },
  {
    id: 'think_plan',
    label: '军师出主意',
    sublabel: '清醒拆解不内耗',
    emoji: '💡',
    accentEmoji: '📝',
    gradient: 'from-[#F6F2FF] via-[#FBF9FF] to-[#ECE4FF]',
    border: 'border-[#D7C8F7]',
    textColor: 'text-[#6847A8]',
    aliases: ['思考', '军师', '拆解', '灵光一闪', '分析', '主意', '记笔记', '思索', '看不懂', 'think', 'thinking', 'think_plan', 'plan', 'confused_head', 'help_reply'],
  },
  {
    id: 'shy_blush',
    label: '软萌偷笑中',
    sublabel: '氛围轻松起来啦',
    emoji: '😊',
    accentEmoji: '🎀',
    gradient: 'from-[#FFF3EC] via-[#FFF9F5] to-[#FFE6D8]',
    border: 'border-[#F5CEB8]',
    textColor: 'text-[#BA5B3B]',
    aliases: ['害羞', '脸红', '偷笑', '捂脸', '笑死', '哈哈', '微笑', '嘻嘻', '开心笑', 'smile', 'shy', 'blush', 'shy_blush', 'blush_shy', 'laugh', 'grin'],
  },
  {
    id: 'sleep_goodnight',
    label: '安心早点睡',
    sublabel: '今夜我守着你',
    emoji: '🌙',
    accentEmoji: '⭐',
    gradient: 'from-[#F0F2FA] via-[#F8F9FD] to-[#E4E9F7]',
    border: 'border-[#CBD3EB]',
    textColor: 'text-[#465282]',
    aliases: ['晚安', '睡个好觉', '早点睡', '失眠', '熬夜', '盖被子', '好梦', 'sleep', 'goodnight', 'sleep_goodnight', 'insomnia'],
  },
  {
    id: 'protect_shield',
    label: '稳稳护着你',
    sublabel: '安全底线第一位',
    emoji: '🛡️',
    accentEmoji: '🕊️',
    gradient: 'from-[#EDFBF4] via-[#F7FEFA] to-[#DCF5E8]',
    border: 'border-[#B5E5CD]',
    textColor: 'text-[#2B7A54]',
    aliases: ['护短', '守护', '安全', '底线', '别怕', '保护你', '撑腰', 'protect', 'shield', 'protect_shield', 'serious_care'],
  },
  {
    id: 'calm_breathe',
    label: '深呼吸放轻松',
    sublabel: '节奏握在自己手里',
    emoji: '🍃',
    accentEmoji: '✨',
    gradient: 'from-[#EEFAF6] via-[#F7FDFA] to-[#DCF4EC]',
    border: 'border-[#B9E4D6]',
    textColor: 'text-[#2F7862]',
    aliases: ['深呼吸', '松弛', '冷静', '放轻松', '止损', '清醒', '淡定', '呼吸', 'calm', 'breathe', 'calm_breathe', 'stop_loss'],
  },
  {
    id: 'cute_cat',
    label: '软萌治愈喵',
    sublabel: '吸口猫猫变开心',
    emoji: '🐱',
    accentEmoji: '🐾',
    gradient: 'from-[#FFF7E8] via-[#FFFCF5] to-[#FFECC9]',
    border: 'border-[#F2D3A0]',
    textColor: 'text-[#A86924]',
    aliases: ['猫猫', '小猫', '小橘猫', '橘猫', '喵', '可爱', '撸猫', '狗狗', '小狗', '萌', 'cat', 'cute_cat', 'meow', 'cute'],
  },
  {
    id: 'flower_gift',
    label: '送你一朵小红花',
    sublabel: '奖励勇敢的你',
    emoji: '🌷',
    accentEmoji: '💐',
    gradient: 'from-[#FFF1F5] via-[#FFF9FB] to-[#FFE3EC]',
    border: 'border-[#F5C5D6]',
    textColor: 'text-[#BE4770]',
    aliases: ['送花', '小红花', '玫瑰', '鲜花', '花花', '好受多啦', '开心', '开心转圈', '撒花', 'flower', 'flower_gift', 'rose', 'feeling_better'],
  },
  {
    id: 'angry_comfort',
    label: '替你气鼓鼓',
    sublabel: '谁都不许欺负你',
    emoji: '😤',
    accentEmoji: '💢',
    gradient: 'from-[#FFF1EE] via-[#FFF8F6] to-[#FFE1DA]',
    border: 'border-[#F6C2B6]',
    textColor: 'text-[#BD4B37]',
    aliases: ['气鼓鼓', '哼', '生气', '打抱不平', '敲打', '无语', '生气了', 'angry', 'angry_comfort', 'angry_puff', 'hmph'],
  },
  {
    id: 'no_rush',
    label: '慢慢来不着急',
    sublabel: '累了就靠一会',
    emoji: '☁️',
    accentEmoji: '💫',
    gradient: 'from-[#F4F6FA] via-[#FAFBFD] to-[#EAEFF8]',
    border: 'border-[#D4DDEC]',
    textColor: 'text-[#556480]',
    aliases: ['慢慢来', '不急', '发呆', '摸鱼', '没电', '充电', '躺平', '歇歇', 'no_rush', 'exhausted', 'idle_warm', 'rest'],
  },
];

const STICKER_BY_ID = new Map<string, CompanionStickerDef>(
  AI_REPLY_STICKERS.map((s) => [s.id, s])
);

export const VALID_REPLY_STICKER_IDS = AI_REPLY_STICKERS.map((s) => s.id);

export function resolveStickerByToken(token: string): CompanionStickerDef | null {
  const raw = (token || '').trim();
  if (!raw) return null;
  const cleaned = raw
    .replace(/^\[发送表情包[:：]\s*/i, '')
    .replace(/^sticker[:：]\s*/i, '')
    .replace(/[\[\]【】:：()（）]/g, '')
    .trim();
  if (!cleaned) return null;
  const low = cleaned.toLowerCase();

  // 1. Direct ID match
  const exact = STICKER_BY_ID.get(low);
  if (exact) return exact;

  // 2. Exact alias match
  for (const s of AI_REPLY_STICKERS) {
    if (s.aliases.some((a) => a.toLowerCase() === low)) return s;
  }

  // 3. Substring alias match (for phrases like "温柔抱抱你" or "给你递纸巾")
  for (const s of AI_REPLY_STICKERS) {
    if (s.aliases.some((a) => a.length >= 2 && low.includes(a.toLowerCase()))) {
      return s;
    }
  }

  return null;
}

/**
 * Generates a graceful custom cute sticker card if the LLM invented a short Chinese
 * sticker tag like `[递糖果]` or `[敲黑板]` not in the 16 presets — so it STILL renders
 * visually as an adorable sticker card instead of raw bracketed text!
 */
function buildDynamicSticker(tagText: string): CompanionStickerDef {
  const label = tagText.trim().slice(0, 8);
  const emojiHints: [RegExp, string][] = [
    [/糖|甜|蛋糕|吃|饭|面|奶茶/, '🍬'],
    [/抱|贴|靠/, '🤗'],
    [/哭|泪|痛|碎/, '🥺'],
    [/笑|哈|嘻|乐/, '😊'],
    [/猫|喵/, '🐱'],
    [/狗|汪/, '🐶'],
    [/花|草|树|叶/, '🌷'],
    [/星|月|夜|睡/, '🌙'],
    [/心|爱|撩/, '💗'],
    [/气|哼|锤|打/, '😤'],
    [/手|赞|棒|鼓掌|冲/, '🌟'],
    [/书|笔|记|敲黑板|重点/, '📝'],
  ];
  let emoji = '✨';
  for (const [re, em] of emojiHints) {
    if (re.test(label)) {
      emoji = em;
      break;
    }
  }
  return {
    id: `custom_${label}`,
    label,
    sublabel: '专属情绪贴纸',
    emoji,
    accentEmoji: '✨',
    gradient: 'from-[#FFF5EE] via-[#FFFBF8] to-[#FFE9DF]',
    border: 'border-[#F2D2C2]',
    textColor: 'text-[#B35A3D]',
    aliases: [],
  };
}

// Common kaomoji & text emoticon patterns that should be turned into stickers or stripped cleanly
const KAOMOJI_MAP: { pattern: RegExp; stickerId: string }[] = [
  { pattern: /\([つづっ][^)\n]{1,16}\)[つづっﾉノ]?|\([つづっ][^)\n]{1,14}[つづっ]\)|⊂\([^)\n]{1,14}\)⊃/g, stickerId: 'big_hug' },
  { pattern: /o?\([╥Tㅠ;；Д][\s_︿へー´`-]*[╥Tㅠ;；Д]?\)[oﾉノ]?|(?<![A-Za-z])(?:QAQ|TAT|QwQ|T_T|T-T|;_;)(?![A-Za-z])/gi, stickerId: 'pass_tissue' },
  { pattern: /\([๑•̀ㅂ•́و✧\*^▽∀ω≧≦◡‿°´`｡・][^)\n]{1,18}\)[و✧ﾉノ☆♪~]*|(?<![A-Za-z])(?:>_<|\^_\^|\^o\^|\^-\^|OuO|OvO|UwU|OwO|xD|XD)(?![A-Za-z])/g, stickerId: 'shy_blush' },
];

/**
 * Extracts visual sticker cards from structured `reply_sticker` + any inline `[xxx]` / `:xxx:` /
 * kaomoji inside `text`, returning `{ cleanText, stickers }` so the text bubble stays clean prose
 * and EVERY sticker the AI sends renders visually as a real cute sticker card!
 */
export function extractDisplayAndStickers(
  rawText: string,
  explicitStickerId?: string | null
): { cleanText: string; stickers: CompanionStickerDef[] } {
  const stickers: CompanionStickerDef[] = [];
  const seenIds = new Set<string>();
  const addSticker = (def: CompanionStickerDef | null) => {
    if (!def || seenIds.has(def.id) || stickers.length >= 2) return;
    seenIds.add(def.id);
    stickers.push(def);
  };

  if (explicitStickerId) {
    addSticker(resolveStickerByToken(explicitStickerId));
  }

  let text = rawText || '';

  // 1. Parse `[发送表情包：...]` or `[sticker:...]` or `[抱抱]` / `[hug]` (skip markdown links `[text](url)`)
  text = text.replace(/\[([^\[\]\n]{1,64})\](?!\()/g, (full, inner: string) => {
    const trimmed = inner.trim();
    // Skip markdown links like `[text](url)` (handled separately if needed)
    if (!trimmed) return '';
    // Keep numbered citation brackets like `[1]`? Better strip sticker/emoticon brackets:
    const resolved = resolveStickerByToken(trimmed);
    if (resolved) {
      addSticker(resolved);
      return '';
    }
    // `[发送表情包：...]` or `[表情：...]` or `[贴纸：...]`
    const explicitTag = trimmed.match(/^(?:发送表情包|表情包|表情|贴纸|sticker)[:：]\s*(.+)$/i);
    if (explicitTag) {
      const innerName = explicitTag[1].replace(/\([^)]*\)/g, '').trim();
      const matched = resolveStickerByToken(innerName);
      addSticker(matched || (innerName ? buildDynamicSticker(innerName) : null));
      return '';
    }
    // Pure English/snake_case code inside brackets like `[comfort_hug]` or `[smile]`
    if (/^[a-zA-Z0-9_\-\s]{2,24}$/.test(trimmed)) {
      return '';
    }
    // Short 2-6 char Chinese action/emotion tag like `[递糖果]` `[摸头杀]` `[歪头]`
    if (/^[\u4e00-\u9fff]{1,6}$/.test(trimmed)) {
      addSticker(buildDynamicSticker(trimmed));
      return '';
    }
    return full;
  });

  // 2. Parse `:shortcode:` like `:hug:`, `:smile:`, `:heart:`
  text = text.replace(/:([a-zA-Z0-9_+-]{2,24}):/g, (_full, code: string) => {
    const resolved = resolveStickerByToken(code);
    if (resolved) addSticker(resolved);
    return '';
  });

  // 3. Parse kaomoji & text emoticons `(つ´ω`)つ`, `QAQ`, `T_T`, `^_^`
  for (const rule of KAOMOJI_MAP) {
    text = text.replace(rule.pattern, () => {
      addSticker(STICKER_BY_ID.get(rule.stickerId) || null);
      return '';
    });
  }

  // 4. Parse short parenthetical stage actions like `(抱抱)` `（摸摸头）` `（递纸巾）`
  text = text.replace(/[（(]\s*([^\n()（）]{1,10})\s*[)）]/g, (full, inner: string) => {
    const resolved = resolveStickerByToken(inner);
    if (resolved) {
      addSticker(resolved);
      return '';
    }
    return full;
  });

  // Clean up leftover blank spaces / duplicate blank lines after removing inline tokens
  const cleanText = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanText, stickers };
}

// ==================== Bulletproof Voice Speech Sanitizer ====================

// Everyday acronyms allowed to be spoken naturally in Chinese companion dialogue
const ALLOWED_SPOKEN_ENGLISH = new Set([
  'TA', 'MBTI', 'PUA', 'AI', 'APP', 'OK', 'VIP', 'EQ', 'IQ', 'QQ', 'HR', 'CEO',
  'PPT', 'PDF', 'DNA', 'KTV', 'DIY', 'BGM', 'CP', 'PK', 'KO', 'MVP', 'LGBT', 'LGBTQ',
  'INTJ', 'INTP', 'INFJ', 'INFP', 'ENTJ', 'ENTP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP',
  'CHATLAB', 'BLUEPRINT', 'MYSTERY', 'WECHAT',
]);

/**
 * Strips EVERY non-spoken element before sending text to Aliyun Qwen3-TTS or Browser TTS:
 * - Markdown blocks, links, formatting symbols
 * - All `[...]` / `【...】` / `<...>` / `{...}` tags & sticker tokens
 * - `:shortcode:` tokens
 * - All kaomoji & text emoticons (`(つ´ω`)つ`, `QAQ`, `T_T`, `>_<`, `^_^`, `orz`)
 * - All Unicode emojis, pictographs, dingbats, variation selectors, arrows, decorative symbols
 * - All snake_case internal IDs (`comfort_hug`, `idle_warm`) and stray English sticker codes
 * - Normalizes `~` / `～` / `...` / `……` into gentle natural pauses so voice NEVER reads symbol names!
 */
export function sanitizeForSpeech(rawText: string): string {
  if (!rawText) return '';
  let s = String(rawText);

  // 1. Remove code fences, inline code, URLs
  s = s.replace(/```[\s\S]*?```/g, ' ');
  s = s.replace(/`[^`]*`/g, ' ');
  s = s.replace(/https?:\/\/\S+|www\.\S+/gi, ' ');

  // 2. Markdown links [text](url) -> keep readable Chinese label only
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 3. Remove ALL bracketed sticker/meta tags: [...], 【...】, <...>, {...}
  s = s.replace(/\[[^\[\]\n]{0,60}\]/g, ' ');
  s = s.replace(/【[^】\n]{0,40}】/g, ' ');
  s = s.replace(/<[^>\n]{0,40}>/g, ' ');
  s = s.replace(/\{[^}\n]{0,60}\}/g, ' ');

  // 4. Remove colon shortcodes :smile: :comfort_hug:
  s = s.replace(/:[a-zA-Z0-9_+-]{2,28}:/g, ' ');

  // 5. Remove kaomoji parentheses & short action cues in parentheses
  for (const rule of KAOMOJI_MAP) {
    s = s.replace(rule.pattern, ' ');
  }
  s = s.replace(/[（(]\s*([^\n()（）]{1,24})\s*[)）]/g, (full, inner: string) => {
    const trimmed = inner.trim();
    // Drop if it resolves to a sticker/action, has kaomoji/symbol junk, or has no Chinese characters
    if (resolveStickerByToken(trimmed)) return ' ';
    if (ALLOWED_SPOKEN_ENGLISH.has(trimmed.toUpperCase())) return ` ${trimmed} `;
    if (!/[\u4e00-\u9fff]/.test(trimmed)) return ' ';
    if (/[ωつづっﾉ▽∀๑•̀́و✧★☆♡♥♪♫_=^<>~]/.test(trimmed)) return ' ';
    return full;
  });

  // 6. Remove internal snake_case identifiers (comfort_hug, idle_warm, quick_reply)
  s = s.replace(/\b[a-zA-Z]+_[a-zA-Z0-9_]+\b/g, ' ');

  // 7. Remove standalone text emoticons & ASCII faces
  s = s.replace(/(?:^|\s)[:;=8][-^]?[)D(\]PpoO/|\\]+(?=\s|$)/g, ' ');
  s = s.replace(/(?<![A-Za-z])(?:QAQ|TAT|QwQ|OuO|OvO|UwU|OwO|OTZ|orz|XD|xD)(?![A-Za-z])/gi, ' ');

  // 8. Remove ALL Unicode emojis, pictographs, dingbats, symbols, arrows, variation selectors, ZWJ
  s = s.replace(/[\u200D\uFE0E\uFE0F]/g, '');
  s = s.replace(/\p{Extended_Pictographic}/gu, ' ');
  s = s.replace(/[\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF\u2500-\u25FF\u3003-\u3007\u3020-\u303F]/g, ' ');
  // Remove stray Japanese kana / Thai / Greek / combining diacritics commonly used in kaomoji
  s = s.replace(/[\u3040-\u30FF\u0300-\u036F\u0370-\u03FF\u0E00-\u0E7F\u0600-\u06FF]/g, ' ');

  // 9. Filter English words: keep ONLY everyday spoken acronyms (TA, MBTI, OK, PUA, AI...)
  s = s.replace(/[A-Za-z]+/g, (word) => {
    const upper = word.toUpperCase();
    return ALLOWED_SPOKEN_ENGLISH.has(upper) ? word : ' ';
  });

  // 10. Normalize tilde/ellipsis/dashes into gentle natural pauses instead of reading symbols
  s = s.replace(/[~～]+/g, '，');
  s = s.replace(/(?:\.\.\.|…+|——+|--+)/g, '，');

  // 11. Strip ALL remaining non-spoken symbols (keep only Chinese, allowed Latin, digits, %, and standard speech punctuation)
  s = s.replace(/(?<!\d)%/g, ' ');
  s = s.replace(/[^\u4e00-\u9fffA-Za-z0-9%，。！？、：；,.!?\s]/g, ' ');

  // 12. Collapse spaces and duplicate punctuation cleanly
  s = s.replace(/\s+/g, ' ');
  s = s.replace(/\s*([，。！？、：；,.!?])\s*/g, '$1');
  s = s.replace(/([，。！？、：；,.!?]){2,}/g, '$1');
  s = s.replace(/^[，。！？、：；,.!?\s]+/, '');
  s = s.replace(/[，、：；,\s]+$/, '').trim();

  return s.slice(0, 600);
}

/**
 * Splits cleaned Chinese speech into pipelined chunks so Chunk 0 is ultra-short (<= 30 chars,
 * ~0.6s synthesis!) while Chunks 1..N prefetch in parallel in the background for 0ms gaps.
 */
export function splitSpeechChunks(rawText: string): string[] {
  const clean = sanitizeForSpeech(rawText);
  if (!clean) return [];
  if (clean.length <= 34) return [clean];

  // Split by primary sentence endings keeping punctuation attached
  const sentences = (clean.match(/[^。！？!?；;\n]+[。！？!?；;\n]?/g) || [clean])
    .map((x) => x.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let idx = 0;

  // Chunk 0: keep ultra-short (12-32 chars) for near-instant first-audio playback!
  const first = sentences[0] || '';
  if (first.length <= 34) {
    chunks.push(first);
    idx = 1;
  } else {
    // Long opening sentence: break gently at first comma around 12-30 chars
    const commaPos = first.search(/[，,、]/);
    if (commaPos >= 8 && commaPos <= 30) {
      chunks.push(first.slice(0, commaPos + 1).trim());
      sentences[0] = first.slice(commaPos + 1).trim();
    } else {
      chunks.push(first.slice(0, 26).trim());
      sentences[0] = first.slice(26).trim();
    }
    if (!sentences[0]) idx = 1;
  }

  // Group remaining sentences into smooth 65-85 char chunks (prefetched while Chunk 0 plays)
  let buf = '';
  for (; idx < sentences.length; idx++) {
    const s = sentences[idx];
    if (!s) continue;
    if (buf && buf.length + s.length > 80) {
      chunks.push(buf);
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf) chunks.push(buf);

  return chunks.filter(Boolean);
}
