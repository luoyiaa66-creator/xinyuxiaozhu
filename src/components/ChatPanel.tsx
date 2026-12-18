import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Copy,
  Check,
  Undo2,
  Users,
  BookOpen,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  Pencil,
  RotateCcw,
  X,
  Loader2,
} from 'lucide-react';
import type {
  CharacterGender,
  ChatBubble,
  ReplyMode,
  ScriptOption,
} from '../types';
import {
  CHARACTER_PROFILES,
  EMOTION_META,
  QUICK_PROMPTS,
  getCharacterAvatarPath,
} from '../data/companionData';
import {
  extractDisplayAndStickers,
  sanitizeForSpeech,
  type CompanionStickerDef,
} from '../utils/stickerAndSpeech';
import { SafetyCrisisBanner } from './SafetyCrisisBanner';

interface ChatPanelProps {
  messages: ChatBubble[];
  gender: CharacterGender;
  femaleName: string;
  maleName: string;
  replyMode: ReplyMode;
  isLoading: boolean;
  playingMessageId: string | null;
  loadingVoiceMessageId?: string | null;
  onPlayVoice: (msg: ChatBubble) => void;
  onStopVoice: () => void;
  onQuickPrompt: (text: string) => void;
  onUndoMemory: (opId?: string) => void;
  onOpenSpeakerModal: () => void;
  onOpenDoc: (docId: string) => void;
  onSelectMessageCards: (msg: ChatBubble) => void;
  onRecallMessage?: (msg: ChatBubble) => void;
  onReeditMessage?: (msg: ChatBubble) => void;
  onEditMessage?: (msg: ChatBubble, newText: string, regenerate: boolean) => void;
  recalledDraft?: string | null;
  onRestoreRecalledDraft?: () => void;
}

const renderInlineMarkdown = (text: string): React.ReactNode[] => {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[#3A2823]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-[#7A635A]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-[#FFF3EB] text-[#B8593C] text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
};

const FormattedBubbleText: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm text-[#3E2F2B] leading-relaxed break-words">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('> ')) {
          return (
            <div
              key={idx}
              className="border-l-3 border-[#F2A68D] bg-[#FFF7F2] rounded-r-xl px-3 py-1.5 text-xs text-[#6B534B]"
            >
              {renderInlineMarkdown(trimmed.slice(2))}
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(trimmed)}</p>;
      })}
    </div>
  );
};

const CompanionStickerCard: React.FC<{
  sticker: CompanionStickerDef;
  gender: CharacterGender;
  charName: string;
}> = ({ sticker, gender, charName }) => (
  <div
    className={`inline-flex items-center gap-3 rounded-3xl border bg-gradient-to-br px-3.5 py-2.5 shadow-2xs select-none ${sticker.gradient} ${sticker.border}`}
  >
    <div className="relative shrink-0">
      <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center text-3xl leading-none">
        {sticker.emoji}
      </div>
      <img
        src={getCharacterAvatarPath(gender)}
        alt={charName}
        className="w-6 h-6 rounded-full bg-white border border-[#F0DCD0] object-contain p-0.5 absolute -bottom-1 -right-1 shadow-2xs"
      />
      <span className="text-xs absolute -top-1.5 -left-1 pointer-events-none">
        {sticker.accentEmoji}
      </span>
    </div>
    <div className="pr-1">
      <div className={`text-xs font-extrabold tracking-tight ${sticker.textColor}`}>
        {sticker.label}
      </div>
      <div className="text-[10px] text-[#8A736A] mt-0.5">{sticker.sublabel}</div>
    </div>
  </div>
);

const ScriptCardMini: React.FC<{ script: ScriptOption }> = ({ script }) => {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const badgeStyle =
    script.tier === 'steady'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : script.tier === 'flirty'
      ? 'bg-rose-50 text-rose-600 border-rose-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(script.message_text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-2xl border border-[#F0DDD0] bg-[#FFFDFB] p-3 space-y-2 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badgeStyle}`}
        >
          {script.tier_label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#FFF0E7] text-[#C85F42] hover:bg-[#FFE3D3] font-medium transition cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? '已复制' : '一键复制'}
        </button>
      </div>

      <p className="text-sm font-medium text-[#3B2C28] leading-relaxed bg-[#FFF7F2] rounded-xl px-3 py-2 border border-[#F5E4D9]">
        “{script.message_text}”
      </p>

      {(script.timing || script.tradeoff) && (
        <div className="text-[11px] text-[#7D665D] space-y-0.5">
          {script.timing && <div>⏰ 时机：{script.timing}</div>}
          {script.tradeoff && <div>⚖️ 代价：{script.tradeoff}</div>}
        </div>
      )}

      {(script.branch_positive || script.branch_ambiguous || script.branch_reject) && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] text-[#B66A4F] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            {expanded ? (
              <>
                收起后续分支 <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                查看对方积极 / 含糊 / 拒绝后续分支 <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>
          {expanded && (
            <div className="mt-1.5 space-y-1 text-[11px] text-[#69534B] bg-[#FAF4F0] rounded-xl p-2.5">
              {script.branch_positive && (
                <div>
                  <span className="font-semibold text-emerald-700">积极回应：</span>
                  {script.branch_positive}
                </div>
              )}
              {script.branch_ambiguous && (
                <div>
                  <span className="font-semibold text-amber-700">含糊/只回哈哈：</span>
                  {script.branch_ambiguous}
                </div>
              )}
              {script.branch_reject && (
                <div>
                  <span className="font-semibold text-rose-700">拒绝/冷淡：</span>
                  {script.branch_reject}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  gender,
  femaleName,
  maleName,
  replyMode,
  isLoading,
  playingMessageId,
  loadingVoiceMessageId,
  onPlayVoice,
  onStopVoice,
  onQuickPrompt,
  onUndoMemory,
  onOpenSpeakerModal,
  onOpenDoc,
  onSelectMessageCards,
  onRecallMessage,
  onReeditMessage,
  onEditMessage,
  recalledDraft,
  onRestoreRecalledDraft,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [expandedTextIds, setExpandedTextIds] = useState<Record<string, boolean>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    msg: ChatBubble;
  } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  const handleUserBubbleContextMenu = (
    e: React.MouseEvent,
    msg: ChatBubble
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 148;
    const menuH = 92;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
    setContextMenu({ x: Math.max(8, x), y: Math.max(8, y), msg });
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const activeName = gender === 'female' ? femaleName : maleName;
  const profile = CHARACTER_PROFILES[gender];

  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Warm Welcome State when no messages yet */}
      {messages.length === 0 && (
        <div className="max-w-xl mx-auto py-4 space-y-4">
          <div className="rounded-3xl bg-gradient-to-br from-[#FFF5EE] to-white border border-[#F2DFD2] p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <img
                src={getCharacterAvatarPath(gender)}
                alt={activeName}
                className="w-14 h-14 rounded-2xl bg-[#FFF7F2] border border-[#F0DCD0] object-contain p-1 shrink-0"
              />
              <div>
                <div className="font-bold text-base text-[#3E2F2B]">
                  {activeName} · 你的专属 Q 版情感军师
                </div>
                <p className="text-xs text-[#7D665D] mt-0.5 leading-relaxed">
                  {profile.greeting}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.title}
                  type="button"
                  onClick={() => onQuickPrompt(q.text)}
                  className="text-left rounded-2xl bg-white hover:bg-[#FFF8F3] border border-[#F0DDD0] p-3 transition group cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#4B3832] group-hover:text-[#D56649] transition">
                      {q.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFF0E7] text-[#C86446] font-medium">
                      {q.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8A736A] mt-1 line-clamp-2">
                    {q.text}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-center text-[#A18B81]">
            支持文字倾诉、表情包互动、上传聊天截图分析；回复支持温柔语音播报或纯文字展示。本服务为情感陪伴与关系决策辅助，不替代医疗诊断或专业法律意见。
          </p>
        </div>
      )}

      {/* Message Feed */}
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const isPlaying = playingMessageId === msg.id;
        const isVoiceLoading = loadingVoiceMessageId === msg.id && !isPlaying;
        const msgGender = msg.character_gender || gender;
        const msgName = msgGender === 'female' ? femaleName : maleName;
        const parsedDisplay = !isUser
          ? extractDisplayAndStickers(msg.text || '', msg.reply_sticker)
          : null;
        const cleanSpoken = sanitizeForSpeech(msg.spoken_text || msg.text || '');
        const estSeconds = Math.max(
          3,
          Math.min(55, Math.round(cleanSpoken.length / 4.5))
        );
        const showFullText =
          replyMode !== 'voice_first' || Boolean(expandedTextIds[msg.id]);

        if (isUser) {
          const isEditingThis = editingMsgId === msg.id;
          return (
            <div key={msg.id} className="flex justify-end group">
              <div
                onContextMenu={(e) => handleUserBubbleContextMenu(e, msg)}
                title="右键可撤回或重新编辑"
                className="max-w-[85%] sm:max-w-[75%] space-y-1.5 flex flex-col items-end"
              >
                {msg.sticker && (
                  <div
                    className={`rounded-2xl border px-4 py-2.5 flex items-center gap-2.5 shadow-2xs cursor-context-menu ${msg.sticker.bg} ${msg.sticker.border}`}
                  >
                    <span className="text-3xl leading-none">{msg.sticker.emoji}</span>
                    <div>
                      <div className="text-xs font-bold text-[#4B3933]">
                        {msg.sticker.label}
                      </div>
                      <div className="text-[10px] text-[#8E766C]">心情表情包</div>
                    </div>
                  </div>
                )}

                {msg.image_previews && msg.image_previews.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 justify-end cursor-context-menu">
                    {msg.image_previews.map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        alt="用户上传图片"
                        className="w-28 h-28 object-cover rounded-2xl border border-[#ECD8CB] shadow-xs"
                      />
                    ))}
                  </div>
                )}

                {isEditingThis ? (
                  <div className="w-full min-w-[260px] rounded-2xl bg-white border-2 border-[#F3A189] p-2.5 shadow-sm space-y-2">
                    <textarea
                      rows={3}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="w-full rounded-xl border border-[#ECD8CB] bg-[#FFFBF8] px-2.5 py-2 text-sm text-[#3E2F2B] focus:outline-none focus:ring-1 focus:ring-[#F39B82]"
                    />
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setEditingMsgId(null)}
                        className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg text-[11px] text-[#7D665D] hover:bg-[#F5EAE2] cursor-pointer"
                      >
                        <X className="w-3 h-3" /> 取消
                      </button>
                      <button
                        type="button"
                        disabled={!editDraft.trim()}
                        onClick={() => {
                          onEditMessage?.(msg, editDraft.trim(), false);
                          setEditingMsgId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FFF2EA] text-[#B8593C] text-[11px] font-semibold hover:bg-[#FFE4D4] disabled:opacity-45 cursor-pointer"
                      >
                        仅修改文字
                      </button>
                      <button
                        type="button"
                        disabled={!editDraft.trim() || isLoading}
                        onClick={() => {
                          onEditMessage?.(msg, editDraft.trim(), true);
                          setEditingMsgId(null);
                        }}
                        className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#FF8D76] to-[#FF6E91] text-white text-[11px] font-semibold disabled:opacity-45 cursor-pointer"
                      >
                        保存并重新回复
                      </button>
                    </div>
                  </div>
                ) : (
                  msg.text && (
                    <div className="rounded-3xl rounded-tr-md bg-gradient-to-br from-[#FF907A] to-[#FF7292] text-white px-4 py-2.5 text-sm leading-relaxed shadow-xs whitespace-pre-wrap break-words cursor-context-menu select-text">
                      {msg.text}
                    </div>
                  )
                )}

                {/* Always available even while model is loading (also accessible via Right-Click!) */}
                {!isEditingThis && (
                  <div className="flex items-center gap-2 text-[11px] text-[#A28A80] sm:opacity-65 group-hover:opacity-100 transition-opacity px-1">
                    {onRecallMessage && (
                      <button
                        type="button"
                        onClick={() => onRecallMessage(msg)}
                        className="inline-flex items-center gap-0.5 hover:text-rose-500 cursor-pointer"
                        title="立刻中止并撤回（也可右键气泡）"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>撤回</span>
                      </button>
                    )}
                    {(onReeditMessage || onEditMessage) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isLoading && onReeditMessage) {
                            onReeditMessage(msg);
                          } else if (msg.text && onEditMessage) {
                            setEditingMsgId(msg.id);
                            setEditDraft(msg.text);
                          } else if (onReeditMessage) {
                            onReeditMessage(msg);
                          }
                        }}
                        className="inline-flex items-center gap-0.5 hover:text-[#D56649] cursor-pointer"
                        title="撤回并重新编辑（也可右键气泡）"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>重新编辑</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        }

        // Assistant Q-character bubble
        const emoMeta =
          EMOTION_META[msg.character_emotion || 'idle_warm'];

        return (
          <div key={msg.id} className="flex items-start gap-2.5">
            <img
              src={getCharacterAvatarPath(msgGender)}
              alt={msgName}
              className="w-10 h-10 rounded-2xl bg-[#FFF6F0] border border-[#F0DDD0] object-contain p-0.5 shrink-0 mt-0.5 shadow-2xs"
            />

            <div className="flex-1 min-w-0 max-w-[90%] sm:max-w-[85%] space-y-2">
              {/* Name + Emotion badge + Voice button */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#4E3B35]">{msgName}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border ${emoMeta.color}`}
                >
                  {emoMeta.badgeEmoji} {emoMeta.label}
                </span>
                {msg.using_demo_fallback && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    内置体验模式
                  </span>
                )}
              </div>

              {/* Visual Q-Character Sticker Cards (shown in ALL modes, never raw text!) */}
              {parsedDisplay && parsedDisplay.stickers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {parsedDisplay.stickers.map((st) => (
                    <CompanionStickerCard
                      key={st.id}
                      sticker={st}
                      gender={msgGender}
                      charName={msgName}
                    />
                  ))}
                </div>
              )}

              {/* Voice Bubble Card (Always interactive in voice_first or voice_and_text; optional play button in text_only) */}
              {cleanSpoken && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      isPlaying || isVoiceLoading ? onStopVoice() : onPlayVoice(msg)
                    }
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border transition cursor-pointer shadow-2xs ${
                      isPlaying
                        ? 'bg-gradient-to-r from-[#FF8D76] to-[#FF7192] text-white border-transparent'
                        : isVoiceLoading
                        ? 'bg-[#FFF5EE] text-[#C85F42] border-[#F3CBB4]'
                        : 'bg-white hover:bg-[#FFF7F2] text-[#4E3B35] border-[#EFE0D5]'
                    }`}
                  >
                    {isPlaying ? (
                      <VolumeX className="w-4 h-4 shrink-0" />
                    ) : isVoiceLoading ? (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#E07558]" />
                    ) : (
                      <Volume2 className="w-4 h-4 shrink-0 text-[#E07558]" />
                    )}
                    <div className="flex items-center gap-0.5 h-3.5">
                      {[35, 70, 100, 55, 85, 40].map((h, i) => (
                        <span
                          key={i}
                          style={{
                            height: isPlaying ? undefined : `${h}%`,
                            animationDelay: `${i * 0.1}s`,
                          }}
                          className={`w-0.5 rounded-full ${
                            isPlaying ? 'bg-white voice-bar' : 'bg-[#E39A83]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-medium">
                      {isPlaying
                        ? '点击暂停播报'
                        : isVoiceLoading
                        ? '语音加载中...'
                        : `${estSeconds}″ 语音安慰`}
                    </span>
                  </button>

                  {replyMode === 'voice_first' && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTextIds((prev) => ({
                          ...prev,
                          [msg.id]: !prev[msg.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-xl bg-[#FFF6F0] text-[#7D665D] hover:bg-[#FFECE0] cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      {showFullText ? '收起文字' : '转文字查看'}
                    </button>
                  )}
                </div>
              )}

              {/* Text Message Bubble (cleaned of raw sticker codes & kaomoji) */}
              {showFullText && (parsedDisplay?.cleanText || msg.text) && (
                <div className="rounded-3xl rounded-tl-md bg-white border border-[#F0DFD3] px-4 py-3 shadow-2xs">
                  <FormattedBubbleText content={parsedDisplay?.cleanText || msg.text} />
                </div>
              )}

              {/* Safety Hard Guardrail Crisis Card */}
              {msg.crisis_alert?.triggered && (
                <SafetyCrisisBanner alert={msg.crisis_alert} />
              )}

              {/* Speaker Mapping Prompt if needed */}
              {msg.cards?.needs_speaker_mapping && (
                <button
                  type="button"
                  onClick={onOpenSpeakerModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#FFF2E8] hover:bg-[#FFE4D4] border border-[#F3CBB4] text-xs font-semibold text-[#C65D40] cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  立即锁定截图中的双方说话人
                </button>
              )}

              {/* Inline 3-Tier Script Cards */}
              {msg.cards && msg.cards.scripts.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-semibold text-[#8E7267] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#E88366]" />
                    可直接复制发送的话术方案
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {msg.cards.scripts.map((sc, idx) => (
                      <ScriptCardMini key={idx} script={sc} />
                    ))}
                  </div>
                </div>
              )}

              {/* Footer Meta Bar: Knowledge Refs + Sync to Notebook + Memory Undo */}
              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                {msg.cards && (
                  <button
                    type="button"
                    onClick={() => onSelectMessageCards(msg)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[#F8F1EC] hover:bg-[#EFE3DB] text-[#6D564E] font-medium cursor-pointer"
                  >
                    📋 在手账中查看完整拆解
                  </button>
                )}

                {msg.cards?.loaded_references?.map((ref) => (
                  <button
                    key={ref.doc_id}
                    type="button"
                    onClick={() => onOpenDoc(ref.doc_id)}
                    className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#FFF7F0] border border-[#F0DED2] text-[#8E6A5A] hover:bg-[#FFECE0] cursor-pointer"
                    title={`点击阅读内置知识库：${ref.title}（${ref.reason}）`}
                  >
                    <BookOpen className="w-3 h-3" />
                    <span className="truncate max-w-[140px]">{ref.title}</span>
                  </button>
                ))}
              </div>

              {/* Memory Update Notice + One-click Undo */}
              {msg.memory_notice?.updated && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50/90 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-800">
                  <span>🧠 {msg.memory_notice.summary}</span>
                  <button
                    type="button"
                    onClick={() => onUndoMemory(msg.memory_notice?.op_ids?.[0])}
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-700 font-semibold hover:bg-emerald-100 cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" /> 撤销
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Typing / Thinking indicator */}
      {isLoading && (
        <div className="flex items-center gap-2.5">
          <img
            src={getCharacterAvatarPath(gender)}
            alt={activeName}
            className="w-9 h-9 rounded-2xl bg-[#FFF6F0] border border-[#F0DDD0] object-contain p-0.5 animate-pulse"
          />
          <div className="rounded-3xl rounded-tl-md bg-white border border-[#F0DFD3] px-4 py-2.5 text-xs text-[#8E766C] flex items-center gap-2 shadow-2xs">
            <span className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F29A7E] animate-bounce" />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#F29A7E] animate-bounce"
                style={{ animationDelay: '0.15s' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#F29A7E] animate-bounce"
                style={{ animationDelay: '0.3s' }}
              />
            </span>
            <span>{activeName}正在接住你的情绪并翻看军师知识库...</span>
          </div>
        </div>
      )}

      {/* Recalled Notice Banner (like WeChat "重新编辑") */}
      {recalledDraft !== null && recalledDraft !== undefined && (
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F8EFEA] border border-[#EAD6C9] px-3.5 py-1 text-[11px] text-[#7D665D]">
            <span>你撤回了一条消息</span>
            {recalledDraft && onRestoreRecalledDraft && (
              <button
                type="button"
                onClick={onRestoreRecalledDraft}
                className="font-semibold text-[#D56649] hover:underline cursor-pointer"
              >
                重新编辑
              </button>
            )}
          </div>
        </div>
      )}

      {/* Right-Click Context Menu for User Messages (works even while model is loading!) */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-36 rounded-2xl bg-white border border-[#EDD5C6] shadow-xl py-1.5 text-xs text-[#4B3832]"
        >
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.msg;
              setContextMenu(null);
              onRecallMessage?.(target);
            }}
            className="w-full px-3.5 py-2 text-left hover:bg-[#FFF3EB] hover:text-rose-600 flex items-center gap-2 font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>撤回</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.msg;
              setContextMenu(null);
              if (onReeditMessage) {
                onReeditMessage(target);
              } else if (target.text) {
                setEditingMsgId(target.id);
                setEditDraft(target.text);
              }
            }}
            className="w-full px-3.5 py-2 text-left hover:bg-[#FFF3EB] hover:text-[#D56649] flex items-center gap-2 font-medium cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>重新编辑</span>
          </button>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
};
