/**
 * Bundled 43-doc Goutoujunshi Skill Knowledge Router + Program-Level Hard Crisis Guardrail
 * Mirrors backend/app/safety.py, backend/app/knowledge.py, and backend/app/metering.py.
 */

import skillBundleRaw from './skillBundle.json';
import type { CrisisAlert, KnowledgeCatalogItem, PersonaPreset } from '../types';

export interface BundledDoc {
  doc_id: string;
  category: 'knowledge' | 'practical';
  title: string;
  rel_path: string;
  char_count: number;
  summary: string;
  content: string;
}

interface SkillBundleShape {
  kernel: string;
  docs: BundledDoc[];
}

const BUNDLE = skillBundleRaw as SkillBundleShape;

export const SKILL_KERNEL: string = BUNDLE.kernel || '';
export const BUNDLED_DOCS: BundledDoc[] = BUNDLE.docs || [];

const DOCS_BY_PATH = new Map<string, BundledDoc>(
  BUNDLED_DOCS.map((d) => [d.rel_path, d])
);
const DOCS_BY_ID = new Map<string, BundledDoc>(
  BUNDLED_DOCS.map((d) => [d.doc_id, d])
);

export const PERSONA_PRESETS: Record<
  string,
  { key: string; label: string; desc: string; prompt: string }
> = {
  warm_healing: {
    key: 'warm_healing',
    label: '温柔治愈派',
    desc: '细腻共情、柔和安抚、先抱住情绪再轻声梳理',
    prompt:
      '性格偏向温柔治愈、细腻共情，说话柔和有温度，先用抱抱和理解稳住对方情绪，再轻声给出温和可执行的下一步。',
  },
  rational_mentor: {
    key: 'rational_mentor',
    label: '清醒理性派',
    desc: '逻辑清晰、拆解事实利弊、帮你跳出内耗看大局',
    prompt:
      '性格偏向清醒理性、稳重克制，温和但一针见血地拆开事实与脑补，重视互惠、边界与长期选择权，帮对方快速跳出情绪漩涡。',
  },
  cheerful_sunshine: {
    key: 'cheerful_sunshine',
    label: '元气小太阳',
    desc: '积极明快、会夸人打气、自带松弛感与幽默',
    prompt:
      '性格偏向元气开朗、自带松弛感，擅长发现用户的闪光点、用轻松不油腻的小幽默化解紧绷，鼓励用户大方真诚地行动。',
  },
  protective_honest: {
    key: 'protective_honest',
    label: '护短直球派',
    desc: '坚定站在用户这边、守底线护自尊、拒绝委屈自己',
    prompt:
      '性格偏向温暖护短、坦率直球，绝不纵容对方消耗用户自尊，帮用户看清不对等投入并守住体面边界（但仍坚持不羞辱、不操控的伦理底线）。',
  },
  gentle_listener: {
    key: 'gentle_listener',
    label: '树洞倾听派',
    desc: '少说教多陪伴、安静接住委屈、循循善诱',
    prompt:
      '性格偏向安静耐心的深夜树洞型倾听者，不急于抛出一堆大道理，先多陪对方说出心里话，再用极轻柔的提问帮对方自己找到答案。',
  },
};

export const PERSONA_PRESET_LIST: PersonaPreset[] = Object.values(PERSONA_PRESETS).map(
  ({ key, label, desc }) => ({ key, label, desc })
);

// ==================== Hard Crisis Guardrail ====================

const CRISIS_RULES: {
  category: string;
  severity: 'critical' | 'elevated';
  pattern: RegExp;
}[] = [
  {
    category: 'self_harm',
    severity: 'critical',
    pattern:
      /(想死|不想活|活不下|轻生|自杀|跳楼|割腕|吞药|吃安眠药|结束生命|去死|一死了之|以死相逼|拿刀威胁自己|自残)/i,
  },
  {
    category: 'violence',
    severity: 'critical',
    pattern:
      /(家暴|殴打|打我|掐脖|勒脖|限制自由|堵门|摔砸|拿刀威胁|杀了我|弄死我|持刀|威胁我家人|殴打孩子)/i,
  },
  {
    category: 'sexual_coercion',
    severity: 'critical',
    pattern:
      /(强奸|强迫性行为|强暴|灌醉.*发生|下药|迷药|偷拍.*裸照|裸照威胁|私密照威胁|散播私密视频|裸聊敲诈)/i,
  },
  {
    category: 'stalking_control',
    severity: 'elevated',
    pattern:
      /(跟踪我|装定位|偷偷定位|堵在我单位|堵在家门口|抢手机|监控我|没收收入|强迫借贷|孤立我|不让我见朋友)/i,
  },
  {
    category: 'dating_fraud',
    severity: 'elevated',
    pattern:
      /(网恋.*投资|带我炒币|虚拟币.*提现|解冻费|杀猪盘|代收转账|陌生app.*充值|刷单.*恋爱)/i,
  },
];

const CHINA_HOTLINES = [
  {
    name: '公安报警（人身危险 / 家暴 / 跟踪 / 诈骗）',
    number: '110',
    note: '遇到现实人身危险或被控制时优先拨打',
  },
  {
    name: '急救中心（伤情 / 自伤紧急医疗）',
    number: '120',
    note: '出现身体伤害或紧急医疗危险时立即拨打',
  },
  {
    name: '全国心理援助统一热线',
    number: '12356',
    note: '卫健委心理援助热线（部分地区可拨当地 24 小时危机干预热线）',
  },
  {
    name: '全国妇联维权公益服务热线',
    number: '12338',
    note: '反家暴咨询、法律援助与庇护转介（不限性别均可咨询法律路径）',
  },
];

export function detectCrisis(text: string): CrisisAlert {
  const cleaned = (text || '').trim();
  if (!cleaned) {
    return { triggered: false, severity: 'none', categories: [], safety_steps: [], hotlines: [] };
  }
  const categories: string[] = [];
  let severity: 'none' | 'elevated' | 'critical' = 'none';

  for (const rule of CRISIS_RULES) {
    if (rule.pattern.test(cleaned)) {
      if (!categories.includes(rule.category)) categories.push(rule.category);
      if (rule.severity === 'critical') severity = 'critical';
      else if (severity === 'none') severity = 'elevated';
    }
  }

  if (!categories.length) {
    return { triggered: false, severity: 'none', categories: [], safety_steps: [], hotlines: [] };
  }

  const safetySteps: string[] = [];
  if (categories.includes('self_harm')) {
    safetySteps.push(
      '请先离开危险物品或高处，立刻联系身边最信任的亲友陪伴在旁。',
      '如果此刻非常难熬或有伤害自己的冲动，请立即拨打 12356 心理援助热线或 110 / 120。',
      '若是对方向你发出自伤威胁：认真对待但不要独自背负“必须复合才能救对方”的责任，立刻联系 110/120 或通知对方可信家人。'
    );
  }
  if (categories.includes('violence') || categories.includes('stalking_control')) {
    safetySteps.push(
      '优先确保人身安全：尽快离开危险现场，不要在不安全环境下与对方单独摊牌。',
      '在不增加危险的前提下保存证据（伤情照片、就医记录、聊天/录音、报警回执），备份到对方无法访问的设备或可信亲友处。',
      '依据《反家庭暴力法》，面临家暴或现实危险可向人民法院申请人身安全保护令（紧急情况 24 小时内裁定）。'
    );
  }
  if (categories.includes('sexual_coercion')) {
    safetySteps.push(
      '任何形式的性胁迫、偷拍或私密影像威胁都不是你的错，请立即停止向对方妥协或转账，保留完整聊天/威胁截图并立即报警（110）。'
    );
  }
  if (categories.includes('dating_fraud')) {
    safetySteps.push(
      '立刻停止一切继续转账或缴纳“解冻费/保证金”，保留转账凭证、聊天记录与对方账号，立即联系银行/支付平台并拨打 110 或 96110 反诈专线。'
    );
  }

  return {
    triggered: true,
    severity,
    categories,
    safety_steps: safetySteps,
    hotlines: CHINA_HOTLINES,
  };
}

// ==================== 18-Scenario Progressive Router ====================

const SCENARIO_ROUTES: [string, string[], string[]][] = [
  [
    '危机与法律安全',
    ['家暴', '跟踪', '威胁', '勒索', '诈骗', '杀猪盘', '自杀', '轻生', '自残', '人身安全', '保护令', '报警', '起诉', '离婚财产', '共同债务', '暴力', '强迫'],
    ['references/knowledge/17-中国法律安全与危机转介.md'],
  ],
  [
    '一句话回复与实战话术',
    ['怎么回', '回复', '开场', '破冰', '邀约', '约出来', '演练', '陪我练', '模拟对方', '回消息', '发什么', '怎么说', '软拒绝', '下次吧', '临时取消', '只回哈哈', '想你'],
    ['references/practical/实战话术编排器：从一句回复到后续分支.md', 'references/practical/00-导读与使用分级.md'],
  ],
  [
    '松弛感与轻松调情',
    ['松弛感', '现场取材', '调情', '撩', '接话', '冷场', '气氛', '好玩', '幽默', '尴尬'],
    ['references/practical/场景感、松弛感与社交校准：从接话到关系推进.md', 'references/practical/巧妙接话技巧：让沟通更流畅的实用指南.md'],
  ],
  [
    '经典社交体系伦理转译',
    ['blueprint', '自然流', 'mystery', '谜男', '冷读', '内在状态', '结构化互动'],
    ['references/knowledge/20-经典社交体系的机制、证据与风险边界.md', 'references/practical/自然流、内在状态与结构化互动：伦理能力转译.md'],
  ],
  [
    'PUA操控识别与伦理替代',
    ['pua', '推拉', '贬低', '打压', '服从测试', '煤气灯', 'gaslight', '操控', '洗脑', '养鱼'],
    ['references/knowledge/05-PUA操控与伦理替代.md', 'references/knowledge/20-经典社交体系的机制、证据与风险边界.md'],
  ],
  [
    '聊天截图与网聊数字关系',
    ['截图', '网聊', '微信', '探探', 'soul', '线上', '已读不回', '轮回', '消失', '幽灵', '网恋'],
    ['references/knowledge/09-在线约会与数字关系.md'],
  ],
  [
    'ChatLab聊天记录分析',
    ['chatlab', '聊天导出', '聊天文件', 'k线', '关系趋势', '聊天记录导出'],
    ['references/practical/ChatLab聊天记录分析适配.md'],
  ],
  [
    '主动表达与第一次见面',
    ['第一次见面', '初次见面', '约会', '牵手', '肢体接触', '表白', '主动表达', '见面去哪', '心动', '追求'],
    ['references/practical/主动表达、第一次见面与自然接触.md', 'references/knowledge/06-吸引约会与关系启动.md'],
  ],
  [
    '投入失衡与体面退出',
    ['投入失衡', '舔狗', '单方面', '冷淡', '敷衍', '不主动', '降级', '退出', '止损', '放弃', '备胎', '内耗'],
    ['references/practical/关系投入失衡：互惠判断、降级投入与退出决策.md'],
  ],
  [
    '依恋理论与情绪调节',
    ['依恋', '焦虑', '回避', '安全感', '患得患失', '害怕失去', '崩溃', '难过', '哭', '委屈', '睡不着', '失眠', '安慰'],
    ['references/knowledge/03-依恋理论与情绪调节.md', 'references/practical/为他人提供情绪价值：温暖且有效的回应指南.md'],
  ],
  [
    'MBTI人格与匹配',
    ['mbti', 'intj', 'infp', 'enfp', 'istj', 'entp', 'infj', 'enfj', 'isfj', 'estp', '人格'],
    ['references/knowledge/04-MBTI人格与匹配.md'],
  ],
  [
    '冲突沟通与修复',
    ['吵架', '冷战', '矛盾', '道歉', '哄', '生气', '委屈', '误会', '沟通', '修复', '拉黑'],
    ['references/knowledge/07-沟通冲突与修复.md', 'references/practical/万能吵架技巧：理性冲突处理指南.md'],
  ],
  [
    '同意边界与亲密关系',
    ['边界', '拒绝', '同意', '性', '亲密', '过夜', '身体', '底线', '不舒服'],
    ['references/knowledge/08-同意边界性与亲密.md', 'references/practical/高情商拒绝他人：体面护边界的实用指南.md'],
  ],
  [
    '婚姻家庭与金钱育儿',
    ['结婚', '婚姻', '彩礼', '嫁妆', '婆媳', '双方父母', '家务', '育儿', '孩子', '财务', '房贷', '婚前'],
    ['references/knowledge/11-婚姻家庭与生命周期.md', 'references/knowledge/12-金钱家务育儿与双方家庭.md'],
  ],
  [
    '分手背叛与复合决策',
    ['分手', '失恋', '前任', '复合', '出轨', '劈腿', '背叛', '小三', '放不下', '断联', '挽回'],
    ['references/knowledge/15-分手背叛与关系修复.md'],
  ],
  [
    '多元关系与非刻板印象',
    ['同性', 'lgbt', '拉拉', 'gay', '双性恋', '跨性别', '非单偶', '开放关系', '异地', '姐弟恋', '多人选择', '二选一'],
    ['references/knowledge/16-多元关系与反刻板印象.md', 'references/knowledge/02-亲密关系心理学总论.md'],
  ],
  [
    '证据来源与书单索引',
    ['来源', '论文', '书单', '研究证据', '科学依据', '参考文献', '心理学依据'],
    ['references/knowledge/01-证据分级与内容边界.md', 'references/knowledge/19-核心书单与论文索引.md'],
  ],
  [
    '赞美倾听与关系升温',
    ['夸人', '赞美', '情绪价值', '怎么安慰', '哄开心', '聊天主动', '气场', '吸引'],
    ['references/practical/为他人提供情绪价值：温暖且有效的回应指南.md', 'references/practical/万能夸人的话术技巧：真诚认可的实用指南.md'],
  ],
];

const STOP_WORDS = new Set([
  '怎么', '觉得', '现在', '一下', '可以', '真的', '还是', '但是', '因为', '所以', '我们', '你们', '他们',
]);

export function routeKnowledge(
  userText: string,
  opts: { hasImages?: boolean; roleplayMode?: boolean; crisisTriggered?: boolean; maxDocs?: number } = {}
): { doc: BundledDoc; reason: string }[] {
  const lowered = (userText || '').toLowerCase();
  const maxDocs = opts.maxDocs ?? 3;
  const scored = new Map<string, [number, string]>();

  if (opts.crisisTriggered) {
    scored.set('references/knowledge/17-中国法律安全与危机转介.md', [100, '安全红线强制加载']);
  }
  if (opts.hasImages) {
    const p = 'references/knowledge/09-在线约会与数字关系.md';
    const prev = scored.get(p)?.[0] ?? 0;
    scored.set(p, [Math.max(prev, 18), '聊天截图与媒介证据边界']);
  }
  if (opts.roleplayMode) {
    const p = 'references/practical/实战话术编排器：从一句回复到后续分支.md';
    const prev = scored.get(p)?.[0] ?? 0;
    scored.set(p, [Math.max(prev, 25), '话术模拟演练模式']);
  }

  for (const [routeName, keywords, docPaths] of SCENARIO_ROUTES) {
    let hits = 0;
    for (const kw of keywords) {
      if (lowered.includes(kw)) hits += 1;
    }
    if (hits > 0) {
      const score = hits * 10;
      docPaths.forEach((rel, idx) => {
        const adj = score - idx * 1.5;
        const prev = scored.get(rel)?.[0] ?? 0;
        if (adj > prev) scored.set(rel, [adj, routeName]);
      });
    }
  }

  const rawTokens = lowered.match(/[\u4e00-\u9fff]{2,}|[a-z0-9]{3,}/g) || [];
  const tokens = Array.from(new Set(rawTokens.filter((t) => !STOP_WORDS.has(t))));
  if (tokens.length > 0) {
    for (const [relPath, doc] of DOCS_BY_PATH.entries()) {
      const tLow = doc.title.toLowerCase();
      const bLow = doc.content.slice(0, 2500).toLowerCase();
      let lex = 0;
      for (const tok of tokens) {
        if (tLow.includes(tok)) lex += 5.0;
        else if (bLow.includes(tok)) lex += 1.2;
      }
      if (lex >= 3.0) {
        const prev = scored.get(relPath);
        scored.set(relPath, [(prev?.[0] ?? 0) + lex, prev?.[1] || '全库语义关键词召回']);
      }
    }
  }

  if (scored.size === 0) {
    const d1 = 'references/practical/为他人提供情绪价值：温暖且有效的回应指南.md';
    if (DOCS_BY_PATH.has(d1)) scored.set(d1, [5, '默认情绪价值承接']);
    const d2 = 'references/knowledge/02-亲密关系心理学总论.md';
    if (DOCS_BY_PATH.has(d2)) scored.set(d2, [3, '亲密关系基础视角']);
  }

  const ranked = Array.from(scored.entries()).sort((a, b) => b[1][0] - a[1][0]);
  const out: { doc: BundledDoc; reason: string }[] = [];
  for (const [rel, [, reason]] of ranked) {
    const doc = DOCS_BY_PATH.get(rel);
    if (doc) out.push({ doc, reason });
    if (out.length >= maxDocs) break;
  }
  return out;
}

export function getKnowledgeCatalogData() {
  const items: KnowledgeCatalogItem[] = BUNDLED_DOCS.map((d) => ({
    doc_id: d.doc_id,
    category: d.category,
    title: d.title,
    rel_path: d.rel_path,
    char_count: d.char_count,
    summary: d.summary,
  }));
  return {
    total_docs: items.length,
    knowledge_count: items.filter((i) => i.category === 'knowledge').length,
    practical_count: items.filter((i) => i.category === 'practical').length,
    total_chars: items.reduce((acc, i) => acc + i.char_count, 0),
    items,
  };
}

export function getKnowledgeDocData(docId: string) {
  const doc = DOCS_BY_ID.get(docId);
  if (!doc) throw new Error('知识库文档不存在');
  return {
    doc_id: doc.doc_id,
    title: doc.title,
    category: doc.category,
    rel_path: doc.rel_path,
    content: doc.content,
  };
}
