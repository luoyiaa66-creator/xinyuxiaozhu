import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Volume2,
  VolumeX,
  Send,
  RefreshCw,
  ArrowLeft,
  MessageSquarePlus,
  Loader2,
} from 'lucide-react';
import type {
  CharacterGender,
  DuoTranscriptEntry,
  SessionItem,
} from '../types';
import {
  EMOTION_META,
  getCharacterAvatarPath,
  getCharacterImagePath,
} from '../data/companionData';
import { extractDisplayAndStickers } from '../utils/stickerAndSpeech';
import { api } from '../api/client';

interface DuoInteractionViewProps {
  sessions: SessionItem[];
  femaleName: string;
  maleName: string;
  defaultTopicHint: string;
  autoSpeak: boolean;
  onExitDuo: () => void;
  onSpeakLine: (
    id: string,
    text: string,
    gender: CharacterGender
  ) => Promise<void>;
  onStopVoice: () => void;
  playingId: string | null;
}

export const DuoInteractionView: React.FC<DuoInteractionViewProps> = ({
  sessions,
  femaleName,
  maleName,
  defaultTopicHint,
  autoSpeak,
  onExitDuo,
  onSpeakLine,
  onStopVoice,
  playingId,
}) => {
  const [sessionAId, setSessionAId] = useState(
    () => sessions[0]?.session_id || ''
  );
  const [sessionBId, setSessionBId] = useState(
    () =>
      sessions.find((s) => s.session_id !== sessions[0]?.session_id)
        ?.session_id ||
      sessions[0]?.session_id ||
      ''
  );
  const [topic, setTopic] = useState(
    defaultTopicHint || '对方最近忽冷忽热，我心里很委屈又不敢问，怕一问就把关系推远了…'
  );
  const [interjection, setInterjection] = useState('');
  const [transcript, setTranscript] = useState<DuoTranscriptEntry[]>([]);
  const [takeaway, setTakeaway] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<'A' | 'B' | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessions.some((s) => s.session_id === sessionAId) && sessions[0]) {
      setSessionAId(sessions[0].session_id);
    }
    if (!sessions.some((s) => s.session_id === sessionBId)) {
      const other =
        sessions.find((s) => s.session_id !== sessionAId) || sessions[0];
      if (other) setSessionBId(other.session_id);
    }
  }, [sessions, sessionAId, sessionBId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, loading]);

  const sessA = sessions.find((s) => s.session_id === sessionAId) || sessions[0];
  const sessB = sessions.find((s) => s.session_id === sessionBId) || sessions[1] || sessions[0];

  const runExchange = async (userSay = '') => {
    if (!sessA || !sessB || !topic.trim() || loading) return;
    setLoading(true);
    setError(null);
    onStopVoice();

    const nextHistory = [...transcript];
    if (userSay.trim()) {
      nextHistory.push({
        speaker_slot: 'user',
        speaker_name: '我',
        character_gender: null,
        persona_label: '客户插话',
        emotion: 'idle_warm',
        text: userSay.trim(),
      });
      setTranscript(nextHistory);
      setInterjection('');
    }

    try {
      const res = await api.duoInteract({
        session_a_id: sessA.session_id,
        session_b_id: sessB.session_id,
        topic: topic.trim(),
        user_interjection: userSay.trim(),
        history: nextHistory,
        rounds: 1,
      });

      const merged = [...nextHistory, ...res.new_turns];
      setTranscript(merged);
      if (res.joint_takeaway) setTakeaway(res.joint_takeaway);

      // Optional auto-play first newly generated turn smoothly (user can click any bubble to play sequentially)
      if (autoSpeak && res.new_turns.length > 0) {
        const first = res.new_turns[0];
        const firstIdx = nextHistory.length;
        setActiveSlot(first.speaker_slot === 'B' ? 'B' : 'A');
        await onSpeakLine(
          `duo-${firstIdx}`,
          first.text,
          first.character_gender || 'female'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '双人交流请求失败');
    } finally {
      setLoading(false);
    }
  };

  if (!sessA || !sessB) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#7D665D]">
        请先在左侧新建至少两个会话，即可开启双人物性格交流～
      </div>
    );
  }

  const nameA = sessA.character_gender === 'female' ? femaleName : maleName;
  const nameB = sessB.character_gender === 'female' ? femaleName : maleName;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-white rounded-3xl border border-[#F0DDD0] shadow-sm overflow-hidden">
      {/* Top Duo Room Bar */}
      <div className="px-4 py-3 border-b border-[#F2E2D7] bg-gradient-to-r from-[#FFF3EA] via-[#FFF9F4] to-[#EFF7FF] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onStopVoice();
              onExitDuo();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-[#ECD8CB] text-xs font-semibold text-[#6D564E] hover:bg-[#FFF5EE] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回单聊
          </button>
          <div>
            <h2 className="font-bold text-sm text-[#3E2F2B] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#E0765A]" />
              双人物性格交流室（可选圆桌）
            </h2>
            <p className="text-[11px] text-[#8E766C]">
              让两个会话的角色带着各自性格与聊天上下文互相讨论，给你双视角安慰与点拨
            </p>
          </div>
        </div>

        {playingId && (
          <button
            type="button"
            onClick={onStopVoice}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-medium cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" /> 停止播报
          </button>
        )}
      </div>

      {/* Dual Character Stage + Session Pickers */}
      <div className="px-4 py-3 border-b border-[#F4E6DC] bg-[#FFFDFB]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Character A */}
          <div
            className={`rounded-2xl border p-2.5 flex items-center gap-3 transition-colors ${
              activeSlot === 'A' && playingId
                ? 'bg-rose-50/70 border-rose-300'
                : 'bg-[#FFF8F4] border-[#F1DFD3]'
            }`}
          >
            <img
              src={getCharacterImagePath(sessA.character_gender)}
              alt={nameA}
              className={`w-16 h-16 object-contain shrink-0 ${
                activeSlot === 'A' && playingId
                  ? 'animate-talk-bounce'
                  : 'animate-float-slow'
              }`}
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-[10px] font-bold text-[#C86446]">
                角色 A · {sessA.persona_label}
              </div>
              <select
                value={sessionAId}
                onChange={(e) => {
                  setSessionAId(e.target.value);
                  setTranscript([]);
                  setTakeaway('');
                }}
                className="w-full rounded-xl border border-[#E7D4C7] bg-white px-2 py-1 text-xs font-semibold text-[#3E2F2B]"
              >
                {sessions.map((s) => (
                  <option key={s.session_id} value={s.session_id}>
                    {s.title}（{s.persona_label}）
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Character B */}
          <div
            className={`rounded-2xl border p-2.5 flex items-center gap-3 transition-colors ${
              activeSlot === 'B' && playingId
                ? 'bg-sky-50/70 border-sky-300'
                : 'bg-[#F5FAFF] border-[#DCEAF8]'
            }`}
          >
            <img
              src={getCharacterImagePath(sessB.character_gender)}
              alt={nameB}
              className={`w-16 h-16 object-contain shrink-0 ${
                activeSlot === 'B' && playingId
                  ? 'animate-talk-bounce'
                  : 'animate-float-slow'
              }`}
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-[10px] font-bold text-sky-700">
                角色 B · {sessB.persona_label}
              </div>
              <select
                value={sessionBId}
                onChange={(e) => {
                  setSessionBId(e.target.value);
                  setTranscript([]);
                  setTakeaway('');
                }}
                className="w-full rounded-xl border border-[#CFE0F5] bg-white px-2 py-1 text-xs font-semibold text-[#3E2F2B]"
              >
                {sessions.map((s) => (
                  <option key={s.session_id} value={s.session_id}>
                    {s.title}（{s.persona_label}）
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Topic Bar */}
        <div className="mt-2.5 flex items-center gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="输入想让两位性格不同的小人一起讨论的情感议题..."
            className="flex-1 rounded-xl border border-[#ECD8CB] bg-white px-3 py-2 text-xs text-[#3E2F2B] focus:outline-none focus:ring-2 focus:ring-[#F5A88E]/60"
          />
          <button
            type="button"
            disabled={loading || !topic.trim()}
            onClick={() => runExchange('')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF8D76] to-[#FF6E91] text-white text-xs font-semibold shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : transcript.length > 0 ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{transcript.length > 0 ? '再聊一轮' : '开始双人交流'}</span>
          </button>
        </div>
      </div>

      {/* Duo Conversation Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-[#FFFBF8]">
        {transcript.length === 0 && !loading && (
          <div className="max-w-md mx-auto text-center py-8 space-y-2">
            <div className="text-3xl">💬✨</div>
            <div className="font-bold text-sm text-[#4B3832]">
              选择上面两个会话，点「开始双人交流」
            </div>
            <p className="text-xs text-[#8E766C] leading-relaxed">
              例如让「温柔治愈派 · {femaleName}」和「清醒理性派 · {maleName}」带着各自会话的性格与上下文直接对话，先接住委屈、再碰撞出清醒解法。
            </p>
          </div>
        )}

        {transcript.map((turn, idx) => {
          if (turn.speaker_slot === 'user') {
            return (
              <div key={idx} className="flex justify-center">
                <div className="rounded-full bg-[#FFF0E7] border border-[#F2CBB8] px-4 py-1.5 text-xs text-[#B8593C] font-medium">
                  🙋 我插话说：{turn.text}
                </div>
              </div>
            );
          }

          const isB = turn.speaker_slot === 'B';
          const gender = turn.character_gender || (isB ? 'male' : 'female');
          const idKey = `duo-${idx}`;
          const isThisPlaying = playingId === idKey;
          const emo = EMOTION_META[turn.emotion || 'idle_warm'];
          const parsedTurn = extractDisplayAndStickers(turn.text || '');

          return (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${isB ? 'flex-row-reverse' : ''}`}
            >
              <img
                src={getCharacterAvatarPath(gender)}
                alt={turn.speaker_name}
                className="w-10 h-10 rounded-2xl bg-white border border-[#EFE0D5] object-contain p-0.5 shrink-0"
              />
              <div
                className={`max-w-[82%] space-y-1 flex flex-col ${
                  isB ? 'items-end' : 'items-start'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-[#4B3832]">
                    {turn.speaker_name}
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-white border border-[#EFE0D5] text-[#8E766C]">
                    {turn.persona_label}
                  </span>
                  <span className="text-[10px] text-[#9A847A]">
                    {emo.badgeEmoji}
                  </span>
                </div>

                {parsedTurn.stickers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {parsedTurn.stickers.map((st) => (
                      <div
                        key={st.id}
                        className={`inline-flex items-center gap-2 rounded-2xl border bg-gradient-to-br px-2.5 py-1.5 shadow-2xs ${st.gradient} ${st.border}`}
                      >
                        <span className="text-xl leading-none">{st.emoji}</span>
                        <span className={`text-[11px] font-bold ${st.textColor}`}>
                          {st.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed border shadow-2xs ${
                    isB
                      ? 'rounded-tr-sm bg-[#F2F8FF] border-[#D6E6F9] text-[#2D3E52]'
                      : 'rounded-tl-sm bg-white border-[#F0DFD3] text-[#3E2F2B]'
                  }`}
                >
                  {parsedTurn.cleanText || turn.text}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isThisPlaying) {
                      onStopVoice();
                    } else {
                      setActiveSlot(isB ? 'B' : 'A');
                      onSpeakLine(idKey, turn.text, gender);
                    }
                  }}
                  className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer ${
                    isThisPlaying
                      ? 'bg-rose-500 text-white border-rose-500'
                      : 'bg-white text-[#7D665D] border-[#EFE0D5] hover:bg-[#FFF3EB]'
                  }`}
                >
                  {isThisPlaying ? (
                    <VolumeX className="w-3 h-3" />
                  ) : (
                    <Volume2 className="w-3 h-3 text-[#DF7458]" />
                  )}
                  <span>{isThisPlaying ? '停止播放' : '听TA说'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {takeaway && (
          <div className="rounded-2xl bg-gradient-to-r from-[#FFF5EC] to-[#F3F8FF] border border-[#ECCFC0] p-3 text-xs text-[#4B3832]">
            <div className="font-bold text-[#C25C3E] mb-1">
              ✨ 双性格碰撞共识建议
            </div>
            <p className="leading-relaxed">{takeaway}</p>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* User Interjection Bar */}
      <div className="px-4 py-2.5 border-t border-[#F2E2D7] bg-white flex items-center gap-2">
        <MessageSquarePlus className="w-4 h-4 text-[#B86A4B] shrink-0" />
        <input
          value={interjection}
          onChange={(e) => setInterjection(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && interjection.trim()) {
              e.preventDefault();
              runExchange(interjection);
            }
          }}
          placeholder="随时插一句话引导两位小人继续聊（例如：可是我还是怕他冷掉怎么办？）"
          className="flex-1 rounded-xl border border-[#ECD8CB] bg-[#FFFBF8] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#F5A88E]/60"
        />
        <button
          type="button"
          disabled={loading || !interjection.trim()}
          onClick={() => runExchange(interjection)}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FF8277] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" /> 插话继续
        </button>
      </div>
    </div>
  );
};
