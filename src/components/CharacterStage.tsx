import React, { useState } from 'react';
import { Volume2, VolumeX, Sparkles, Heart, ChevronDown, ChevronUp } from 'lucide-react';
import type { CharacterEmotion, CharacterGender } from '../types';
import {
  CHARACTER_PROFILES,
  EMOTION_META,
  getCharacterImagePath,
} from '../data/companionData';

interface CharacterStageProps {
  gender: CharacterGender;
  emotion: CharacterEmotion;
  femaleName: string;
  maleName: string;
  isLoading: boolean;
  isSpeaking: boolean;
  emotionIntensity: number;
  lastSpokenLine: string;
  onSelectGender: (g: CharacterGender) => void;
  onStopSpeaking: () => void;
  compactMobile?: boolean;
}

const TAP_QUOTES: Record<CharacterGender, string[]> = {
  female: [
    '我在听呢，慢慢说不着急呀～',
    '过来抱抱，你已经做得很棒啦！',
    '先不内耗啦，小暖陪你一起想办法 ✨',
    '深呼吸一下，你的感受很值得被看见 💗',
  ],
  male: [
    '别慌，我在呢，慢慢理顺就好。',
    '不用硬撑着，难受就说给我听。',
    '先稳住情绪，我们一起看清局势 ✨',
    '今天辛苦了，允许自己歇一会儿 🌤️',
  ],
};

export const CharacterStage: React.FC<CharacterStageProps> = ({
  gender,
  emotion,
  femaleName,
  maleName,
  isLoading,
  isSpeaking,
  emotionIntensity,
  lastSpokenLine,
  onSelectGender,
  onStopSpeaking,
  compactMobile = false,
}) => {
  const [tapQuote, setTapQuote] = useState<string | null>(null);
  const [showHeart, setShowHeart] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const profile = CHARACTER_PROFILES[gender];
  const displayName = gender === 'female' ? femaleName : maleName;
  const activeEmotion: CharacterEmotion = isLoading ? 'thinking' : emotion;
  const emotionMeta = EMOTION_META[activeEmotion];
  const imgSrc = getCharacterImagePath(gender, activeEmotion);

  const handlePatCharacter = () => {
    const pool = TAP_QUOTES[gender];
    const quote = pool[Math.floor(Math.random() * pool.length)];
    setTapQuote(quote);
    setShowHeart(true);
    window.setTimeout(() => setShowHeart(false), 900);
    window.setTimeout(() => {
      setTapQuote((curr) => (curr === quote ? null : curr));
    }, 3000);
  };

  // Compact mobile header stage
  if (compactMobile) {
    return (
      <div
        className="lg:hidden rounded-2xl border border-[#F0DDD0] shadow-xs overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${profile.accentFrom} 0%, ${profile.accentTo} 100%)`,
        }}
      >
        <div className="flex items-center justify-between px-3 py-2 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={handlePatCharacter}
              className="relative w-14 h-14 rounded-2xl bg-white border border-white shadow-xs flex items-center justify-center shrink-0 overflow-hidden active:scale-95 transition-transform"
              title="点我互动一下"
            >
              <img
                src={imgSrc}
                alt={displayName}
                className={`w-13 h-13 object-contain select-none ${
                  isSpeaking ? 'animate-talk-bounce' : 'animate-float-slow'
                }`}
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-sm text-[#3E2F2B] truncate">
                  {displayName}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full border font-medium ${emotionMeta.color}`}
                >
                  {emotionMeta.badgeEmoji} {emotionMeta.label}
                </span>
              </div>
              <p className="text-[11px] text-[#7D665D] truncate mt-0.5">
                {tapQuote || lastSpokenLine || profile.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSpeaking && (
              <button
                onClick={onStopSpeaking}
                className="px-2 py-1 rounded-full bg-rose-500 text-white text-[11px] flex items-center gap-1 shadow-xs"
              >
                <VolumeX className="w-3 h-3" /> 静音
              </button>
            )}
            <div className="flex bg-white rounded-full p-0.5 border border-[#ECD8CB]">
              <button
                onClick={() => onSelectGender('female')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                  gender === 'female'
                    ? 'bg-rose-400 text-white'
                    : 'text-[#7D665D]'
                }`}
              >
                女
              </button>
              <button
                onClick={() => onSelectGender('male')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                  gender === 'male'
                    ? 'bg-sky-500 text-white'
                    : 'text-[#7D665D]'
                }`}
              >
                男
              </button>
            </div>
            <button
              onClick={() => setMobileExpanded((v) => !v)}
              className="p-1.5 rounded-full bg-white text-[#6D564E] border border-[#F0DDD0]"
              aria-label="展开小人形象"
            >
              {mobileExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {mobileExpanded && (
          <div className="px-4 pb-3 flex flex-col items-center">
            <img
              src={imgSrc}
              alt={displayName}
              onClick={handlePatCharacter}
              className={`w-44 h-44 object-contain cursor-pointer ${
                isSpeaking ? 'animate-talk-bounce' : 'animate-float-slow'
              }`}
            />
          </div>
        )}
      </div>
    );
  }

  // Zero-lag GPU-optimized Desktop Healing Stage (zero backdrop-blur / zero animated blur-3xl / zero animated drop-shadow)
  const haloColor =
    activeEmotion === 'serious_care'
      ? 'rgba(167, 243, 208, 0.55)'
      : activeEmotion === 'comfort_hug'
      ? 'rgba(254, 205, 211, 0.65)'
      : activeEmotion === 'thinking'
      ? 'rgba(221, 214, 254, 0.55)'
      : gender === 'female'
      ? 'rgba(255, 213, 200, 0.58)'
      : 'rgba(199, 232, 255, 0.58)';

  const poseTransform =
    activeEmotion === 'thinking'
      ? 'rotate(-2.5deg)'
      : activeEmotion === 'listen'
      ? 'rotate(2deg)'
      : activeEmotion === 'comfort_hug'
      ? 'scale(1.04)'
      : 'scale(1)';

  return (
    <aside
      className="hidden lg:flex flex-col rounded-3xl border border-[#F0DDD0] shadow-sm overflow-hidden h-full"
      style={{
        background: `linear-gradient(165deg, ${profile.accentFrom} 0%, #FFFFFF 55%, ${profile.accentTo} 100%)`,
      }}
    >
      {/* Top Character Gender Switcher */}
      <div className="p-4 pb-2">
        <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-2xl border border-[#EFE0D5] shadow-2xs">
          <button
            onClick={() => onSelectGender('female')}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              gender === 'female'
                ? 'bg-gradient-to-r from-[#FF9A8B] to-[#FF7B9C] text-white shadow-xs'
                : 'text-[#7C665E] hover:bg-[#FFF4EE]'
            }`}
          >
            <span>🎀</span>
            <span>{femaleName} · 女生版</span>
          </button>
          <button
            onClick={() => onSelectGender('male')}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              gender === 'male'
                ? 'bg-gradient-to-r from-[#66B2FF] to-[#56C6B9] text-white shadow-xs'
                : 'text-[#7C665E] hover:bg-[#EFF7FF]'
            }`}
          >
            <span>🌟</span>
            <span>{maleName} · 男生版</span>
          </button>
        </div>
      </div>

      {/* Emotion Status Pill */}
      <div className="px-4 flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border font-medium ${emotionMeta.color}`}
        >
          <span>{emotionMeta.badgeEmoji}</span>
          <span>{isLoading ? '正在认真思考...' : emotionMeta.label}</span>
        </span>
        {isSpeaking ? (
          <button
            onClick={onStopSpeaking}
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>播报中 · 停止</span>
          </button>
        ) : (
          <span className="text-[11px] text-[#9A847A] flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> 轻点小人互动
          </span>
        )}
      </div>

      {/* Main Q-Version Character Interactive Canvas */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-2 min-h-[300px]">
        {/* Pure radial-gradient halo (zero GPU blur cost!) */}
        <div
          className="absolute w-72 h-72 rounded-full pointer-events-none transition-colors duration-500"
          style={{
            background: `radial-gradient(circle, ${haloColor} 0%, rgba(255,255,255,0) 70%)`,
          }}
        />

        {/* Emotion-specific adorable floating badge prop */}
        <div className="absolute top-6 right-5 z-20 pointer-events-none select-none flex items-center gap-1 px-2.5 py-1 rounded-2xl bg-white border border-[#F0DDD0] shadow-xs text-xs font-semibold text-[#5A443C]">
          <span className="text-base leading-none">{emotionMeta.particle}</span>
          <span>
            {activeEmotion === 'comfort_hug'
              ? '抱抱你～'
              : activeEmotion === 'thinking'
              ? '翻手账中...'
              : activeEmotion === 'playful_cheer'
              ? '交给我吧！'
              : activeEmotion === 'listen'
              ? '认真听呢'
              : activeEmotion === 'serious_care'
              ? '安全第一'
              : '陪着你呢'}
          </span>
        </div>

        {/* Tap Heart feedback */}
        {showHeart && (
          <div className="absolute top-1/4 z-20 pointer-events-none text-rose-400 animate-bounce">
            <Heart className="w-6 h-6 fill-rose-400" />
          </div>
        )}

        {/* Floating Tap Speech Bubble */}
        {tapQuote && (
          <div className="absolute top-2 z-20 max-w-[230px] bg-white border border-[#F0D8C9] text-[#4E3B35] text-xs px-3.5 py-2 rounded-2xl shadow-md text-center">
            {tapQuote}
          </div>
        )}

        {/* Character Sprite — pure GPU transform, zero shadow re-rasterization */}
        <button
          type="button"
          onClick={handlePatCharacter}
          style={{ transform: poseTransform }}
          className="relative z-10 focus:outline-none cursor-pointer active:scale-95 transition-transform duration-300"
          title="摸摸头～"
        >
          <img
            src={imgSrc}
            alt={`${displayName} - ${emotionMeta.label}`}
            className={`w-64 h-64 xl:w-72 xl:h-72 object-contain select-none ${
              isSpeaking ? 'animate-talk-bounce' : 'animate-float-slow'
            }`}
          />
        </button>

        {/* Static cushion ellipse */}
        <div
          className="w-36 h-3.5 rounded-full -mt-3 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(190,148,128,0.28) 0%, rgba(190,148,128,0) 75%)',
          }}
        />

        {/* Live Voice Equalizer when Speaking */}
        {isSpeaking && (
          <div className="mt-3 flex items-center gap-1 h-6 px-3 py-1 rounded-full bg-white border border-[#F1DDD0] shadow-2xs">
            {[0, 0.15, 0.3, 0.1, 0.25, 0.05].map((delay, i) => (
              <span
                key={i}
                style={{ animationDelay: `${delay}s` }}
                className={`w-1 h-3 rounded-full voice-bar ${
                  gender === 'female' ? 'bg-rose-400' : 'bg-sky-400'
                }`}
              />
            ))}
            <span className="text-[11px] text-[#6D564E] ml-1.5 font-medium">
              温柔语音播报中...
            </span>
          </div>
        )}
      </div>

      {/* Bottom Info Card + Mood Intensity Meter */}
      <div className="p-4 pt-2">
        <div className="bg-white rounded-2xl p-3.5 border border-[#F2E2D6] shadow-2xs space-y-2.5">
          <div>
            <h2 className="font-bold text-base text-[#3E2F2B] flex items-center gap-1.5">
              {displayName}
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#FFF2E8] text-[#B86A4B]">
                {profile.title}
              </span>
            </h2>
            <p className="text-xs text-[#846E65] mt-0.5">{profile.tagline}</p>
          </div>

          <div className="pt-1.5 border-t border-[#F6EAE2]">
            <div className="flex items-center justify-between text-[11px] text-[#7D665D] mb-1">
              <span>当前情绪波动感知</span>
              <span className="font-semibold text-[#5A443C]">
                {emotionIntensity} / 10
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#F5EAE2] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(8, emotionIntensity * 10)}%`,
                  background:
                    emotionIntensity >= 8
                      ? 'linear-gradient(90deg, #FB7185, #EF4444)'
                      : emotionIntensity >= 5
                      ? 'linear-gradient(90deg, #FDBA74, #FB7185)'
                      : 'linear-gradient(90deg, #86EFAC, #60A5FA)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
