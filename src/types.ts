
export type ServiceType = 'Ollama';

export type AccountStatus = 'active' | 'exhausted' | 'resetting' | 'blocked';

export interface AIAccount {
  id: string;
  userId: string; // Linked to Firebase user
  name: string;
  service: ServiceType;
  apiKey: string;
  tokenLimit: number;
  tokensUsed: number;
  status: AccountStatus;
  resetDate: string; // ISO string
  resetCount: number; // For progressive reset time
  createdAt: string; // ISO string
}

export interface DashboardStats {
  totalAccounts: number;
  activeAccounts: number;
  exhaustedAccounts: number;
  resettingAccounts: number;
  totalTokensAvailable: number;
  totalTokensUsed: number;
}
