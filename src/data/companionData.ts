import type {
  CharacterEmotion,
  CharacterGender,
  StickerItem,
} from '../types';

export interface CharacterMeta {
  gender: CharacterGender;
  defaultName: string;
  title: string;
  tagline: string;
  greeting: string;
  accentFrom: string;
  accentTo: string;
  badgeBg: string;
  badgeText: string;
  ringColor: string;
}

export const CHARACTER_PROFILES: Record<CharacterGender, CharacterMeta> = {
  female: {
    gender: 'female',
    defaultName: '小暖',
    title: '治愈系情感军师',
    tagline: '先接住你的委屈，再陪你清醒看局势',
    greeting:
      '嗨呀，我一直都在呢～不管今天是有点小委屈、心动拿不准，还是卡在“这句话该怎么回”，都可以慢慢说给小暖听。',
    accentFrom: '#FFF1E8',
    accentTo: '#FFE4EE',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-600',
    ringColor: 'ring-rose-200',
  },
  male: {
    gender: 'male',
    defaultName: '小屿',
    title: '温柔派关系军师',
    tagline: '稳稳托住情绪，帮你理清下一步',
    greeting:
      '欢迎来到心语小筑，我是小屿。先别急着内耗，把让你烦心或纠结的事摊开来，我陪你一点点理顺。',
    accentFrom: '#EDF6FF',
    accentTo: '#E8F7F2',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-700',
    ringColor: 'ring-sky-200',
  },
};

export const EMOTION_META: Record<
  CharacterEmotion,
  { label: string; badgeEmoji: string; particle: string; color: string }
> = {
  idle_warm: {
    label: '温柔陪伴中',
    badgeEmoji: '☀️',
    particle: '✨',
    color: 'bg-amber-50 text-amber-700 border-amber-200/70',
  },
  listen: {
    label: '认真倾听中',
    badgeEmoji: '🫧',
    particle: '💭',
    color: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
  comfort_hug: {
    label: '给你大抱抱',
    badgeEmoji: '🤍',
    particle: '💗',
    color: 'bg-rose-50 text-rose-600 border-rose-200/70',
  },
  thinking: {
    label: '军师拆解中',
    badgeEmoji: '📝',
    particle: '💡',
    color: 'bg-violet-50 text-violet-700 border-violet-200/70',
  },
  playful_cheer: {
    label: '加油支招中',
    badgeEmoji: '🌟',
    particle: '💕',
    color: 'bg-orange-50 text-orange-600 border-orange-200/70',
  },
  serious_care: {
    label: '安全守护模式',
    badgeEmoji: '🛡️',
    particle: '🕊️',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
};

export function getCharacterImagePath(
  gender: CharacterGender,
  _emotion?: CharacterEmotion
): string {
  // Base high-res transparent chibi portrait; layered emotion motion/aura FX render live in CharacterStage
  return `/characters/${gender}/idle_warm.png`;
}

export function getCharacterAvatarPath(gender: CharacterGender): string {
  return `/characters/${gender}/avatar.png`;
}

export const STICKER_PACK: StickerItem[] = [
  // 求安慰类
  {
    id: 'hug_me',
    label: '委屈求抱抱',
    emotion_hint: '心里很委屈，需要被温柔接住和抱抱',
    emoji: '🥺',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    category: 'comfort',
  },
  {
    id: 'crying_hard',
    label: '破防大哭',
    emotion_hint: '情绪崩溃难过想哭',
    emoji: '😭',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    category: 'comfort',
  },
  {
    id: 'exhausted',
    label: '内耗到没电',
    emotion_hint: '反复猜测太累了，精力耗空',
    emoji: '🫠',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    category: 'comfort',
  },
  {
    id: 'heartbreak',
    label: '心碎碎了',
    emotion_hint: '被冷落或分手失恋，心里很痛',
    emoji: '💔',
    bg: 'bg-pink-50',
    border: 'border-pink-200',
    category: 'comfort',
  },
  // 心动暧昧类
  {
    id: 'flutter',
    label: '小鹿乱撞',
    emotion_hint: '对某个人超级心动，不知道怎么推进',
    emoji: '💓',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    category: 'love',
  },
  {
    id: 'blush_shy',
    label: '害羞不敢发',
    emotion_hint: '想主动发消息又有点紧张不好意思',
    emoji: '😳',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    category: 'love',
  },
  {
    id: 'sparkle_date',
    label: '准备去约会',
    emotion_hint: '期待见面或准备邀约',
    emoji: '✨',
    bg: 'bg-yellow-50',
    border: 'border-yellow-200',
    category: 'love',
  },
  {
    id: 'send_love',
    label: '甜甜撒娇',
    emotion_hint: '气氛不错，想学习轻松调情或表达喜欢',
    emoji: '🥰',
    bg: 'bg-pink-50',
    border: 'border-pink-200',
    category: 'love',
  },
  // 纠结拆解类
  {
    id: 'read_no_reply',
    label: '已读不回中',
    emotion_hint: '对方没回消息，心里七上八下',
    emoji: '📱',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    category: 'tangled',
  },
  {
    id: 'confused_head',
    label: '看不懂TA',
    emotion_hint: '对方忽冷忽热，猜不透真实态度',
    emoji: '🤔',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    category: 'tangled',
  },
  {
    id: 'angry_puff',
    label: '气鼓鼓吵架了',
    emotion_hint: '刚刚产生矛盾或吵架，很生气想吐槽',
    emoji: '😤',
    bg: 'bg-red-50',
    border: 'border-red-200',
    category: 'tangled',
  },
  {
    id: 'stop_loss',
    label: '清醒想止损',
    emotion_hint: '感觉投入失衡，想评估是不是该体面退出',
    emoji: '🧘',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    category: 'tangled',
  },
  // 情绪打卡类
  {
    id: 'insomnia',
    label: '深夜睡不着',
    emotion_hint: '晚上胡思乱想失眠，想找人陪聊聊',
    emoji: '🌙',
    bg: 'bg-slate-100',
    border: 'border-slate-300',
    category: 'mood',
  },
  {
    id: 'help_reply',
    label: '救命这句咋回',
    emotion_hint: '急需一条可直接发送的高情商回复',
    emoji: '🆘',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    category: 'mood',
  },
  {
    id: 'pat_pat',
    label: '需要夸夸打气',
    emotion_hint: '有点自我怀疑，需要一点鼓励和底气',
    emoji: '🌈',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    category: 'mood',
  },
  {
    id: 'feeling_better',
    label: '好受多啦',
    emotion_hint: '情绪平复了一点，谢谢陪伴',
    emoji: '🌷',
    bg: 'bg-green-50',
    border: 'border-green-200',
    category: 'mood',
  },
];

export const QUICK_PROMPTS = [
  {
    title: '这句话怎么回？',
    text: '对方刚才给我发了“最近有点忙，下次吧”，我不知道这句话该怎么回才不卑不亢？',
    tag: '三档话术',
  },
  {
    title: '好委屈想被安慰',
    text: '我好难过，感觉一直都是我在主动发消息，对方越来越冷淡了，心里堵得慌…',
    tag: '情绪安抚',
  },
  {
    title: '帮我分析暧昧局势',
    text: '我们暧昧快两个月了，线下见面很开心，但线上回复很慢，帮我看看是真忙还是投入失衡？',
    tag: '事实拆解',
  },
  {
    title: '开启邀约演练',
    text: '我想约TA这周末出来喝咖啡，先陪我模拟演练一下怎么自然发出邀约吧！',
    tag: '模拟陪练',
  },
];
