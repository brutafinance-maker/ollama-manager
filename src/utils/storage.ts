import { AIAccount } from '../types';

const STORAGE_KEY = 'ai_token_manager_accounts';

export const storage = {
  getAccounts: (userId: string): AIAccount[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      const all: AIAccount[] = data ? JSON.parse(data) : [];
      return all.filter(a => a.userId === userId);
    } catch (error) {
      console.error('Failed to parse accounts from localStorage', error);
      return [];
    }
  },

  saveAccounts: (accounts: AIAccount[], userId: string) => {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      const all: AIAccount[] = data ? JSON.parse(data) : [];
      // Replace only the ones belonging to this user
      const filtered = all.filter(a => a.userId !== userId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...filtered, ...accounts]));
    } catch (error) {
      console.error('Failed to save accounts to localStorage', error);
    }
  },

  addAccount: (account: AIAccount) => {
    const data = localStorage.getItem(STORAGE_KEY);
    const all: AIAccount[] = data ? JSON.parse(data) : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...all, account]));
  },

  updateAccount: (updatedAccount: AIAccount) => {
    const data = localStorage.getItem(STORAGE_KEY);
    const all: AIAccount[] = data ? JSON.parse(data) : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(
      all.map((acc) => (acc.id === updatedAccount.id ? updatedAccount : acc))
    ));
  },

  deleteAccount: (id: string) => {
    const data = localStorage.getItem(STORAGE_KEY);
    const all: AIAccount[] = data ? JSON.parse(data) : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all.filter((acc) => acc.id !== id)));
  },

  exportData: (userId: string) => {
    const data = localStorage.getItem(STORAGE_KEY);
    const all: AIAccount[] = data ? JSON.parse(data) : [];
    const userAccounts = all.filter(a => a.userId === userId);
    const blob = new Blob([JSON.stringify(userAccounts, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ollama-accounts-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  importData: (jsonData: string, userId: string): boolean => {
    try {
      const parsed = JSON.parse(jsonData);
      if (Array.isArray(parsed)) {
        // Tag with userId if not present, then merge
        const tagged = parsed.map(a => ({ ...a, userId }));
        
        const data = localStorage.getItem(STORAGE_KEY);
        const all: AIAccount[] = data ? JSON.parse(data) : [];
        const filtered = all.filter(a => a.userId !== userId);
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...filtered, ...tagged]));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to import data', error);
      return false;
    }
  }
};
