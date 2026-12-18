import React, { useState } from 'react';
import {
  Plus,
  MessageCircleHeart,
  Users,
  Trash2,
  Pencil,
  Check,
  X,
  FolderHeart,
  Sparkles,
} from 'lucide-react';
import type { CharacterGender, PersonaPreset, SessionItem } from '../types';
import { getCharacterAvatarPath } from '../data/companionData';

interface WorkspaceSidebarProps {
  sessions: SessionItem[];
  activeSessionId: string;
  duoMode: boolean;
  personaPresets: PersonaPreset[];
  femaleName: string;
  maleName: string;
  onSelectSession: (session: SessionItem) => void;
  onCreateSession: (payload: {
    title: string;
    character_gender: CharacterGender;
    persona_key: string;
    custom_persona: string;
  }) => Promise<void>;
  onUpdateSession: (
    sessionId: string,
    payload: {
      title?: string;
      character_gender?: CharacterGender;
      persona_key?: string;
      custom_persona?: string;
    }
  ) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onToggleDuoMode: () => void;
  onCloseMobile?: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  sessions,
  activeSessionId,
  duoMode,
  personaPresets,
  femaleName,
  maleName,
  onSelectSession,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
  onToggleDuoMode,
  onCloseMobile,
}) => {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newGender, setNewGender] = useState<CharacterGender>('female');
  const [newPersona, setNewPersona] = useState('warm_healing');
  const [newCustom, setNewCustom] = useState('');

  const [editTitle, setEditTitle] = useState('');
  const [editGender, setEditGender] = useState<CharacterGender>('female');
  const [editPersona, setEditPersona] = useState('warm_healing');
  const [editCustom, setEditCustom] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTitle =
      newTitle.trim() ||
      `${newGender === 'female' ? femaleName : maleName} · ${
        personaPresets.find((p) => p.key === newPersona)?.label || '新会话'
      }`;
    await onCreateSession({
      title: defaultTitle,
      character_gender: newGender,
      persona_key: newPersona,
      custom_persona: newCustom.trim(),
    });
    setNewTitle('');
    setNewCustom('');
    setCreating(false);
    onCloseMobile?.();
  };

  const startEdit = (s: SessionItem) => {
    setEditingId(s.session_id);
    setEditTitle(s.title);
    setEditGender(s.character_gender);
    setEditPersona(s.persona_key);
    setEditCustom(s.custom_persona || '');
  };

  const saveEdit = async (sid: string) => {
    await onUpdateSession(sid, {
      title: editTitle.trim() || '新情感会话',
      character_gender: editGender,
      persona_key: editPersona,
      custom_persona: editCustom.trim(),
    });
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-3xl border border-[#F0DDD0] shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-3 pb-2.5 border-b border-[#F3E4DA] bg-gradient-to-r from-[#FFF7F1] to-[#FFFBF8] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <FolderHeart className="w-4 h-4 text-[#DF7458] shrink-0" />
          <h3 className="font-bold text-xs text-[#3E2F2B] truncate">
            工作项目 · 会话区
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-gradient-to-r from-[#FF8D76] to-[#FF6E91] text-white text-[11px] font-semibold shadow-2xs hover:opacity-95 cursor-pointer"
            title="新建独立性格会话"
          >
            <Plus className="w-3 h-3" /> 新建
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 rounded-lg text-[#8E766C] hover:bg-[#FFF0E7]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inline New Session Creator */}
      {creating && (
        <form
          onSubmit={handleCreate}
          className="p-2.5 border-b border-[#F2E2D7] bg-[#FFF9F4] space-y-2 text-xs"
        >
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="项目/会话名（留空自动命名）"
            className="w-full rounded-xl border border-[#E7D4C7] bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#F29A7E]"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setNewGender('female')}
              className={`py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                newGender === 'female'
                  ? 'bg-rose-50 border-rose-300 text-rose-600'
                  : 'bg-white border-[#EAD6C9] text-[#7D665D]'
              }`}
            >
              🎀 {femaleName}（女）
            </button>
            <button
              type="button"
              onClick={() => setNewGender('male')}
              className={`py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                newGender === 'male'
                  ? 'bg-sky-50 border-sky-300 text-sky-700'
                  : 'bg-white border-[#EAD6C9] text-[#7D665D]'
              }`}
            >
              🌟 {maleName}（男）
            </button>
          </div>
          <select
            value={newPersona}
            onChange={(e) => setNewPersona(e.target.value)}
            className="w-full rounded-xl border border-[#E7D4C7] bg-white px-2 py-1.5 text-xs"
          >
            {personaPresets.map((p) => (
              <option key={p.key} value={p.key}>
                性格：{p.label}
              </option>
            ))}
          </select>
          <input
            value={newCustom}
            onChange={(e) => setNewCustom(e.target.value)}
            placeholder="补充性格细节（选填，如：像暖心闺蜜/毒舌一点）"
            className="w-full rounded-xl border border-[#E7D4C7] bg-white px-2.5 py-1.5 text-[11px]"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-2.5 py-1 rounded-lg text-[11px] text-[#7D665D] hover:bg-[#F5EAE2] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-[#FF8277] text-white text-[11px] font-semibold cursor-pointer"
            >
              创建并进入
            </button>
          </div>
        </form>
      )}

      {/* Session List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {sessions.map((s) => {
          const isActive = !duoMode && s.session_id === activeSessionId;
          const isEditing = editingId === s.session_id;

          if (isEditing) {
            return (
              <div
                key={s.session_id}
                className="rounded-2xl border border-[#F0C8B4] bg-[#FFF8F3] p-2.5 space-y-1.5 text-xs"
              >
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#E7D4C7] bg-white px-2 py-1 text-xs"
                />
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditGender('female')}
                    className={`py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                      editGender === 'female'
                        ? 'bg-rose-50 border-rose-300 text-rose-600'
                        : 'bg-white border-[#EAD6C9] text-[#7D665D]'
                    }`}
                  >
                    🎀 {femaleName}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditGender('male')}
                    className={`py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                      editGender === 'male'
                        ? 'bg-sky-50 border-sky-300 text-sky-700'
                        : 'bg-white border-[#EAD6C9] text-[#7D665D]'
                    }`}
                  >
                    🌟 {maleName}
                  </button>
                </div>
                <select
                  value={editPersona}
                  onChange={(e) => setEditPersona(e.target.value)}
                  className="w-full rounded-lg border border-[#E7D4C7] bg-white px-2 py-1 text-[11px]"
                >
                  {personaPresets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <input
                  value={editCustom}
                  onChange={(e) => setEditCustom(e.target.value)}
                  placeholder="补充性格设定（选填）"
                  className="w-full rounded-lg border border-[#E7D4C7] bg-white px-2 py-1 text-[11px]"
                />
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-1 rounded-lg text-[#8E766C] hover:bg-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEdit(s.session_id)}
                    className="p-1 rounded-lg bg-emerald-500 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={s.session_id}
              onClick={() => {
                onSelectSession(s);
                onCloseMobile?.();
              }}
              className={`group rounded-2xl p-2 border transition cursor-pointer ${
                isActive
                  ? 'bg-[#FFF3EB] border-[#F3B99E] shadow-2xs'
                  : 'bg-[#FFFDFB] border-transparent hover:bg-[#FFF7F2] hover:border-[#F2E0D4]'
              }`}
            >
              <div className="flex items-start gap-2">
                <img
                  src={getCharacterAvatarPath(s.character_gender)}
                  alt={s.title}
                  className="w-8 h-8 rounded-xl bg-white border border-[#EFE0D5] object-contain p-0.5 shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs text-[#3E2F2B] truncate">
                      {s.title}
                    </span>
                    <div
                      className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => startEdit(s)}
                        className="p-1 rounded-md hover:bg-white text-[#8E766C] cursor-pointer"
                        title="修改名称、角色或性格"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteSession(s.session_id)}
                          className="p-1 rounded-md hover:bg-rose-50 text-[#8E766C] hover:text-rose-500 cursor-pointer"
                          title="删除会话"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-medium ${
                        s.character_gender === 'female'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {s.persona_label}
                    </span>
                    <span className="text-[10px] text-[#A28B81]">
                      {s.turn_count} 轮
                    </span>
                  </div>

                  {s.last_preview && (
                    <p className="text-[10px] text-[#9A847A] truncate mt-0.5">
                      {s.last_preview}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Feature Card: Dual-Session Character Personality Interaction */}
      <div className="p-2.5 border-t border-[#F3E4DA] bg-gradient-to-b from-[#FFFBF8] to-[#FFF4EC]">
        <button
          type="button"
          onClick={() => {
            onToggleDuoMode();
            onCloseMobile?.();
          }}
          className={`w-full rounded-2xl p-2.5 text-left border transition cursor-pointer ${
            duoMode
              ? 'bg-gradient-to-r from-[#FF8D76] to-[#FF6E91] text-white border-transparent shadow-sm'
              : 'bg-white hover:bg-[#FFF5EE] border-[#F0D3C3] text-[#4B3832]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-bold text-xs flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>双人物性格交流</span>
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                duoMode
                  ? 'bg-white/25 text-white'
                  : 'bg-[#FFF0E7] text-[#C85F42]'
              }`}
            >
              {duoMode ? '返回单聊' : '可选'}
            </span>
          </div>
          <p
            className={`text-[10px] mt-1 leading-relaxed ${
              duoMode ? 'text-white/90' : 'text-[#8E766C]'
            }`}
          >
            {duoMode
              ? '点击切回当前单会话陪伴聊天'
              : '任选两个会话的人物，让两种性格围绕你的问题互相交流碰撞～'}
          </p>
        </button>

        {!duoMode && (
          <div className="mt-1.5 flex items-center justify-center gap-1 text-[10px] text-[#A48C82]">
            <MessageCircleHeart className="w-3 h-3" />
            <span>各会话独立记忆性格，点击即切换</span>
          </div>
        )}
      </div>
    </div>
  );
};
