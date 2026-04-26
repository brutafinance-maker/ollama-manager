/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  RotateCcw, 
  Download, 
  Upload, 
  Activity, 
  Database, 
  Key, 
  BarChart3,
  AlertCircle,
  X,
  Eye,
  EyeOff,
  Trash2,
  ExternalLink,
  LogOut,
  LogIn,
  Ghost
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Chart as ChartJS, 
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title 
} from 'chart.js';
import { Pie } from 'react-chartjs-2';
import { format, formatDistanceToNow, isPast, parseISO, addHours } from 'date-fns';
import { AIAccount, ServiceType, AccountStatus, DashboardStats } from './types';
import { storage } from './utils/storage';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { auth } from './lib/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  onAuthStateChanged, 
  signOut,
  User 
} from 'firebase/auth';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<AIAccount[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AIAccount | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<AccountStatus | 'All'>('All');
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        setAccounts(storage.getAccounts(u.uid));
      } else {
        setAccounts([]);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      console.error('Auth failed', error);
      let message = 'Erro ao realizar autenticação.';
      if (error.code === 'auth/user-not-found') message = 'Usuário não encontrado.';
      if (error.code === 'auth/wrong-password') message = 'Senha incorreta.';
      if (error.code === 'auth/email-already-in-use') message = 'E-mail já está em uso.';
      if (error.code === 'auth/weak-password') message = 'A senha deve ter pelo menos 6 caracteres.';
      alert(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const stats = useMemo((): DashboardStats => {
    return {
      totalAccounts: accounts.length,
      activeAccounts: accounts.filter(a => a.status === 'active').length,
      exhaustedAccounts: accounts.filter(a => a.status === 'exhausted').length,
      resettingAccounts: accounts.filter(a => a.status === 'resetting').length,
      totalTokensAvailable: accounts.reduce((acc, a) => acc + a.tokenLimit, 0),
      totalTokensUsed: accounts.reduce((acc, a) => acc + a.tokensUsed, 0),
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    return accounts
      .filter(acc => {
        const matchesSearch = acc.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = filterStatus === 'All' || acc.status === filterStatus;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        if (a.status === 'active' && b.status !== 'active') return -1;
        if (a.status !== 'active' && b.status === 'active') return 1;
        return parseISO(a.resetDate).getTime() - parseISO(b.resetDate).getTime();
      });
  }, [accounts, searchQuery, filterStatus]);

  const handleSaveAccount = (account: AIAccount) => {
    if (!user) return;
    let updated;
    const exists = accounts.find(a => a.id === account.id);
    if (exists) {
      updated = accounts.map(a => a.id === account.id ? account : a);
    } else {
      updated = [...accounts, account];
    }
    setAccounts(updated);
    storage.saveAccounts(updated, user.uid);
    setIsModalOpen(false);
    setEditingAccount(null);
  };

  const handleDeleteAccount = (id: string) => {
    if (!user) return;
    if (confirm('Tem certeza que deseja excluir esta conta?')) {
      const updated = accounts.filter(a => a.id !== id);
      setAccounts(updated);
      storage.saveAccounts(updated, user.uid);
    }
  };

  const handleMarkAsExhausted = (id: string) => {
    if (!user) return;
    const updated = accounts.map(a => {
      if (a.id === id) {
        const nextResetCount = a.resetCount + 1;
        const waitHours = nextResetCount * 2;
        return { 
          ...a, 
          status: 'resetting' as AccountStatus, 
          tokensUsed: a.tokenLimit,
          resetCount: nextResetCount,
          resetDate: addHours(new Date(), waitHours).toISOString()
        };
      }
      return a;
    });
    setAccounts(updated);
    storage.saveAccounts(updated, user.uid);
  };

  const handleMarkAsReset = (id: string) => {
    if (!user) return;
    const updated = accounts.map(a => {
      if (a.id === id) {
        return { ...a, status: 'active' as AccountStatus, tokensUsed: 0 };
      }
      return a;
    });
    setAccounts(updated);
    storage.saveAccounts(updated, user.uid);
  };

  const handleExport = () => user && storage.exportData(user.uid);
  
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user) return;
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (storage.importData(content, user.uid)) {
          setAccounts(storage.getAccounts(user.uid));
          alert('Dados importados com sucesso!');
        } else {
          alert('Falha ao importar dados. Verifique o formato do arquivo.');
        }
      };
      reader.readAsText(file);
    }
  };

  const toggleKeyVisibility = (id: string) => {
    setShowKey(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const chartData = {
    labels: ['Ativas', 'Esgotadas', 'Resetando', 'Bloqueadas'],
    datasets: [
      {
        data: [
          accounts.filter(a => a.status === 'active').length,
          accounts.filter(a => a.status === 'exhausted').length,
          accounts.filter(a => a.status === 'resetting').length,
          accounts.filter(a => a.status === 'blocked').length,
        ],
        backgroundColor: [
          '#10b981',
          '#ef4444',
          '#f59e0b',
          '#6b7280',
        ],
        borderWidth: 0,
      },
    ],
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-md w-full p-8 space-y-6"
        >
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Ghost size={32} className="text-blue-500" />
            </div>
            <h1 className="text-2xl font-bold">Ollama Manager</h1>
            <p className="text-zinc-500 text-sm">
              {authMode === 'login' ? 'Acesse sua conta para gerenciar suas APIs' : 'Crie sua conta para começar'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">E-mail</label>
              <input 
                required
                type="email" 
                placeholder="seu@email.com" 
                className="input-field w-full py-2.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">Senha</label>
              <input 
                required
                type="password" 
                placeholder="••••••••" 
                className="input-field w-full py-2.5"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit"
              disabled={authLoading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {authLoading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
              ) : (
                <>
                  <LogIn size={20} />
                  {authMode === 'login' ? 'Entrar' : 'Cadastrar'}
                </>
              )}
            </button>
          </form>

          <div className="text-center">
            <button 
              onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
              className="text-sm text-zinc-400 hover:text-blue-400 transition-colors"
            >
              {authMode === 'login' ? 'Não tem uma conta? Cadastre-se' : 'Já tem uma conta? Faça login'}
            </button>
          </div>
          
          <div className="pt-4 border-t border-zinc-900">
            <p className="text-[10px] text-zinc-600 text-center uppercase tracking-tight">
              Os dados são armazenados localmente e vinculados ao seu ID
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
            <Ghost className="text-blue-500" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Ollama Manager</h1>
            <p className="text-zinc-400 mt-1">Bem-vindo, {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleLogout} className="p-2 hover:bg-zinc-800 text-zinc-400 rounded-lg transition-colors" title="Sair">
            <LogOut size={18} />
          </button>
          <div className="h-8 w-[1px] bg-zinc-800 mx-2 hidden md:block" />
          <label className="btn-secondary flex items-center gap-2 cursor-pointer">
            <Upload size={18} />
            <span className="hidden sm:inline">Importar</span>
            <input type="file" className="hidden" onChange={handleImport} accept=".json" />
          </label>
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download size={18} />
            <span className="hidden sm:inline">Exportar</span>
          </button>
          <button 
            onClick={() => { setEditingAccount(null); setIsModalOpen(true); }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={18} />
            Nova API
          </button>
        </div>
      </header>

      {/* Hero Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          icon={<Database className="text-blue-500" />} 
          label="Total de APIs" 
          value={stats.totalAccounts} 
        />
        <StatCard 
          icon={<Activity className="text-emerald-500" />} 
          label="Prontas p/ Uso" 
          value={stats.activeAccounts} 
        />
        <StatCard 
          icon={<AlertCircle className="text-amber-500" />} 
          label="Reset Progressivo" 
          value={stats.resettingAccounts} 
        />
        <StatCard 
          icon={<RotateCcw className="text-zinc-500" />} 
          label="Carga Global" 
          value={`${((stats.totalTokensUsed / (stats.totalTokensAvailable || 1)) * 100).toFixed(1)}%`}
          subValue={`${stats.totalTokensUsed.toLocaleString()} / ${stats.totalTokensAvailable.toLocaleString()}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main List */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between glass-card p-4">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
              <input 
                type="text" 
                placeholder="Buscar por nome..." 
                className="input-field w-full pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select 
                className="input-field grow sm:grow-0"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as AccountStatus | 'All')}
              >
                <option value="All">Todos Status</option>
                <option value="active">Pronto</option>
                <option value="exhausted">Esgotado</option>
                <option value="resetting">Resetando</option>
                <option value="blocked">Bloqueado</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {filteredAccounts.length === 0 ? (
              <div className="text-center py-12 glass-card border-dashed">
                <p className="text-zinc-500">Nenhuma API configurada.</p>
              </div>
            ) : (
              filteredAccounts.map(account => (
                <motion.div 
                  layout
                  key={account.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="glass-card p-5 group flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg bg-zinc-800 text-zinc-200 border border-zinc-700"
                    )}>
                      O
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{account.name}</h3>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider",
                          getStatusStyle(account.status)
                        )}>
                          {account.status}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">Reset Count: {account.resetCount}</p>
                    </div>
                  </div>

                  <div className="grow sm:px-8 space-y-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-500">Capacidade</span>
                      <span className="text-zinc-300 font-mono">
                        {account.tokensUsed.toLocaleString()} / {account.tokenLimit.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-500",
                          getTokenUsageColor(account.tokensUsed / account.tokenLimit)
                        )}
                        style={{ width: `${Math.min((account.tokensUsed / account.tokenLimit) * 100, 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <RotateCcw size={10} />
                          {isPast(parseISO(account.resetDate)) 
                            ? <span className="text-emerald-500 font-medium">Tempo de reset atingido!</span> 
                            : `Reset em ${formatDistanceToNow(parseISO(account.resetDate), { addSuffix: true })}`
                          }
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                         <span className="font-mono text-[10px] break-all max-w-[120px] truncate">
                           {showKey[account.id] ? account.apiKey : '••••••••••••••••'}
                         </span>
                         <button 
                            onClick={() => toggleKeyVisibility(account.id)}
                            className="p-1 hover:bg-zinc-800 rounded text-zinc-400"
                         >
                           {showKey[account.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                         </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    {account.status === 'active' && (
                      <button 
                        onClick={() => handleMarkAsExhausted(account.id)}
                        className="p-2 hover:bg-orange-500/10 text-orange-500 rounded-lg transition-colors border border-orange-500/20 text-xs flex items-center gap-1"
                        title="Marcar como esgotada (inicia reset progressivo)"
                      >
                        <AlertCircle size={18} />
                        <span className="sm:hidden">Esgotar</span>
                      </button>
                    )}
                    {(account.status !== 'active' && isPast(parseISO(account.resetDate))) && (
                      <button 
                        onClick={() => handleMarkAsReset(account.id)}
                        className="p-2 hover:bg-emerald-500/10 text-emerald-500 rounded-lg transition-colors border border-emerald-500/20"
                        title="Liberar para uso"
                      >
                        <RotateCcw size={18} />
                      </button>
                    )}
                    <button 
                      onClick={() => { setEditingAccount(account); setIsModalOpen(true); }}
                      className="p-2 hover:bg-zinc-800 text-zinc-400 rounded-lg transition-colors"
                    >
                      <BarChart3 size={18} />
                    </button>
                    <button 
                      onClick={() => handleDeleteAccount(account.id)}
                      className="p-2 hover:bg-red-500/10 text-red-400 rounded-lg transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Sidebar Charts & Info */}
        <aside className="space-y-6">
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <BarChart3 size={16} /> Status das APIs
            </h3>
            <div className="aspect-square relative flex items-center justify-center">
              {accounts.length > 0 ? (
                <Pie data={chartData} options={{ plugins: { legend: { display: false } } }} />
              ) : (
                <p className="text-zinc-600 text-sm">Sem dados</p>
              )}
            </div>
            <div className="mt-6 space-y-2">
               <LegendItem color="bg-emerald-500" label="Prontas" count={stats.activeAccounts} />
               <LegendItem color="bg-red-500" label="Esgotadas" count={stats.exhaustedAccounts} />
               <LegendItem color="bg-amber-500" label="Em Reset" count={stats.resettingAccounts} />
            </div>
          </div>

          <div className="glass-card p-6 border-blue-500/20">
             <h3 className="text-sm font-semibold mb-3">Lógica de Reset</h3>
             <p className="text-[11px] text-zinc-400 leading-relaxed mb-3">
               Ao marcar uma API como esgotada, o sistema aplica um atraso progressivo:
             </p>
             <ul className="space-y-2">
                <li className="text-[10px] flex items-center justify-between text-zinc-500">
                  <span>1º Reset:</span>
                  <span className="text-blue-400 font-mono">2 horas</span>
                </li>
                <li className="text-[10px] flex items-center justify-between text-zinc-500">
                  <span>2º Reset:</span>
                  <span className="text-blue-400 font-mono">4 horas</span>
                </li>
                <li className="text-[10px] flex items-center justify-between text-zinc-500">
                  <span>N-ésimo Reset:</span>
                  <span className="text-blue-400 font-mono">N x 2 horas</span>
                </li>
             </ul>
             <div className="mt-4 pt-4 border-t border-zinc-800">
                <p className="text-[9px] text-zinc-600 italic">O contador de reset persiste para cada conta individualmente.</p>
             </div>
          </div>
        </aside>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative glass-card w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between p-6 border-b border-zinc-800 bg-[#1c1c1f]">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  {editingAccount ? 'Editar API' : 'Nova API Ollama'}
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <AccountForm 
                userId={user?.uid || ''}
                account={editingAccount} 
                onSave={handleSaveAccount} 
                onCancel={() => setIsModalOpen(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ icon, label, value, subValue }: { icon: React.ReactNode, label: string, value: string | number, subValue?: string }) {
  return (
    <div className="glass-card p-5 relative overflow-hidden transition-all hover:scale-[1.02] cursor-default">
      <div className="flex items-center gap-3 mb-1">
        {icon}
        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">{label}</span>
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {subValue && <div className="text-[10px] text-zinc-500 mt-1">{subValue}</div>}
    </div>
  );
}

function LegendItem({ color, label, count }: { color: string, label: string, count: number }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <div className="flex items-center gap-2">
        <div className={cn("w-2 h-2 rounded-full", color)} />
        <span className="text-zinc-400">{label}</span>
      </div>
      <span className="text-zinc-200 font-medium">{count}</span>
    </div>
  );
}

function AccountForm({ userId, account, onSave, onCancel }: { userId: string, account: AIAccount | null, onSave: (acc: AIAccount) => void, onCancel: () => void }) {
  const [formData, setFormData] = useState<Partial<AIAccount>>(account || {
    name: '',
    service: 'Ollama',
    apiKey: '',
    tokenLimit: 1000,
    tokensUsed: 0,
    status: 'active',
    resetCount: 0,
    resetDate: new Date().toISOString(),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalData: AIAccount = {
      id: account?.id || Math.random().toString(36).substr(2, 9),
      userId: userId,
      name: formData.name || 'Nova API',
      service: 'Ollama',
      apiKey: formData.apiKey || '',
      tokenLimit: formData.tokenLimit || 0,
      tokensUsed: formData.tokensUsed || 0,
      status: formData.status as AccountStatus,
      resetCount: formData.resetCount || 0,
      resetDate: formData.resetDate || new Date().toISOString(),
      createdAt: account?.createdAt || new Date().toISOString(),
    };
    onSave(finalData);
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-400">Nome Identificador</label>
          <input 
            required
            type="text" 
            placeholder="Ex: Ollama 01" 
            className="input-field w-full"
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-400">Endpoint / API Key</label>
        <div className="relative">
          <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
          <input 
            type="text" // Ollama might use a URL or key
            placeholder="http://localhost:11434 ou key..." 
            className="input-field w-full pl-10"
            value={formData.apiKey}
            onChange={(e) => setFormData({...formData, apiKey: e.target.value})}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-400">Limite de Tokens (Estimado)</label>
          <input 
            type="number" 
            className="input-field w-full"
            value={formData.tokenLimit}
            onChange={(e) => setFormData({...formData, tokenLimit: parseInt(e.target.value) || 0})}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-400">Tokens Usados</label>
          <input 
            type="number" 
            className="input-field w-full"
            value={formData.tokensUsed}
            onChange={(e) => setFormData({...formData, tokensUsed: parseInt(e.target.value) || 0})}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-400">Status Atual</label>
          <select 
            className="input-field w-full"
            value={formData.status}
            onChange={(e) => setFormData({...formData, status: e.target.value as AccountStatus})}
          >
            <option value="active">Pronto</option>
            <option value="exhausted">Esgotado</option>
            <option value="resetting">Resetando</option>
            <option value="blocked">Bloqueado</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-400">Reset Count Manuseado</label>
          <input 
            type="number" 
            className="input-field w-full"
            value={formData.resetCount}
            onChange={(e) => setFormData({...formData, resetCount: parseInt(e.target.value) || 0})}
          />
        </div>
      </div>

      <div className="pt-4 flex gap-3">
        <button type="button" onClick={onCancel} className="btn-secondary grow">Cancelar</button>
        <button type="submit" className="btn-primary grow">{account ? 'Salvar' : 'Adicionar Ollama'}</button>
      </div>
    </form>
  );
}

// Helpers
function getStatusStyle(status: AccountStatus) {
  switch (status) {
    case 'active': return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    case 'exhausted': return 'bg-red-500/10 text-red-400 border border-red-500/20';
    case 'resetting': return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
    case 'blocked': return 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/20';
  }
}

function getTokenUsageColor(ratio: number) {
  if (ratio >= 1) return 'bg-red-500';
  if (ratio > 0.8) return 'bg-orange-500';
  if (ratio > 0.5) return 'bg-amber-500';
  return 'bg-emerald-500';
}

