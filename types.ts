
import { GroundingChunk } from "@google/genai";

export enum Tab {
    Home = 'HOME',
    DailyCampaign = 'DAILY_CAMPAIGN',
    Content = 'CONTENT',
    Image = 'IMAGE',
    Video = 'VIDEO',
    Automation = 'AUTOMATION',
    Live = 'LIVE',
}

export interface ChatMessage {
    role: 'user' | 'model';
    text: string;
    image?: string | null;
    groundingSources?: GroundingChunk[] | null;
    suggestions?: string[];
}

export interface ContentFormData {
    initialIdea: string;
    format: string;
    productDescription: string;
    targetAudience: string;
    sellingPoints: string;
    toneOfVoice: string;
    postFormat: string;
}

export interface ContextSuggestion {
  productDescription: string;
  targetAudience: string;
  sellingPoints: string;
}

export interface ImageFormData {
    initialIdea: string;
    mainSubject: string;
    style: string;
    keyElements: string;
    aspectRatio: string;
}

export interface ImageContextSuggestion {
  mainSubject: string;
  style: string;
  keyElements: string;
}

export interface VideoFormData {
    initialIdea: string;
    mainTheme: string;
    mainScenes: string;
    atmosphere: string;
    targetAudience: string;
    // For video analysis
    analysisVideoFile: File | null;
    analysisMessages: ChatMessage[];
}

export interface VideoContextSuggestion {
  mainTheme: string;
  mainScenes: string;
  atmosphere: string;
  targetAudience: string;
}


export interface VideoScene {
    id: number;
    description: string;
}

export interface VideoSceneConcept {
    title: string;
    description: string;
    scenes: VideoScene[];
    previewImageUrl: string;
}

// --- Automation Types ---

export enum AutomationTrigger {
    NewLead = 'NEW_LEAD',
    Birthday = 'BIRTHDAY',
    ContractRenewal = 'CONTRACT_RENEWAL',
}

export enum AutomationAction {
    SendEmail = 'SEND_EMAIL',
    SendZalo = 'SEND_ZALO',
    CreateTask = 'CREATE_TASK',
}

export interface AutomationRule {
    id: number;
    name: string;
    trigger: AutomationTrigger;
    triggerDescription: string;
    action: AutomationAction;
    actionPrompt: string; // The prompt for the AI to generate content
    actionDescription: string; // The display text for the action
    isActive: boolean;
}

// --- Daily Campaign Types ---
export interface ContentCalendarDay {
    id: number;
    day: number;
    post_topic: string;
    video_idea: string;
    image_idea: string;
}

export interface DailyProductionResult {
    article: string | null;
    illustrativeImages: string[];
    videoPrompt: string | null;
}