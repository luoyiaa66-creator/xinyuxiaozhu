export type CharacterGender = 'female' | 'male';

export type CharacterEmotion =
  | 'idle_warm'
  | 'listen'
  | 'comfort_hug'
  | 'thinking'
  | 'playful_cheer'
  | 'serious_care';

export type ReplyMode = 'voice_and_text' | 'text_only' | 'voice_first';

export type DialogueMode =
  | 'comfort'
  | 'analyze'
  | 'quick_reply'
  | 'roleplay'
  | 'crisis_care';

export interface StickerItem {
  id: string;
  label: string;
  emotion_hint: string;
  emoji: string;
  bg: string;
  border: string;
  category: 'comfort' | 'love' | 'tangled' | 'mood';
}

export interface ImageAttachment {
  filename: string;
  mime_type: string;
  data_base64: string;
  preview_url?: string;
}

export interface SpeakerMapping {
  user_side: string;
  target_side: string;
  confirmed: boolean;
}

export interface ScriptOption {
  tier: 'steady' | 'flirty' | 'assertive';
  tier_label: string;
  message_text: string;
  timing: string;
  tradeoff: string;
  branch_positive: string;
  branch_ambiguous: string;
  branch_reject: string;
}

export interface FactBreakdown {
  known_facts: string[];
  reasonable_inferences: string[];
  key_unknowns: string[];
  source_note: string;
}

export interface ActionClosure {
  immediate_step: string;
  observation_window: string;
  stop_condition: string;
  follow_up_questions: string[];
}

export interface MemoryNotice {
  updated: boolean;
  op_ids: string[];
  summary: string;
  needs_consent_prompt: boolean;
}

export interface CrisisAlert {
  triggered: boolean;
  severity: 'none' | 'elevated' | 'critical';
  categories: string[];
  safety_steps: string[];
  hotlines: { name: string; number: string; note: string }[];
}

export interface StructuredCounselingCards {
  emotion_intensity: number;
  emotion_summary: string;
  dialogue_mode: DialogueMode;
  facts: FactBreakdown | null;
  recommended_choice: string;
  reasons: string[];
  scripts: ScriptOption[];
  action_closure: ActionClosure | null;
  loaded_references: {
    doc_id: string;
    title: string;
    category: string;
    reason: string;
  }[];
  needs_speaker_mapping: boolean;
  needs_onboarding: boolean;
}

export interface ChatReplyResponse {
  message_id: string;
  user_message_id?: string;
  session_id: string;
  character_gender: CharacterGender;
  character_emotion: CharacterEmotion;
  reply_sticker?: string | null;
  first_audio_url?: string | null;
  spoken_text: string;
  display_markdown: string;
  cards: StructuredCounselingCards;
  memory_notice: MemoryNotice;
  crisis_alert: CrisisAlert;
  using_demo_fallback: boolean;
  session_meter: {
    active_seconds?: number;
    turn_count?: number;
    billing_status?: string;
  };
}

export interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spoken_text?: string;
  sticker?: StickerItem;
  reply_sticker?: string | null;
  image_previews?: string[];
  character_gender?: CharacterGender;
  character_emotion?: CharacterEmotion;
  cards?: StructuredCounselingCards;
  memory_notice?: MemoryNotice;
  crisis_alert?: CrisisAlert;
  using_demo_fallback?: boolean;
  created_at: string;
}

export interface MemoryStatus {
  exists: boolean;
  consent_enabled: boolean;
  consent_at: string | null;
  paused: boolean;
  policy_version: string;
  memory_count: number;
  undo_count: number;
}

export interface RelationshipObject {
  subject_id: string;
  display_label: string;
  fields: Record<string, string>;
  events_count?: number;
}

export interface MemoryItem {
  id: string;
  scope: 'user' | 'object' | 'relationship' | 'event' | 'hypothesis';
  subject_id: string;
  field: string;
  value: string;
  source_type: string;
  occurred_at: string | null;
  confidence: string;
  updated_at: string;
}

export interface KnowledgeCatalogItem {
  doc_id: string;
  category: 'knowledge' | 'practical';
  title: string;
  rel_path: string;
  char_count: number;
  summary: string;
}

export interface PersonaPreset {
  key: string;
  label: string;
  desc: string;
}

export interface SessionItem {
  session_id: string;
  user_id: string;
  title: string;
  subject_id: string;
  character_gender: CharacterGender;
  persona_key: string;
  persona_label: string;
  custom_persona: string;
  started_at: string;
  last_active_at: string;
  active_seconds: number;
  turn_count: number;
  last_preview: string;
}

export interface DuoTranscriptEntry {
  speaker_slot: 'A' | 'B' | 'user';
  speaker_name: string;
  character_gender?: CharacterGender | null;
  persona_label: string;
  emotion: CharacterEmotion;
  text: string;
}

export interface DuoInteractResponse {
  session_a: {
    session_id: string;
    title: string;
    speaker_name: string;
    character_gender: CharacterGender;
    persona_label: string;
  };
  session_b: {
    session_id: string;
    title: string;
    speaker_name: string;
    character_gender: CharacterGender;
    persona_label: string;
  };
  new_turns: DuoTranscriptEntry[];
  joint_takeaway: string;
  loaded_references: {
    doc_id: string;
    title: string;
    category: string;
    reason: string;
  }[];
  using_demo_fallback: boolean;
}

export interface DailyMemoryItem {
  date: string;
  label: string;
  filename: string;
  rel_path: string;
  entries: number;
  char_count: number;
  preview: string;
}

export interface BootstrapResponse {
  runtime: {
    llm_configured: boolean;
    llm_model: string;
    llm_vision_enabled: boolean;
    tts_provider: string;
    tts_speed?: number;
    female_name: string;
    male_name: string;
  };
  memory_status: MemoryStatus;
  daily_memory_days: DailyMemoryItem[];
  memory_root_label: string;
  objects: RelationshipObject[];
  sessions: SessionItem[];
  persona_presets: PersonaPreset[];
  knowledge_summary: {
    total_docs: number;
    knowledge_count: number;
    practical_count: number;
    total_chars: number;
  };
}
