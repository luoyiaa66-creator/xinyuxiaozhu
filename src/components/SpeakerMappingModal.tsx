import React, { useState } from 'react';
import { X, Users, ShieldCheck } from 'lucide-react';
import type { SpeakerMapping } from '../types';

interface SpeakerMappingModalProps {
  open: boolean;
  initialMapping: SpeakerMapping | null;
  onClose: () => void;
  onConfirm: (mapping: SpeakerMapping) => void;
}

export const SpeakerMappingModal: React.FC<SpeakerMappingModalProps> = ({
  open,
  initialMapping,
  onClose,
  onConfirm,
}) => {
  const [userSide, setUserSide] = useState(
    initialMapping?.user_side || '右侧绿色气泡（我自己）'
  );
  const [targetSide, setTargetSide] = useState(
    initialMapping?.target_side || '左侧白色气泡（对方）'
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#F0DCD0] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#FFF3EA] to-[#FFF8F2] border-b border-[#F3E2D8] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#D97757]" />
            <h3 className="font-bold text-base text-[#3E2F2B]">
              锁定聊天说话人（防误判）
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/80 text-[#7D665D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#FFF8F3] border border-[#F4DFD0] p-3 text-xs text-[#6E564E] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
            <span>
              按照狗头军师的<strong>证据边界原则</strong>，我绝不凭左右颜色或语气盲猜谁是谁。确认一次后，本次对话会严格锁定身份，绝不串线。
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#5E4740] mb-1">
                哪一侧 / 哪个昵称是「你本人」？
              </label>
              <input
                type="text"
                value={userSide}
                onChange={(e) => setUserSide(e.target.value)}
                placeholder="例如：右侧绿色气泡 / 微信昵称小明"
                className="w-full rounded-xl border border-[#E7D4C7] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A88E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5E4740] mb-1">
                哪一侧 / 哪个昵称是「对方」？
              </label>
              <input
                type="text"
                value={targetSide}
                onChange={(e) => setTargetSide(e.target.value)}
                placeholder="例如：左侧白色气泡 / 备注小陈"
                className="w-full rounded-xl border border-[#E7D4C7] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A88E]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setUserSide('右侧绿色/彩色气泡');
                  setTargetSide('左侧白色气泡');
                }}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#FFF1E8] text-[#B86446] hover:bg-[#FFE5D6] cursor-pointer"
              >
                微信默认：右是我 / 左是TA
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserSide('左侧白色气泡（对方截的图）');
                  setTargetSide('右侧气泡');
                }}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#F2F6FF] text-[#4E6EA8] hover:bg-[#E4EDFF] cursor-pointer"
              >
                他人截图：左是我 / 右是TA
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#7D665D] hover:bg-[#F8F0EB] cursor-pointer"
            >
              稍后再填
            </button>
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  user_side: userSide.trim() || '右侧气泡',
                  target_side: targetSide.trim() || '左侧气泡',
                  confirmed: true,
                })
              }
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF8C7A] to-[#FF6E8D] text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              锁定说话人
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
