export interface AgentLog {
  agent: 'Reporter' | 'Verifier' | 'Prioritizer' | 'Predictor' | 'Coordinator' | 'Resolver';
  timestamp: string;
  status: 'thinking' | 'completed' | 'failed';
  output: string;
}

export interface EnvironmentalImpact {
  wasteKg?: number;
  waterSavedLiters?: number;
  co2SavedKg?: number;
  greenCoverSqm?: number;
}

export interface Comment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
  aiStatus: string; // 'approved' | 'flagged'
  moderationOutput: string;
  image?: string; // base64 URL or standard template URL
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'reported' | 'verified' | 'prioritized' | 'coordinated' | 'resolving' | 'resolved';
  lat: number;
  lng: number;
  image?: string; // base64 URL or standard template URL
  severity: number; // 1-10
  urgencyScore: number; // 1-10
  prioritizerReason?: string;
  reporterName: string;
  agentLogs: AgentLog[];
  duplicateOf?: string | null;
  verificationConfidence?: number;
  verificationReason?: string;
  volunteerCount: number;
  assignedVolunteers: string[];
  authorityComplaint?: string;
  predictedImpact?: string;
  environmentalImpact?: EnvironmentalImpact;
  weatherRisk?: string;
  address: string;
  createdAt: string;
  resolvedAt?: string | null;
  comments?: Comment[];
}

export interface Volunteer {
  id: string;
  name: string;
  points: number;
  badges: string[];
  skills: string[];
  active: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  points: number;
  progress: number;
  maxProgress: number;
  completed: boolean;
  category: string;
}

export interface LeaderboardEntry {
  name: string;
  points: number;
  resolvedCount: number;
  badges: string[];
}
