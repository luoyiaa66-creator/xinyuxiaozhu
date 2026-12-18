import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings2,
  BookMarked,
  Clock,
  RotateCcw,
  Sparkles,
  PanelLeft,
  MessageCircleHeart,
  FolderHeart,
  UserRound,
  CalendarDays,
  Loader2,
} from 'lucide-react';
import type {
  CharacterEmotion,
  CharacterGender,
  ChatBubble,
  DailyMemoryItem,
  ImageAttachment,
  MemoryStatus,
  PersonaPreset,
  RelationshipObject,
  ReplyMode,
  SessionItem,
  SpeakerMapping,
  StickerItem,
  StructuredCounselingCards,
} from './types';
import { api } from './api/client';
import { disconnect } from './connection';
import { CharacterStage } from './components/CharacterStage';
import { ChatPanel } from './components/ChatPanel';
import { InputBar } from './components/InputBar';
import { CounselorNotebook } from './components/CounselorNotebook';
import { SpeakerMappingModal } from './components/SpeakerMappingModal';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { DuoInteractionView } from './components/DuoInteractionView';
import { ConnectScreen } from './components/ConnectScreen';
import { getCharacterAvatarPath } from './data/companionData';
import { sanitizeForSpeech, splitSpeechChunks } from './utils/stickerAndSpeech';

const DEFAULT_MEMORY_STATUS: MemoryStatus = {
  exists: false,
  consent_enabled: false,
  consent_at: null,
  paused: false,
  policy_version: '1',
  memory_count: 0,
  undo_count: 0,
};

const DEFAULT_PRESETS: PersonaPreset[] = [
  { key: 'warm_healing', label: '温柔治愈派', desc: '细腻共情、柔和安抚' },
  { key: 'rational_mentor', label: '清醒理性派', desc: '逻辑清晰、拆解利弊' },
  { key: 'cheerful_sunshine', label: '元气小太阳', desc: '积极明快、松弛打气' },
  { key: 'protective_honest', label: '护短直球派', desc: '坚定护自尊守边界' },
  { key: 'gentle_listener', label: '树洞倾听派', desc: '安静陪伴、温和引导' },
];

type MobileTab = 'chat' | 'sessions' | 'notebook' | 'me';

export function App() {
  const [connected, setConnected] = useState(false);

  // Mobile App Bottom Nav state
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');

  // Workspace & Session state
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [personaPresets, setPersonaPresets] = useState<PersonaPreset[]>(DEFAULT_PRESETS);
  const [sessionId, setSessionId] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [duoMode, setDuoMode] = useState(false);

  const [gender, setGender] = useState<CharacterGender>('female');
  const [emotion, setEmotion] = useState<CharacterEmotion>('idle_warm');
  const [emotionIntensity, setEmotionIntensity] = useState(4);
  const [replyMode, setReplyMode] = useState<ReplyMode>('voice_and_text');
  const [roleplayMode, setRoleplayMode] = useState(false);
  const [roleplayScene, setRoleplayScene] = useState<string | null>(null);

  const [femaleName, setFemaleName] = useState('小暖');
  const [maleName, setMaleName] = useState('小屿');
  const [llmModel, setLlmModel] = useState('');
  const [ttsSpeed, setTtsSpeed] = useState(1.15);
  const [knowledgeCount, setKnowledgeCount] = useState(43);

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [activeCards, setActiveCards] = useState<StructuredCounselingCards | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [objects, setObjects] = useState<RelationshipObject[]>([
    { subject_id: 'obj-a', display_label: '对象A', fields: {} },
  ]);
  const [activeSubjectId, setActiveSubjectId] = useState('obj-a');
  const [memoryStatus, setMemoryStatus] = useState<MemoryStatus>(DEFAULT_MEMORY_STATUS);
  const [dailyMemoryDays, setDailyMemoryDays] = useState<DailyMemoryItem[]>([]);
  const [memoryFolderLabel, setMemoryFolderLabel] = useState('memory/');

  const [speakerMapping, setSpeakerMapping] = useState<SpeakerMapping | null>(null);
  const [speakerModalOpen, setSpeakerModalOpen] = useState(false);
  const [externalDocId, setExternalDocId] = useState<string | null>(null);
  const [recalledDraft, setRecalledDraft] = useState<string | null>(null);
  const [inputDraftToRestore, setInputDraftToRestore] = useState<string | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);

  const speakTokenRef = useRef(0);
  const ttsSpeedRef = useRef(1.15);
  const chatAbortRef = useRef<AbortController | null>(null);
  const chatTokenRef = useRef(0);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [loadingVoiceMessageId, setLoadingVoiceMessageId] = useState<string | null>(null);

  const stopVoice = useCallback(() => {
    speakTokenRef.current += 1;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLoadingVoiceMessageId(null);
    setPlayingMessageId(null);
  }, []);

  const abortPendingChat = useCallback(() => {
    chatTokenRef.current += 1;
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const changeConnection = useCallback(() => {
    abortPendingChat();
    stopVoice();
    disconnect();
    setConnected(false);
    setMessages([]);
    setSessions([]);
    setSessionId('');
    setActiveCards(null);
    setDailyMemoryDays([]);
    setDuoMode(false);
    setMobileTab('chat');
  }, [abortPendingChat, stopVoice]);

  const hydrateSessionHistory = useCallback(async (sid: string) => {
    try {
      const hist = await api.getChatHistory(sid);
      const restored: ChatBubble[] = hist.messages.map((m) => {
        const meta = (m.meta || {}) as Record<string, unknown>;
        return {
          id: m.id,
          role: m.role,
          text: m.content,
          spoken_text: meta.spoken_text as string | undefined,
          sticker: meta.sticker as StickerItem | undefined,
          reply_sticker: (meta.reply_sticker as string | null | undefined) ?? null,
          character_gender: meta.character_gender as CharacterGender | undefined,
          character_emotion: meta.character_emotion as CharacterEmotion | undefined,
          cards: meta.cards as StructuredCounselingCards | undefined,
          memory_notice: meta.memory_notice as ChatBubble['memory_notice'],
          crisis_alert: meta.crisis_alert as ChatBubble['crisis_alert'],
          using_demo_fallback: Boolean(meta.using_demo_fallback),
          created_at: m.created_at,
        };
      });
      setMessages(restored);
      const lastAssist = [...restored].reverse().find((b) => b.role === 'assistant');
      setActiveCards(lastAssist?.cards || null);
      setEmotion(lastAssist?.character_emotion || 'idle_warm');
      setEmotionIntensity(lastAssist?.cards?.emotion_intensity ?? 4);
    } catch {
      setMessages([]);
      setActiveCards(null);
    }
  }, []);

  const loadBootstrap = useCallback(async () => {
    if (!connected) return;
    try {
      const data = await api.bootstrap();
      setFemaleName(data.runtime.female_name || '小暖');
      setMaleName(data.runtime.male_name || '小屿');
      setLlmModel(data.runtime.llm_model);
      setTtsSpeed(
        typeof data.runtime.tts_speed === 'number' && Number.isFinite(data.runtime.tts_speed)
          ? Math.max(0.7, Math.min(1.8, data.runtime.tts_speed))
          : 1.15
      );
      setMemoryStatus(data.memory_status);
      setDailyMemoryDays(data.daily_memory_days || []);
      setMemoryFolderLabel('本机存储');
      setObjects(data.objects);
      setKnowledgeCount(data.knowledge_summary.total_docs);
      if (data.persona_presets?.length) setPersonaPresets(data.persona_presets);
      if (data.sessions?.length) {
        setSessions(data.sessions);
        setSessionId((prev) => {
          if (prev && data.sessions.some((s) => s.session_id === prev)) {
            return prev;
          }
          const first = data.sessions[0];
          setGender(first.character_gender);
          setActiveSubjectId(first.subject_id || 'obj-a');
          hydrateSessionHistory(first.session_id);
          return first.session_id;
        });
      }
    } catch {
      // ignore
    }
  }, [connected, hydrateSessionHistory]);

  useEffect(() => {
    if (connected) {
      loadBootstrap();
    }
  }, [connected, loadBootstrap]);

  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  useEffect(() => () => stopVoice(), [stopVoice]);

  useEffect(() => {
    ttsSpeedRef.current = ttsSpeed;
  }, [ttsSpeed]);

  const speakMessage = useCallback(
    async (
      msgId: string,
      spokenText: string,
      charGender: CharacterGender,
      prefetchedFirstUrl?: string | null
    ) => {
      stopVoice();
      const chunks = splitSpeechChunks(spokenText);
      if (chunks.length === 0) return;
      const cleanSpoken = chunks.join('');

      const myToken = ++speakTokenRef.current;
      setLoadingVoiceMessageId(msgId);

      if (speakTokenRef.current !== myToken) return;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleanSpoken);
        utter.lang = 'zh-CN';
        utter.rate = ttsSpeedRef.current;
        utter.pitch = charGender === 'female' ? 1.06 : 0.94;
        utter.onstart = () => {
          if (speakTokenRef.current === myToken) {
            setLoadingVoiceMessageId(null);
            setPlayingMessageId(msgId);
          }
        };
        utter.onend = () => {
          if (speakTokenRef.current === myToken) {
            setLoadingVoiceMessageId(null);
            setPlayingMessageId(null);
          }
        };
        utter.onerror = () => {
          if (speakTokenRef.current === myToken) {
            setLoadingVoiceMessageId(null);
            setPlayingMessageId(null);
          }
        };
        window.speechSynthesis.speak(utter);
      } else {
        setLoadingVoiceMessageId(null);
        setPlayingMessageId(null);
      }
    },
    [stopVoice]
  );

  const refreshSessionsAndDays = useCallback(async () => {
    try {
      const [sRes, dRes] = await Promise.all([
        api.listSessions(),
        api.listMemoryDays(),
      ]);
      setSessions(sRes.sessions);
      setDailyMemoryDays(dRes.days);
    } catch {
      // ignore
    }
  }, []);

  const handleSelectSession = async (sess: SessionItem) => {
    abortPendingChat();
    stopVoice();
    setDuoMode(false);
    setSessionId(sess.session_id);
    setGender(sess.character_gender);
    setActiveSubjectId(sess.subject_id || 'obj-a');
    setRoleplayMode(false);
    setRoleplayScene(null);
    setMobileTab('chat');
    await hydrateSessionHistory(sess.session_id);
  };

  const handleCreateSession = async (payload: {
    title: string;
    character_gender: CharacterGender;
    persona_key: string;
    custom_persona: string;
  }) => {
    const res = await api.createSession({
      ...payload,
      subject_id: activeSubjectId,
    });
    await refreshSessionsAndDays();
    await handleSelectSession(res.session);
  };

  const handleUpdateSession = async (
    sid: string,
    payload: {
      title?: string;
      character_gender?: CharacterGender;
      persona_key?: string;
      custom_persona?: string;
    }
  ) => {
    const res = await api.updateSession(sid, payload);
    await refreshSessionsAndDays();
    if (sid === sessionId && res.session.character_gender) {
      setGender(res.session.character_gender);
    }
  };

  const handleDeleteSession = async (sid: string) => {
    abortPendingChat();
    stopVoice();
    const res = await api.deleteSession(sid);
    setSessions(res.sessions);
    if (sid === sessionId && res.sessions[0]) {
      await handleSelectSession(res.sessions[0]);
    }
  };

  const handleSwitchGenderInStage = async (g: CharacterGender) => {
    stopVoice();
    setGender(g);
    if (sessionId) {
      await api
        .updateSession(sessionId, { character_gender: g })
        .catch(() => {});
      refreshSessionsAndDays();
    }
  };

  const handleSend = async (
    payload: {
      text: string;
      sticker: StickerItem | null;
      images: ImageAttachment[];
    },
    reuseMessageId?: string
  ) => {
    abortPendingChat();
    const myChatToken = ++chatTokenRef.current;
    const controller = new AbortController();
    chatAbortRef.current = controller;

    const currentSid = sessionId || 'default-session';
    const userMsgId =
      reuseMessageId ||
      `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    setRecalledDraft(null);

    if (!reuseMessageId) {
      const userBubble: ChatBubble = {
        id: userMsgId,
        role: 'user',
        text: payload.text,
        sticker: payload.sticker || undefined,
        image_previews: payload.images.map((i) => i.preview_url || i.data_base64),
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userBubble]);
    }
    setIsLoading(true);
    setEmotion('listen');

    try {
      const reply = await api.sendChat(
        {
          session_id: currentSid,
          subject_id: activeSubjectId,
          client_message_id: userMsgId,
          character_gender: gender,
          reply_mode: replyMode,
          message: payload.text,
          sticker: payload.sticker,
          images: payload.images.map(({ filename, mime_type, data_base64 }) => ({
            filename,
            mime_type,
            data_base64,
          })),
          speaker_mapping: speakerMapping,
          roleplay_mode: roleplayMode,
          roleplay_scene: roleplayScene,
        },
        controller.signal
      );

      if (chatTokenRef.current !== myChatToken) return;

      const assistantBubble: ChatBubble = {
        id: reply.message_id,
        role: 'assistant',
        text: reply.display_markdown,
        spoken_text: reply.spoken_text,
        reply_sticker: reply.reply_sticker ?? null,
        character_gender: reply.character_gender,
        character_emotion: reply.character_emotion,
        cards: reply.cards,
        memory_notice: reply.memory_notice,
        crisis_alert: reply.crisis_alert,
        using_demo_fallback: reply.using_demo_fallback,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantBubble]);
      setEmotion(reply.character_emotion);
      setEmotionIntensity(reply.cards.emotion_intensity);
      setActiveCards(reply.cards);
      refreshSessionsAndDays();

      if (reply.cards.needs_speaker_mapping) {
        setSpeakerModalOpen(true);
      }

      if (reply.memory_notice.updated) {
        loadBootstrap();
      }

      if (replyMode !== 'text_only' && reply.spoken_text) {
        speakMessage(
          reply.message_id,
          reply.spoken_text,
          reply.character_gender,
          reply.first_audio_url
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (chatTokenRef.current !== myChatToken) return;
      const errMsg = err instanceof Error ? err.message : '网络开小差了，请稍后重试';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `哎呀，刚才信号轻轻晃了一下（${errMsg}）。我一直都在，你可以再发一次给我听～`,
          character_gender: gender,
          character_emotion: 'comfort_hug',
          created_at: new Date().toISOString(),
        },
      ]);
      setEmotion('comfort_hug');
    } finally {
      if (chatTokenRef.current === myChatToken) {
        setIsLoading(false);
        chatAbortRef.current = null;
      }
    }
  };

  const handleRecallMessage = async (msg: ChatBubble) => {
    abortPendingChat();
    stopVoice();
    setEmotion('idle_warm');
    const currentSid = sessionId || 'default-session';

    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === msg.id);
      if (idx === -1) return prev;
      const removeIds = new Set<string>([msg.id]);
      if (idx + 1 < prev.length && prev[idx + 1].role === 'assistant') {
        removeIds.add(prev[idx + 1].id);
      }
      return prev.filter((m) => !removeIds.has(m.id));
    });
    setRecalledDraft(msg.text || '');

    try {
      await api.recallMessage(msg.id, currentSid, true);
      refreshSessionsAndDays();
    } catch {
      // already removed locally
    }
  };

  const handleReeditMessage = async (msg: ChatBubble) => {
    abortPendingChat();
    stopVoice();
    setEmotion('idle_warm');
    const currentSid = sessionId || 'default-session';

    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === msg.id);
      if (idx === -1) return prev;
      const removeIds = new Set<string>([msg.id]);
      if (idx + 1 < prev.length && prev[idx + 1].role === 'assistant') {
        removeIds.add(prev[idx + 1].id);
      }
      return prev.filter((m) => !removeIds.has(m.id));
    });
    setRecalledDraft(null);
    setInputDraftToRestore(msg.text || '');

    try {
      await api.recallMessage(msg.id, currentSid, true);
      refreshSessionsAndDays();
    } catch {
      // restored into input box
    }
  };

  const handleEditMessage = async (
    msg: ChatBubble,
    newText: string,
    regenerate: boolean
  ) => {
    stopVoice();
    const currentSid = sessionId || 'default-session';
    try {
      const res = await api.editMessage(msg.id, currentSid, newText, regenerate);
      const removedSet = new Set(res.deleted_ids || []);
      setMessages((prev) =>
        prev
          .filter((m) => !removedSet.has(m.id))
          .map((m) => (m.id === msg.id ? { ...m, text: newText } : m))
      );
      refreshSessionsAndDays();
      if (regenerate) {
        await handleSend(
          { text: newText, sticker: msg.sticker || null, images: [] },
          msg.id
        );
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, text: newText } : m))
      );
    }
  };

  const handleResetChat = async () => {
    abortPendingChat();
    stopVoice();
    if (sessionId) {
      await api.clearChatHistory(sessionId).catch(() => {});
    }
    setMessages([]);
    setActiveCards(null);
    setEmotion('idle_warm');
    setRoleplayMode(false);
    setRoleplayScene(null);
    refreshSessionsAndDays();
  };

  const handleDayMemoryDeleted = async () => {
    await loadBootstrap();
    if (sessionId) {
      await hydrateSessionHistory(sessionId);
    }
  };

  if (!connected) return <ConnectScreen onReady={() => setConnected(true)} />;
  const formatClock = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };
  const activeSession = sessions.find((s) => s.session_id === sessionId);
  const lastSpoken =
    [...messages].reverse().find((m) => m.role === 'assistant')?.spoken_text || '';
  const lastUserTopic =
    [...messages].reverse().find((m) => m.role === 'user' && m.text)?.text || '';

  return (
    <div className="min-h-dvh h-dvh flex flex-col max-w-[1760px] mx-auto px-2 sm:px-3.5 pt-2 pb-[env(safe-area-inset-bottom)] sm:py-2.5 gap-2">
      {/* Top App Header */}
      <header className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white border border-[#F0DDD0] shadow-2xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFF6F0] hover:bg-[#FFECE0] border border-[#EED8CA] text-xs font-semibold text-[#7D5646] cursor-pointer shrink-0"
            title="展开/收起左侧会话工作区"
          >
            <PanelLeft className="w-3.5 h-3.5" />
            <span>会话区</span>
          </button>

          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#FF9A8B] to-[#FF6E91] flex items-center justify-center text-white shadow-xs shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <h1 className="font-bold text-sm sm:text-base text-[#3E2F2B] truncate">
              心语小筑
            </h1>
            {activeSession && !duoMode && (
              <span className="hidden md:inline-flex text-[11px] px-2 py-0.5 rounded-full bg-[#FFF2E8] text-[#B86446] font-semibold truncate max-w-[200px]">
                {activeSession.title} · {activeSession.persona_label}
              </span>
            )}
            {duoMode && (
              <span className="inline-flex text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 font-semibold">
                ✨ 双人交流中
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF7F1] border border-[#F0DDD0] text-[11px] text-[#7D665D]"
            title={`内置狗头军师全库 ${knowledgeCount} 篇`}
          >
            <Clock className="w-3.5 h-3.5 text-[#E07A5F]" />
            <span>陪伴 {formatClock(elapsedSec)}</span>
          </div>

          {!duoMode && (
            <button
              type="button"
              onClick={handleResetChat}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-white hover:bg-[#FFF5EE] border border-[#ECD8CB] text-[#7D665D] text-xs inline-flex items-center gap-1 cursor-pointer"
              title="清空当前会话消息"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">清空本会话</span>
            </button>
          )}

          <button onClick={changeConnection} className="inline-flex items-center gap-1 rounded-xl border border-[#eadad0] bg-white px-3 py-2 text-xs font-bold cursor-pointer"><Settings2 size={15} /> API 设置</button>
        </div>
      </header>

      {/* ==================== DESKTOP MULTI-COLUMN LAYOUT (lg+) ==================== */}
      <main className="hidden lg:flex flex-1 min-h-0 gap-2.5">
        {sidebarOpen && (
          <div className="w-[225px] xl:w-[240px] shrink-0 min-h-0">
            <WorkspaceSidebar
              sessions={sessions}
              activeSessionId={sessionId}
              duoMode={duoMode}
              personaPresets={personaPresets}
              femaleName={femaleName}
              maleName={maleName}
              onSelectSession={handleSelectSession}
              onCreateSession={handleCreateSession}
              onUpdateSession={handleUpdateSession}
              onDeleteSession={handleDeleteSession}
              onToggleDuoMode={() => {
                stopVoice();
                setDuoMode((v) => !v);
              }}
            />
          </div>
        )}

        {duoMode ? (
          <div className="flex-1 min-w-0 min-h-0 flex">
            <DuoInteractionView
              sessions={sessions}
              femaleName={femaleName}
              maleName={maleName}
              defaultTopicHint={lastUserTopic}
              autoSpeak={replyMode !== 'text_only'}
              onExitDuo={() => setDuoMode(false)}
              onSpeakLine={speakMessage}
              onStopVoice={stopVoice}
              playingId={playingMessageId}
            />
          </div>
        ) : (
          <>
            <div className="w-[250px] xl:w-[275px] shrink-0 min-h-0">
              <CharacterStage
                gender={gender}
                emotion={emotion}
                femaleName={femaleName}
                maleName={maleName}
                isLoading={isLoading}
                isSpeaking={playingMessageId !== null}
                emotionIntensity={emotionIntensity}
                lastSpokenLine={lastSpoken}
                onSelectGender={handleSwitchGenderInStage}
                onStopSpeaking={stopVoice}
              />
            </div>

            <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-3xl bg-white/95 border border-[#F0DDD0] shadow-sm overflow-hidden">
              <ChatPanel
                messages={messages}
                gender={gender}
                femaleName={femaleName}
                maleName={maleName}
                replyMode={replyMode}
                isLoading={isLoading}
                playingMessageId={playingMessageId}
                loadingVoiceMessageId={loadingVoiceMessageId}
                onPlayVoice={(m) =>
                  speakMessage(
                    m.id,
                    m.spoken_text || m.text,
                    m.character_gender || gender
                  )
                }
                onStopVoice={stopVoice}
                onQuickPrompt={(txt) =>
                  handleSend({ text: txt, sticker: null, images: [] })
                }
                onUndoMemory={async (opId) => {
                  await api.undoMemory(opId).catch(() => {});
                  await loadBootstrap();
                }}
                onOpenSpeakerModal={() => setSpeakerModalOpen(true)}
                onOpenDoc={(docId) => setExternalDocId(docId)}
                onSelectMessageCards={(m) => {
                  if (m.cards) setActiveCards(m.cards);
                }}
                onRecallMessage={handleRecallMessage}
                onReeditMessage={handleReeditMessage}
                onEditMessage={handleEditMessage}
                recalledDraft={recalledDraft}
                onRestoreRecalledDraft={() => {
                  if (recalledDraft) {
                    setInputDraftToRestore(recalledDraft);
                    setRecalledDraft(null);
                  }
                }}
              />

              <InputBar
                replyMode={replyMode}
                onChangeReplyMode={(mode) => {
                  if (mode === 'text_only') stopVoice();
                  setReplyMode(mode);
                }}
                roleplayMode={roleplayMode}
                onToggleRoleplay={() => setRoleplayMode((v) => !v)}
                speakerMapping={speakerMapping}
                onOpenSpeakerModal={() => setSpeakerModalOpen(true)}
                disabled={isLoading}
                draftText={inputDraftToRestore}
                onConsumedDraft={() => setInputDraftToRestore(null)}
                onSend={handleSend}
              />
            </section>
          </>
        )}

        <div className="w-[295px] xl:w-[320px] shrink-0 min-h-0">
          <CounselorNotebook
            activeCards={activeCards}
            activeSubjectId={activeSubjectId}
            onSelectSubject={setActiveSubjectId}
            objects={objects}
            memoryStatus={memoryStatus}
            dailyMemoryDays={dailyMemoryDays}
            memoryFolderLabel={memoryFolderLabel}
            onRefreshMemory={loadBootstrap}
            onDayMemoryDeleted={handleDayMemoryDeleted}
            onStartRoleplay={(scene) => {
              setDuoMode(false);
              setRoleplayMode(true);
              setRoleplayScene(scene);
              handleSend({
                text: `请帮我开启【${scene}】话术模拟演练，你先模拟对方说一句吧！`,
                sticker: null,
                images: [],
              });
            }}
            onSendOnboardingSummary={(txt) => {
              setDuoMode(false);
              handleSend({ text: txt, sticker: null, images: [] });
            }}
            externalOpenDocId={externalDocId}
            onClearExternalDocId={() => setExternalDocId(null)}
          />
        </div>
      </main>

      {/* ==================== MOBILE NATIVE-APP LAYOUT (< lg) ==================== */}
      <main className="lg:hidden flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        {mobileTab === 'chat' && (
          duoMode ? (
            <DuoInteractionView
              sessions={sessions}
              femaleName={femaleName}
              maleName={maleName}
              defaultTopicHint={lastUserTopic}
              autoSpeak={replyMode !== 'text_only'}
              onExitDuo={() => setDuoMode(false)}
              onSpeakLine={speakMessage}
              onStopVoice={stopVoice}
              playingId={playingMessageId}
            />
          ) : (
            <>
              <CharacterStage
                compactMobile
                gender={gender}
                emotion={emotion}
                femaleName={femaleName}
                maleName={maleName}
                isLoading={isLoading}
                isSpeaking={playingMessageId !== null}
                emotionIntensity={emotionIntensity}
                lastSpokenLine={lastSpoken}
                onSelectGender={handleSwitchGenderInStage}
                onStopSpeaking={stopVoice}
              />
              <section className="flex-1 min-h-0 flex flex-col rounded-3xl bg-white border border-[#F0DDD0] shadow-xs overflow-hidden">
                <ChatPanel
                  messages={messages}
                  gender={gender}
                  femaleName={femaleName}
                  maleName={maleName}
                  replyMode={replyMode}
                  isLoading={isLoading}
                  playingMessageId={playingMessageId}
                  loadingVoiceMessageId={loadingVoiceMessageId}
                  onPlayVoice={(m) =>
                    speakMessage(
                      m.id,
                      m.spoken_text || m.text,
                      m.character_gender || gender
                    )
                  }
                  onStopVoice={stopVoice}
                  onQuickPrompt={(txt) =>
                    handleSend({ text: txt, sticker: null, images: [] })
                  }
                  onUndoMemory={async (opId) => {
                    await api.undoMemory(opId).catch(() => {});
                    await loadBootstrap();
                  }}
                  onOpenSpeakerModal={() => setSpeakerModalOpen(true)}
                  onOpenDoc={(docId) => {
                    setExternalDocId(docId);
                    setMobileTab('notebook');
                  }}
                  onSelectMessageCards={(m) => {
                    if (m.cards) setActiveCards(m.cards);
                    setMobileTab('notebook');
                  }}
                  onRecallMessage={handleRecallMessage}
                  onReeditMessage={handleReeditMessage}
                  onEditMessage={handleEditMessage}
                  recalledDraft={recalledDraft}
                  onRestoreRecalledDraft={() => {
                    if (recalledDraft) {
                      setInputDraftToRestore(recalledDraft);
                      setRecalledDraft(null);
                    }
                  }}
                />
                <InputBar
                  replyMode={replyMode}
                  onChangeReplyMode={(mode) => {
                    if (mode === 'text_only') stopVoice();
                    setReplyMode(mode);
                  }}
                  roleplayMode={roleplayMode}
                  onToggleRoleplay={() => setRoleplayMode((v) => !v)}
                  speakerMapping={speakerMapping}
                  onOpenSpeakerModal={() => setSpeakerModalOpen(true)}
                  disabled={isLoading}
                  draftText={inputDraftToRestore}
                  onConsumedDraft={() => setInputDraftToRestore(null)}
                  onSend={handleSend}
                />
              </section>
            </>
          )
        )}

        {mobileTab === 'sessions' && (
          <div className="flex-1 min-h-0">
            <WorkspaceSidebar
              sessions={sessions}
              activeSessionId={sessionId}
              duoMode={duoMode}
              personaPresets={personaPresets}
              femaleName={femaleName}
              maleName={maleName}
              onSelectSession={handleSelectSession}
              onCreateSession={handleCreateSession}
              onUpdateSession={handleUpdateSession}
              onDeleteSession={handleDeleteSession}
              onToggleDuoMode={() => {
                stopVoice();
                setDuoMode(true);
                setMobileTab('chat');
              }}
            />
          </div>
        )}

        {mobileTab === 'notebook' && (
          <div className="flex-1 min-h-0">
            <CounselorNotebook
              activeCards={activeCards}
              activeSubjectId={activeSubjectId}
              onSelectSubject={setActiveSubjectId}
              objects={objects}
              memoryStatus={memoryStatus}
              dailyMemoryDays={dailyMemoryDays}
              memoryFolderLabel={memoryFolderLabel}
              onRefreshMemory={loadBootstrap}
              onDayMemoryDeleted={handleDayMemoryDeleted}
              onStartRoleplay={(scene) => {
                setDuoMode(false);
                setRoleplayMode(true);
                setRoleplayScene(scene);
                setMobileTab('chat');
                handleSend({
                  text: `请帮我开启【${scene}】话术模拟演练，你先模拟对方说一句吧！`,
                  sticker: null,
                  images: [],
                });
              }}
              onSendOnboardingSummary={(txt) => {
                setDuoMode(false);
                setMobileTab('chat');
                handleSend({ text: txt, sticker: null, images: [] });
              }}
              externalOpenDocId={externalDocId}
              onClearExternalDocId={() => setExternalDocId(null)}
            />
          </div>
        )}

        {mobileTab === 'me' && (
          <div className="flex-1 overflow-y-auto space-y-3 pb-2">
            <div className="rounded-3xl bg-white border border-[#F0DDD0] p-4 flex items-center gap-3 shadow-2xs">
              <img
                src={getCharacterAvatarPath(gender)}
                alt="avatar"
                className="w-14 h-14 rounded-2xl bg-[#FFF6F0] border border-[#EFE0D5] object-contain p-1"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-base text-[#3E2F2B]">
                    {llmModel}</span></div><div className="text-xs mt-1">聊天保存在本机，使用当前模型处理消息
                </div>
              </div>
            </div>

            {/* Daily Memory Summary Card */}
            <div className="rounded-3xl bg-white border border-[#F0DDD0] p-4 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#3E2F2B] flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-[#DF7458]" />
                  按日期记忆文档
                </span>
                <button
                  type="button"
                  onClick={() => setMobileTab('notebook')}
                  className="text-xs text-[#C85F42] font-semibold cursor-pointer"
                >
                  管理 / 清理 →
                </button>
              </div>
              <p className="text-xs text-[#7D665D]">
                存储位置：<code>{memoryFolderLabel}</code> · 已归档{' '}
                <strong>{dailyMemoryDays.length}</strong> 天对话记忆。删除按日记忆后，其他摘要和服务商记录可能仍会保留。
              </p>
            </div>

            <button onClick={changeConnection} className="w-full rounded-2xl bg-white border p-4 font-bold text-sm">断开连接并更换 API</button>
          </div>
        )}
      </main>

      {/* Mobile Native-App Bottom Tab Bar (< lg) */}
      <nav className="lg:hidden shrink-0 grid grid-cols-4 bg-white border border-[#EFE0D5] rounded-2xl p-1 shadow-sm">
        {[
          { id: 'chat', label: '陪伴', icon: MessageCircleHeart },
          { id: 'sessions', label: '会话', icon: FolderHeart },
          { id: 'notebook', label: '手账', icon: BookMarked },
          { id: 'me', label: '我的', icon: UserRound },
        ].map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileTab(item.id as MobileTab)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#FFF2E8] text-[#D56345]'
                  : 'text-[#8A736A]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <SpeakerMappingModal
        open={speakerModalOpen}
        initialMapping={speakerMapping}
        onClose={() => setSpeakerModalOpen(false)}
        onConfirm={(m) => {
          setSpeakerMapping(m);
          setSpeakerModalOpen(false);
        }}
      />
    </div>
  );
}

export default App;
