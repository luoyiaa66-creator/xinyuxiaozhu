import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Brain,
  ClipboardList,
  Theater,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Undo2,
  Trash2,
  Plus,
  Upload,
  Search,
  X,
  Scale,
  Compass,
  CalendarDays,
  FolderOpen,
} from 'lucide-react';
import type {
  DailyMemoryItem,
  KnowledgeCatalogItem,
  MemoryItem,
  MemoryStatus,
  RelationshipObject,
  StructuredCounselingCards,
} from '../types';
import { api } from '../api/client';

interface CounselorNotebookProps {
  activeCards: StructuredCounselingCards | null;
  activeSubjectId: string;
  onSelectSubject: (sid: string) => void;
  objects: RelationshipObject[];
  memoryStatus: MemoryStatus;
  dailyMemoryDays: DailyMemoryItem[];
  memoryFolderLabel: string;
  onRefreshMemory: () => Promise<void>;
  onDayMemoryDeleted: () => Promise<void>;
  onStartRoleplay: (scene: string) => void;
  onSendOnboardingSummary: (summaryText: string) => void;
  externalOpenDocId: string | null;
  onClearExternalDocId: () => void;
}

const ROLEPLAY_SCENES = [
  { name: '刚加好友破冰', desc: '自然切入共同细节，不尬聊不查户口' },
  { name: '日常轻松接话与调情', desc: '练习松弛感、接梗与恰到好处的暧昧' },
  { name: '从泛聊转具体邀约', desc: '发出具体、低压力、可退出的第一次见面邀请' },
  { name: '澄清关系期待', desc: '不卑不亢确认对方意愿，不再盲目猜心' },
  { name: '理性冲突与修复', desc: '表达感受与边界，不翻旧账不人身攻击' },
  { name: '投入失衡体面收线', desc: '停止单边消耗，收回主动权与尊严' },
];

export const CounselorNotebook: React.FC<CounselorNotebookProps> = ({
  activeCards,
  activeSubjectId,
  onSelectSubject,
  objects,
  memoryStatus,
  dailyMemoryDays,
  memoryFolderLabel,
  onRefreshMemory,
  onDayMemoryDeleted,
  onStartRoleplay,
  onSendOnboardingSummary,
  externalOpenDocId,
  onClearExternalDocId,
}) => {
  const [tab, setTab] = useState<'analysis' | 'days' | 'archive' | 'roleplay' | 'knowledge'>(
    'analysis'
  );
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [readingDay, setReadingDay] = useState<{
    date: string;
    label: string;
    rel_path: string;
    content: string;
  } | null>(null);
  const [catalog, setCatalog] = useState<KnowledgeCatalogItem[]>([]);
  const [kbQuery, setKbQuery] = useState('');
  const [kbFilter, setKbFilter] = useState<'all' | 'knowledge' | 'practical'>('all');
  const [readingDoc, setReadingDoc] = useState<{
    title: string;
    category: string;
    content: string;
  } | null>(null);
  const [chatlabPreview, setChatlabPreview] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Onboarding compact form (mirrors SKILL.md)
  const [showOnboardingForm, setShowOnboardingForm] = useState(false);
  const [form, setForm] = useState({
    user_mbti: '',
    user_score: '',
    user_strengths: '',
    user_weaknesses: '',
    object_id: activeSubjectId || 'obj-a',
    object_label: '对象A',
    object_mbti: '',
    object_score: '',
    relationship_stage: '',
    background_story: '',
    goal: '推进',
    emotion_point: '',
    emotion_intensity: '6',
    consent_memory: true,
  });

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    if (tab === 'archive') {
      api
        .getMemoryItems(activeSubjectId)
        .then((res) => setMemories(res.memories))
        .catch(() => {});
    }
    if (tab === 'knowledge' && catalog.length === 0) {
      api
        .getKnowledgeCatalog()
        .then((res) => setCatalog(res.items))
        .catch(() => {});
    }
  }, [tab, activeSubjectId, memoryStatus.memory_count, catalog.length]);

  useEffect(() => {
    if (externalOpenDocId) {
      setTab('knowledge');
      api
        .getKnowledgeDoc(externalOpenDocId)
        .then((doc) => {
          setReadingDoc(doc);
          onClearExternalDocId();
        })
        .catch(() => onClearExternalDocId());
    }
  }, [externalOpenDocId, onClearExternalDocId]);

  const handleCreateNewObject = () => {
    const nextIdx = objects.length + 1;
    const letter = String.fromCharCode(64 + nextIdx);
    const newId = `obj-${letter.toLowerCase()}`;
    setForm((f) => ({
      ...f,
      object_id: newId,
      object_label: `对象${letter}`,
      object_mbti: '',
      object_score: '',
      relationship_stage: '',
      background_story: '',
    }));
    onSelectSubject(newId);
    setShowOnboardingForm(true);
  };

  const handleSubmitOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.submitOnboarding({
        ...form,
        user_score: form.user_score ? Number(form.user_score) : null,
        object_score: form.object_score ? Number(form.object_score) : null,
        emotion_intensity: form.emotion_intensity
          ? Number(form.emotion_intensity)
          : null,
      });
      await onRefreshMemory();
      setShowOnboardingForm(false);
      flashToast(
        res.persisted
          ? `已建档并保存 ${res.applied_count} 项精简记忆`
          : '已整理本轮档案摘要'
      );
      if (res.summary_text) {
        onSendOnboardingSummary(`这是我和当前对象的基本档案，帮我先梳理一下局势吧：\n${res.summary_text}`);
      }
    } catch (err) {
      flashToast(err instanceof Error ? err.message : '建档失败');
    }
  };

  const handleChatLabUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.previewChatLabFile(file);
      if (res.ok) {
        const sp = (res.speakers || [])
          .map((s) => `${s.id}(${s.count}条)`)
          .join('、');
        setChatlabPreview(
          `✅ 只读预览完成：${res.filename}｜格式 ${res.format}｜共 ${res.message_count} 条消息｜发言人：${sp || '未识别'}。${res.boundary_note || ''}`
        );
      } else {
        setChatlabPreview(`❌ ${res.error || '无法解析此导出文件'}`);
      }
    } catch (err) {
      setChatlabPreview(`❌ ${err instanceof Error ? err.message : '预览失败'}`);
    }
    e.target.value = '';
  };

  const filteredCatalog = catalog.filter((item) => {
    if (kbFilter !== 'all' && item.category !== kbFilter) return false;
    if (!kbQuery.trim()) return true;
    const q = kbQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full bg-white rounded-3xl border border-[#F0DDD0] shadow-sm overflow-hidden">
      {/* Notebook Header Tabs */}
      <div className="p-3 pb-2 border-b border-[#F3E4DA] bg-gradient-to-r from-[#FFF7F1] to-[#FFFBF8]">
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="font-bold text-sm text-[#3E2F2B] flex items-center gap-1.5">
            <span>📓</span> 军师手账 · 全模块工具箱
          </h3>
          {toast && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {toast}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1 bg-[#F7ECE4]/80 p-1 rounded-2xl">
          {[
            { id: 'analysis', label: '拆解', icon: ClipboardList },
            { id: 'days', label: '日记忆', icon: CalendarDays },
            { id: 'archive', label: '档案', icon: Brain },
            { id: 'roleplay', label: '陪练', icon: Theater },
            { id: 'knowledge', label: '智库', icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#D06245] shadow-2xs'
                    : 'text-[#7D665D] hover:text-[#4E3B35]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
        {/* TAB 1: Analysis Breakdown */}
        {tab === 'analysis' && (
          <>
            {!activeCards ? (
              <div className="rounded-2xl bg-[#FFF9F4] border border-dashed border-[#E9D2C2] p-5 text-center space-y-2">
                <div className="text-2xl">💌</div>
                <div className="font-semibold text-[#5E4740]">
                  发一条倾诉或聊天截图，这里会自动生成军师拆解手账
                </div>
                <p className="text-[11px] text-[#9A847A] leading-relaxed">
                  包含：情绪落地、事实/推测/未知三栏拆解、互惠利弊判断、观察窗口与停止条件，不让你盲目内耗。
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeCards.emotion_summary && (
                  <div className="rounded-2xl bg-rose-50/70 border border-rose-200/70 p-3">
                    <div className="font-bold text-rose-800 mb-1">
                      💗 情绪落地（强度 {activeCards.emotion_intensity}/10）
                    </div>
                    <p className="text-[#5C3D3D] leading-relaxed">
                      {activeCards.emotion_summary}
                    </p>
                  </div>
                )}

                {activeCards.facts && (
                  <div className="rounded-2xl bg-[#FFFDFB] border border-[#EFE0D5] p-3 space-y-2">
                    <div className="font-bold text-[#4B3832] flex items-center gap-1">
                      <Scale className="w-3.5 h-3.5 text-[#D97757]" />
                      事实 / 推测 / 未知拆分
                    </div>
                    {activeCards.facts.source_note && (
                      <div className="text-[10px] text-[#9A847A]">
                        来源边界：{activeCards.facts.source_note}
                      </div>
                    )}
                    {activeCards.facts.known_facts.length > 0 && (
                      <div>
                        <div className="font-semibold text-emerald-700 mb-0.5">
                          ✅ 已知事实
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[#544039]">
                          {activeCards.facts.known_facts.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeCards.facts.reasonable_inferences.length > 0 && (
                      <div>
                        <div className="font-semibold text-amber-700 mb-0.5">
                          🔎 合理推测（不读心）
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[#544039]">
                          {activeCards.facts.reasonable_inferences.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeCards.facts.key_unknowns.length > 0 && (
                      <div>
                        <div className="font-semibold text-slate-600 mb-0.5">
                          ❓ 关键未知
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[#544039]">
                          {activeCards.facts.key_unknowns.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {activeCards.recommended_choice && (
                  <div className="rounded-2xl bg-[#FFF6EE] border border-[#F2D8C7] p-3 space-y-1.5">
                    <div className="font-bold text-[#B8593C] flex items-center gap-1">
                      <Compass className="w-3.5 h-3.5" /> 首选建议与理由
                    </div>
                    <p className="font-semibold text-[#3E2F2B] leading-relaxed">
                      {activeCards.recommended_choice}
                    </p>
                    {activeCards.reasons.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[#68524A]">
                        {activeCards.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {activeCards.action_closure && (
                  <div className="rounded-2xl bg-sky-50/70 border border-sky-200/70 p-3 space-y-1.5">
                    <div className="font-bold text-sky-900">🎯 行动收束与止损线</div>
                    {activeCards.action_closure.immediate_step && (
                      <div>
                        <span className="font-semibold">现在就做：</span>
                        {activeCards.action_closure.immediate_step}
                      </div>
                    )}
                    {activeCards.action_closure.observation_window && (
                      <div>
                        <span className="font-semibold">观察窗口：</span>
                        {activeCards.action_closure.observation_window}
                      </div>
                    )}
                    {activeCards.action_closure.stop_condition && (
                      <div>
                        <span className="font-semibold text-rose-700">停止条件：</span>
                        {activeCards.action_closure.stop_condition}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* TAB: Date-Partitioned File Memory Folder (memory/<username>/YYYY-MM-DD.md) */}
        {tab === 'days' && (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-[#FFF8F3] border border-[#F0DDD0] p-3 space-y-1">
              <div className="font-bold text-[#4B3832] flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-[#DF7458]" />
                <span>按日期记忆文件夹</span>
              </div>
              <div className="text-[11px] text-[#7D665D]">
                路径：<code className="px-1.5 py-0.5 rounded bg-white border border-[#EFE0D5]">{memoryFolderLabel || 'memory/'}</code>
              </div>
              <p className="text-[11px] text-[#9A847A] leading-relaxed">
                每天的聊天都会自动沉淀为独立日期文档（如 12月9日）。清理某一天后，对应文档和当天上下文都会彻底清除，模型将忘记当天的对话。
              </p>
            </div>

            {readingDay ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F2E2D7]">
                  <div className="font-bold text-[#3E2F2B]">
                    📅 {readingDay.label}（{readingDay.date}）
                  </div>
                  <button
                    type="button"
                    onClick={() => setReadingDay(null)}
                    className="p-1 rounded-lg bg-[#FFF2EA] text-[#B8593C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-[#4D3B35] whitespace-pre-wrap leading-relaxed bg-[#FFFDFB] rounded-2xl p-3 border border-[#F2E2D7] max-h-[50vh] overflow-y-auto">
                  {readingDay.content}
                </div>
              </div>
            ) : dailyMemoryDays.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFDFB] border border-dashed border-[#E9D2C2] p-5 text-center text-[#9A847A]">
                暂无按日归档文档，发送第一句对话后会自动生成当天的日期文档～
              </div>
            ) : (
              <div className="space-y-2">
                {dailyMemoryDays.map((day) => (
                  <div
                    key={day.date}
                    className="rounded-2xl bg-[#FFFDFB] border border-[#F0DFD3] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const doc = await api.readMemoryDay(day.date);
                          setReadingDay(doc);
                        }}
                        className="text-left font-bold text-[#3E2F2B] hover:text-[#D56649] cursor-pointer"
                      >
                        📄 {day.label} · {day.filename}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `确定清理「${day.label} (${day.date})」的记忆文档吗？\n清理后，模型将忘记当天的聊天内容。`
                            )
                          ) {
                            return;
                          }
                          await api.deleteMemoryDay(day.date);
                          await onDayMemoryDeleted();
                          flashToast(`已清理 ${day.label} 记忆，模型已忘记当天内容`);
                        }}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" /> 清理当天
                      </button>
                    </div>
                    <div className="text-[10px] text-[#9A847A]">
                      共 {day.entries} 段记录 · {day.char_count} 字
                    </div>
                    {day.preview && (
                      <p className="text-[11px] text-[#7D665D] line-clamp-2">
                        {day.preview}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Multi-Object Profile & Bounded Consent-Gated Long-Term Memory */}
        {tab === 'archive' && (
          <div className="space-y-3">
            {/* Multi-object selector */}
            <div className="rounded-2xl bg-[#FFF8F3] border border-[#F0DDD0] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#4B3832]">多人独立档案切换</span>
                <button
                  type="button"
                  onClick={handleCreateNewObject}
                  className="inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#E7CFC0] text-[#C86446] hover:bg-[#FFF0E7] cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> 新建对象
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {objects.map((o) => (
                  <button
                    key={o.subject_id}
                    type="button"
                    onClick={() => onSelectSubject(o.subject_id)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition cursor-pointer ${
                      activeSubjectId === o.subject_id
                        ? 'bg-[#FF8C7A] text-white border-[#FF8C7A]'
                        : 'bg-white text-[#6D564E] border-[#ECD8CB] hover:bg-[#FFF1E8]'
                    }`}
                  >
                    {o.display_label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowOnboardingForm((v) => !v)}
                className="w-full py-1.5 rounded-xl bg-white hover:bg-[#FFF1E8] border border-[#E8D2C3] text-[#B8593C] font-semibold cursor-pointer transition"
              >
                {showOnboardingForm ? '收起快速建档问卷' : '✏️ 填写/更新首次建档信息（MBTI / 评分 / 经过）'}
              </button>
            </div>

            {/* Compact SKILL.md Onboarding Questionnaire */}
            {showOnboardingForm && (
              <form
                onSubmit={handleSubmitOnboarding}
                className="rounded-2xl bg-white border border-[#EED9CB] p-3 space-y-2.5 shadow-2xs"
              >
                <div className="font-bold text-[#4B3832]">紧凑建档问卷（不知道可留空）</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="你的 MBTI（如 INFP）"
                    value={form.user_mbti}
                    onChange={(e) => setForm({ ...form, user_mbti: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="你的主观自评 0-100"
                    value={form.user_score}
                    onChange={(e) => setForm({ ...form, user_score: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="对象代号（如 对象A）"
                    value={form.object_label}
                    onChange={(e) => setForm({ ...form, object_label: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                  <input
                    placeholder="对象 MBTI（选填）"
                    value={form.object_mbti}
                    onChange={(e) => setForm({ ...form, object_mbti: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="对象主观评分 0-100"
                    value={form.object_score}
                    onChange={(e) => setForm({ ...form, object_score: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                  <input
                    placeholder="当前关系（暧昧/恋爱/前任）"
                    value={form.relationship_stage}
                    onChange={(e) =>
                      setForm({ ...form, relationship_stage: e.target.value })
                    }
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="经过：认识方式、相处多久、最近三件关键事件与投入情况"
                  value={form.background_story}
                  onChange={(e) =>
                    setForm({ ...form, background_story: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E8D4C7] px-2.5 py-1.5"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={form.goal}
                    onChange={(e) => setForm({ ...form, goal: e.target.value })}
                    className="rounded-xl border border-[#E8D4C7] px-2.5 py-1.5 bg-white"
                  >
                    <option value="推进">目标：主动推进</option>
                    <option value="确认">目标：确认关系</option>
                    <option value="修复">目标：冲突修复</option>
                    <option value="比较选择">目标：多人比较</option>
                    <option value="退出">目标：体面退出/止损</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#6D564E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.consent_memory}
                      onChange={(e) =>
                        setForm({ ...form, consent_memory: e.target.checked })
                      }
                    />
                    同意保存精简长期记忆
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-[#FF8C7A] to-[#FF6E8D] text-white font-semibold cursor-pointer"
                >
                  保存档案并让小人分析局势
                </button>
              </form>
            )}

            {/* Long-term Memory Consent & Governance Controls */}
            <div className="rounded-2xl bg-[#FFFDFB] border border-[#EFE0D5] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#4B3832]">可控长期记忆（限量 200 条）</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    memoryStatus.consent_enabled && !memoryStatus.paused
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {!memoryStatus.consent_enabled
                    ? '未开启'
                    : memoryStatus.paused
                    ? '已暂停'
                    : `已开启 · ${memoryStatus.memory_count}条`}
                </span>
              </div>
              <p className="text-[11px] text-[#8E766C] leading-relaxed">
                首次明确同意后才在本机保存精简关系档案，绝不保存整份聊天；随时可暂停、单步撤销、忘记对象或彻底清空。
              </p>

              <div className="flex flex-wrap gap-1.5">
                {!memoryStatus.consent_enabled ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.enableMemory();
                      await onRefreshMemory();
                      flashToast('已同意并开启精简长期记忆');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> 同意开启记忆
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        if (memoryStatus.paused) {
                          await api.resumeMemory();
                          flashToast('已恢复长期记忆');
                        } else {
                          await api.pauseMemory();
                          flashToast('已暂停长期记忆写入');
                        }
                        await onRefreshMemory();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FFF3EB] text-[#A85B40] font-medium cursor-pointer"
                    >
                      {memoryStatus.paused ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" /> 恢复
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" /> 暂停
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.undoMemory();
                          await onRefreshMemory();
                          flashToast('已撤销最近一次记忆更新');
                        } catch (err) {
                          flashToast(err instanceof Error ? err.message : '无撤销记录');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 text-sky-700 font-medium cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" /> 撤销
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.forgetObject(activeSubjectId);
                        await onRefreshMemory();
                        flashToast(`已永久忘记 ${activeSubjectId} 档案`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 text-rose-600 font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 忘记当前对象
                    </button>
                  </>
                )}
              </div>

              {/* Stored Memory Items List */}
              {memories.length > 0 && (
                <div className="pt-2 border-t border-[#F4E6DC] space-y-1.5 max-h-48 overflow-y-auto">
                  {memories.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-[#FAF4F0] px-2.5 py-1.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-white text-[#B86A4B] mr-1.5">
                          {m.scope}
                        </span>
                        <span className="font-semibold text-[#4B3832]">{m.field}: </span>
                        <span className="text-[#6E564E]">{m.value}</span>
                      </div>
                      <span className="text-[10px] text-[#9A847A] shrink-0">
                        {m.confidence}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ChatLab / Exported Chat File Dry-Run Preview */}
            <div className="rounded-2xl bg-[#F8FAFF] border border-[#DFE8FA] p-3 space-y-2">
              <div className="font-bold text-[#384D75]">
                📂 ChatLab / 已导出聊天文件只读预览
              </div>
              <p className="text-[11px] text-[#66789C]">
                仅解析你已主动导出的 JSON/TXT 聊天文件做统计与发言人核对，绝不直接读取或解密微信/QQ。
              </p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#C9D8F7] text-[#3B5998] font-semibold hover:bg-[#EFF4FF] cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> 选择导出文件预览 (Dry-Run)
                <input
                  type="file"
                  accept=".json,.txt"
                  className="hidden"
                  onChange={handleChatLabUpload}
                />
              </label>
              {chatlabPreview && (
                <div className="rounded-xl bg-white border border-[#DCE6FA] p-2 text-[11px] text-[#455A82]">
                  {chatlabPreview}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Interactive Roleplay Coach */}
        {tab === 'roleplay' && (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-violet-50/70 border border-violet-200/70 p-3 text-violet-900">
              <div className="font-bold mb-1">🎭 实战话术陪练模式</div>
              <p className="text-[11px] leading-relaxed text-violet-800/90">
                选择一个常见场景，Q版小人会扮演对方与你一轮一句演练，并围绕口吻自然度、节奏与边界帮你逐轮复盘（保守模拟，不替代真实对象）。
              </p>
            </div>
            {ROLEPLAY_SCENES.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => onStartRoleplay(s.name)}
                className="w-full text-left rounded-2xl bg-white hover:bg-[#FAF5FF] border border-[#ECE1F5] p-3 transition cursor-pointer shadow-2xs"
              >
                <div className="font-bold text-[#4B3832]">{s.name}</div>
                <div className="text-[11px] text-[#846E65] mt-0.5">{s.desc}</div>
              </button>
            ))}
          </div>
        )}

        {/* TAB 4: Full Bundled 43-Doc Knowledge Library Browser */}
        {tab === 'knowledge' && (
          <div className="space-y-2.5">
            {readingDoc ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2E2D7]">
                  <div className="font-bold text-sm text-[#3E2F2B] truncate">
                    {readingDoc.title}
                  </div>
                  <button
                    type="button"
                    onClick={() => setReadingDoc(null)}
                    className="p-1 rounded-lg bg-[#FFF2EA] text-[#B8593C] hover:bg-[#FFE3D3] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-[#4D3B35] whitespace-pre-wrap leading-relaxed bg-[#FFFDFB] rounded-2xl p-3 border border-[#F2E2D7] max-h-[58vh] overflow-y-auto">
                  {readingDoc.content}
                </div>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9A847A] absolute left-3 top-2.5" />
                  <input
                    value={kbQuery}
                    onChange={(e) => setKbQuery(e.target.value)}
                    placeholder={`搜索内置 ${catalog.length || 43} 篇完整狗头军师智库...`}
                    className="w-full rounded-xl border border-[#ECD8CB] bg-[#FFFBF8] pl-8 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#F5A88E]"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[
                    { k: 'all', label: `全部 (${catalog.length})` },
                    { k: 'knowledge', label: '学科知识 (20)' },
                    { k: 'practical', label: '实战话术 (23)' },
                  ].map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setKbFilter(f.k as typeof kbFilter)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        kbFilter === f.k
                          ? 'bg-[#FF8C7A] text-white'
                          : 'bg-[#FFF3EB] text-[#7D665D]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {filteredCatalog.map((item) => (
                    <button
                      key={item.doc_id}
                      type="button"
                      onClick={async () => {
                        const doc = await api.getKnowledgeDoc(item.doc_id);
                        setReadingDoc(doc);
                      }}
                      className="w-full text-left rounded-2xl bg-[#FFFDFB] hover:bg-[#FFF5EE] border border-[#F0DFD3] p-2.5 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#4B3832] truncate">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                            item.category === 'knowledge'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {item.category === 'knowledge' ? '知识' : '实战'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8E766C] line-clamp-2 mt-0.5">
                        {item.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
