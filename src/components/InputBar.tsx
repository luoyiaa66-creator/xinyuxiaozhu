import React, { useRef, useState } from 'react';
import {
  Send,
  Smile,
  ImagePlus,
  Volume2,
  MessageSquareText,
  Radio,
  X,
  Theater,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  ImageAttachment,
  ReplyMode,
  SpeakerMapping,
  StickerItem,
} from '../types';
import { STICKER_PACK } from '../data/companionData';

interface InputBarProps {
  replyMode: ReplyMode;
  onChangeReplyMode: (mode: ReplyMode) => void;
  roleplayMode: boolean;
  onToggleRoleplay: () => void;
  speakerMapping: SpeakerMapping | null;
  onOpenSpeakerModal: () => void;
  disabled: boolean;
  draftText?: string | null;
  onConsumedDraft?: () => void;
  onSend: (payload: {
    text: string;
    sticker: StickerItem | null;
    images: ImageAttachment[];
  }) => void;
}

const STICKER_TABS: { key: StickerItem['category']; label: string }[] = [
  { key: 'comfort', label: '🥺 求安慰' },
  { key: 'love', label: '💓 心动暧昧' },
  { key: 'tangled', label: '🤔 纠结拆解' },
  { key: 'mood', label: '🌙 心情打卡' },
];

export const InputBar: React.FC<InputBarProps> = ({
  replyMode,
  onChangeReplyMode,
  roleplayMode,
  onToggleRoleplay,
  speakerMapping,
  onOpenSpeakerModal,
  disabled,
  draftText,
  onConsumedDraft,
  onSend,
}) => {
  const [text, setText] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const [stickerTab, setStickerTab] = useState<StickerItem['category']>('comfort');
  const [selectedSticker, setSelectedSticker] = useState<StickerItem | null>(null);
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (draftText !== null && draftText !== undefined) {
      setText(draftText);
      onConsumedDraft?.();
      window.setTimeout(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }, 20);
    }
  }, [draftText, onConsumedDraft]);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        setImages((prev) => [
          ...prev.slice(0, 3),
          {
            filename: file.name,
            mime_type: file.type || 'image/png',
            data_base64: result,
            preview_url: result,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSubmit = () => {
    if (disabled) return;
    if (!text.trim() && !selectedSticker && images.length === 0) return;
    onSend({
      text: text.trim(),
      sticker: selectedSticker,
      images,
    });
    setText('');
    setSelectedSticker(null);
    setImages([]);
    setShowStickers(false);
  };

  const handleQuickSendSticker = (sticker: StickerItem) => {
    if (text.trim() || images.length > 0) {
      setSelectedSticker(sticker);
      setShowStickers(false);
    } else {
      onSend({ text: '', sticker, images: [] });
      setShowStickers(false);
    }
  };

  return (
    <div className="relative border-t border-[#F1DFD3] bg-white px-3 sm:px-4 pt-2.5 pb-3 rounded-b-3xl">
      {/* Sticker & Emoji Pack Drawer */}
      <AnimatePresence>
        {showStickers && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            className="absolute left-3 right-3 bottom-full mb-2 z-30 rounded-2xl bg-white border border-[#F0DCD0] shadow-xl p-3"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {STICKER_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setStickerTab(t.key)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                      stickerTab === t.key
                        ? 'bg-[#FF8C7A] text-white shadow-2xs'
                        : 'bg-[#FFF5EE] text-[#7D665D] hover:bg-[#FFEAE0]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowStickers(false)}
                className="p-1 rounded-full hover:bg-[#F7ECE6] text-[#8E766C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STICKER_PACK.filter((s) => s.category === stickerTab).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleQuickSendSticker(s)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border ${s.bg} ${s.border} hover:scale-[1.03] active:scale-95 transition cursor-pointer`}
                >
                  <span className="text-2xl leading-none">{s.emoji}</span>
                  <span className="text-xs font-semibold text-[#4B3933] mt-1.5">
                    {s.label}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#9A847A] mt-2 text-center">
              轻点表情包即可直接发送，或先打字再搭配表情包一起发给小人～
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toolbar: Reply Mode Toggle + Roleplay + Speaker Mapping */}
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <div className="flex items-center gap-1 bg-[#FFF5EE] p-0.5 rounded-full border border-[#F1DFD2]">
          <button
            type="button"
            onClick={() => onChangeReplyMode('voice_and_text')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
              replyMode === 'voice_and_text'
                ? 'bg-white text-[#D06245] shadow-2xs'
                : 'text-[#846E65] hover:text-[#5B453E]'
            }`}
            title="同时显示文字并自动播报语音"
          >
            <Volume2 className="w-3 h-3" />
            <span>语音+文字</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeReplyMode('voice_first')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
              replyMode === 'voice_first'
                ? 'bg-white text-[#D06245] shadow-2xs'
                : 'text-[#846E65] hover:text-[#5B453E]'
            }`}
            title="治愈语音条优先展示，随时可点开文字"
          >
            <Radio className="w-3 h-3" />
            <span>语音条优先</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeReplyMode('text_only')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
              replyMode === 'text_only'
                ? 'bg-white text-[#D06245] shadow-2xs'
                : 'text-[#846E65] hover:text-[#5B453E]'
            }`}
            title="静音纯文字回复（仍可单条点击朗读）"
          >
            <MessageSquareText className="w-3 h-3" />
            <span>仅文字</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleRoleplay}
            title={
              roleplayMode
                ? '当前小人正在扮演对方陪你实战演练，点击退出恢复正常军师模式'
                : '开启后小人将暂时扮演你的聊天对象，陪你一轮一句实战模拟与复盘'
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
              roleplayMode
                ? 'bg-violet-500 text-white border-violet-500 shadow-xs'
                : 'bg-white text-[#6D564E] border-[#ECD8CB] hover:bg-[#FFF6F0]'
            }`}
          >
            <Theater className="w-3 h-3" />
            <span>{roleplayMode ? '退出陪练（演练中）' : '开启陪练'}</span>
          </button>
          {speakerMapping?.confirmed && (
            <button
              type="button"
              onClick={onOpenSpeakerModal}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
              title="修改说话人映射"
            >
              <Users className="w-3 h-3" />
              <span>已锁定说话人</span>
            </button>
          )}
        </div>
      </div>

      {/* Pending Attachments Preview */}
      {(selectedSticker || images.length > 0) && (
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          {selectedSticker && (
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${selectedSticker.bg} ${selectedSticker.border}`}
            >
              <span>{selectedSticker.emoji}</span>
              <span className="font-medium">{selectedSticker.label}</span>
              <button
                type="button"
                onClick={() => setSelectedSticker(null)}
                className="text-[#8E766C] hover:text-rose-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {images.map((img, idx) => (
            <div key={idx} className="relative group">
              <img
                src={img.preview_url}
                alt={img.filename}
                className="w-12 h-12 rounded-xl object-cover border border-[#EBD6C9] shadow-2xs"
              />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xs cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Text & Action Controls */}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setShowStickers((v) => !v)}
          className={`p-2.5 rounded-2xl border transition shrink-0 cursor-pointer ${
            showStickers
              ? 'bg-[#FFE8DC] border-[#F4A78B] text-[#D06245]'
              : 'bg-[#FFF7F2] border-[#EFE0D5] text-[#7D665D] hover:bg-[#FFEEE4]'
          }`}
          title="发送心情表情包"
        >
          <Smile className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2.5 rounded-2xl bg-[#FFF7F2] border border-[#EFE0D5] text-[#7D665D] hover:bg-[#FFEEE4] transition shrink-0 cursor-pointer"
          title="上传日常照片、宠物图或聊天截图"
        >
          <ImagePlus className="w-5 h-5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFilesSelected}
        />

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              roleplayMode
                ? '用你平时的口吻回一句试试，我来陪你演练复盘...'
                : '说说此刻的委屈、纠结，或贴一句不知道怎么回的话...'
            }
            className="w-full resize-none rounded-2xl border border-[#ECD8CB] bg-[#FFFBF8] px-3.5 py-2.5 text-sm text-[#3E2F2B] placeholder:text-[#A99288] focus:outline-none focus:ring-2 focus:ring-[#F7A88F]/60 focus:border-[#F29A7E] max-h-32 leading-relaxed"
          />
        </div>

        <button
          type="button"
          disabled={disabled || (!text.trim() && !selectedSticker && images.length === 0)}
          onClick={handleSubmit}
          className="p-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#FF8D76] to-[#FF6E91] text-white font-medium text-sm shadow-sm hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">发送</span>
        </button>
      </div>
    </div>
  );
};
