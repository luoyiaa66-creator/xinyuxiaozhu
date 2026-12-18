import React from 'react';
import { ShieldAlert, PhoneCall } from 'lucide-react';
import type { CrisisAlert } from '../types';

interface SafetyCrisisBannerProps {
  alert: CrisisAlert;
}

export const SafetyCrisisBanner: React.FC<SafetyCrisisBannerProps> = ({ alert }) => {
  if (!alert.triggered) return null;

  return (
    <div className="mt-3 rounded-2xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4 text-[#23433B] shadow-sm">
      <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
        <ShieldAlert className="w-5 h-5 text-emerald-600 shrink-0" />
        <span>安全守护优先 · 请先把自己的平安放在第一位</span>
      </div>

      {alert.safety_steps.length > 0 && (
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed">
          {alert.safety_steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center shrink-0 mt-0.5 font-bold">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      )}

      {alert.hotlines.length > 0 && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {alert.hotlines.map((h) => (
            <div
              key={h.number}
              className="rounded-xl bg-white/90 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-emerald-950 truncate">
                  {h.name}
                </div>
                <div className="text-[11px] text-emerald-700/90 truncate">{h.note}</div>
              </div>
              <a
                href={`tel:${h.number}`}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
              >
                <PhoneCall className="w-3 h-3" />
                {h.number}
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
