import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CATEGORIES, getCategoryName } from '../data/wordBank';
import { CategoryId, WordEntry } from '../types/game';
import { apiUrl } from '../utils/api';

interface AdminPortalProps {
  words: WordEntry[];
  onRefreshFromServer: () => void;
  onExitAdmin: () => void;
}

interface AdminOverview {
  totalWords: number;
  activeWords: number;
  activeRoomsCount: number;
  activeRooms: Array<{
    roomCode: string;
    phase: string;
    playerCount: number;
    mode: string;
    roundNumber: number;
  }>;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  words,
  onRefreshFromServer,
  onExitAdmin,
}) => {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    usingEnvSecret: boolean;
  } | null>(null);
  const [authError, setAuthError] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryId | 'all'>('all');
  const [newWord, setNewWord] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryId>('naija_food');
  const [newHint, setNewHint] = useState('');
  const [newRelated, setNewRelated] = useState('');
  const [formError, setFormError] = useState('');

  const fetchAdminStatus = () => {
    fetch(apiUrl('/api/admin/status'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setAdminStatus(data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchAdminStatus();
  }, []);

  const loadOverview = (token: string) => {
    fetch(apiUrl('/api/admin/overview'), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.status === 401) {
          setAdminToken(null);
          setOverview(null);
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (data) setOverview(data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, words.length]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(apiUrl('/api/admin/auth'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.error || 'Invalid admin passcode.');
        if (res.status === 403) {
          fetchAdminStatus();
        }
        return;
      }
      const data = await res.json();
      setAdminToken(data.token);
      setPasscode('');
    } catch {
      setAuthError('Unable to reach ONIRO server.');
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcode.length < 8) {
      setAuthError('Passcode must be at least 8 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/admin/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.error || 'Failed to set admin passcode.');
        fetchAdminStatus();
        return;
      }
      const data = await res.json();
      setAdminToken(data.token);
      setAdminStatus({ configured: true, usingEnvSecret: false });
      setPasscode('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Unable to reach ONIRO server.');
    }
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormError('');
    const cleanWord = newWord.trim();
    const cleanHint = newHint.trim();
    if (!cleanWord || !cleanHint) {
      setFormError('Word and easy hint are required.');
      return;
    }

    const res = await fetch(apiUrl('/api/admin/words'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        word: cleanWord,
        category: newCategory,
        hint: cleanHint,
        relatedWord: newRelated.trim() || cleanWord,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setFormError(err.error || 'Failed to add word.');
      return;
    }

    setNewWord('');
    setNewHint('');
    setNewRelated('');
    onRefreshFromServer();
    loadOverview(adminToken);
  };

  const handleToggleWord = async (entry: WordEntry) => {
    if (!adminToken) return;
    await fetch(apiUrl(`/api/admin/words/${entry.id}`), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: !entry.isActive }),
    });
    onRefreshFromServer();
  };

  const handleDeleteWord = async (id: string) => {
    if (!adminToken) return;
    await fetch(apiUrl(`/api/admin/words/${id}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    onRefreshFromServer();
  };

  const filteredWords = words.filter((w) => {
    const matchesCat = selectedCat === 'all' || w.category === selectedCat;
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      w.word.toLowerCase().includes(q) ||
      w.hint.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#0A0A09] text-[#F4EBDD] pb-16">
      <header className="sticky top-0 z-30 bg-[#0A0A09]/90 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={onExitAdmin}
            className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to ONIRO</span>
          </button>

          <span className="font-display font-extrabold text-lg text-[#F4EBDD]">
            ONIRO Admin
          </span>

          <div className="w-24 text-right text-xs text-[#E26D27] font-mono-nums">
            {adminToken ? 'Unlocked' : 'Locked'}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        {!adminToken ? (
          adminStatus && !adminStatus.configured ? (
            <div className="max-w-md mx-auto p-7 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <div className="w-11 h-11 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold font-display">
                Set Admin Passcode
              </h1>
              <p className="mt-1 text-sm text-[#B6ABA0]">
                No server passcode secret is set yet. Set your admin passcode below for this running server, or configure <code className="text-[#F4EBDD]">ADMIN_PASSCODE</code> in AI Studio Secrets for permanent deploys.
              </p>
              <form onSubmit={handleClaimAdmin} className="mt-5 space-y-3">
                <input
                  type="password"
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter new admin passcode (min 8 chars)"
                  className="w-full px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
                <input
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Confirm admin passcode"
                  className="w-full px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
                {authError && (
                  <p className="text-xs text-[#FF7A66]">{authError}</p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-sm hover:bg-[#F07E38] cursor-pointer"
                >
                  Save &amp; Unlock Admin
                </button>
              </form>
            </div>
          ) : (
            <div className="max-w-md mx-auto p-7 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <div className="w-11 h-11 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold font-display">
                Admin Console
              </h1>
              <p className="mt-1 text-sm text-[#B6ABA0]">
                Verify server admin credentials to manage the shared Nigerian word database and live game rooms.
              </p>
              <form onSubmit={handleLogin} className="mt-5 space-y-3">
                <input
                  type="password"
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter admin passcode"
                  className="w-full px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
                {authError && (
                  <p className="text-xs text-[#FF7A66]">{authError}</p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-sm hover:bg-[#F07E38] cursor-pointer"
                >
                  Unlock Admin
                </button>
              </form>
            </div>
          )
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825]">
                <p className="text-xs text-[#B6ABA0]">Active Words</p>
                <p className="mt-1 text-3xl font-extrabold font-mono-nums text-[#F4EBDD]">
                  {overview?.activeWords ?? words.filter((w) => w.isActive).length}{' '}
                  <span className="text-sm font-normal text-[#B6ABA0]">
                    / {overview?.totalWords ?? words.length}
                  </span>
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825]">
                <p className="text-xs text-[#B6ABA0]">Active Online Rooms</p>
                <p className="mt-1 text-3xl font-extrabold font-mono-nums text-[#E26D27]">
                  {overview?.activeRoomsCount ?? 0}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825] flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#B6ABA0]">Session Status</p>
                  <p className="mt-1 text-base font-bold text-[#F4EBDD] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#E26D27]" />
                    <span>Authorized</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (adminToken) {
                      fetch(apiUrl('/api/admin/logout'), {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${adminToken}` },
                      }).catch(() => {});
                    }
                    setAdminToken(null);
                    setOverview(null);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0A0A09] border border-[#2B2825] text-xs text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
                >
                  Lock
                </button>
              </div>
            </div>

            {overview && overview.activeRooms.length > 0 && (
              <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825]">
                <h2 className="text-lg font-bold font-display mb-3">
                  Live Multiplayer Rooms
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {overview.activeRooms.map((r) => (
                    <div
                      key={r.roomCode}
                      className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]"
                    >
                      <p className="font-mono-nums font-bold text-[#E26D27]">
                        {r.roomCode}
                      </p>
                      <p className="text-xs text-[#B6ABA0] mt-1">
                        {r.playerCount} players · {r.phase} · Round {r.roundNumber}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={handleAddWord}
              className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-4"
            >
              <h2 className="text-lg font-bold font-display">Add Word to Shared Bank</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="Secret Word"
                  className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CategoryId)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newHint}
                  onChange={(e) => setNewHint(e.target.value)}
                  placeholder="Easy Oniro Hint"
                  className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                />
                <input
                  type="text"
                  value={newRelated}
                  onChange={(e) => setNewRelated(e.target.value)}
                  placeholder="Odd Word (Who Be That)"
                  className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                />
              </div>
              {formError && <p className="text-xs text-[#FF7A66]">{formError}</p>}
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E26D27] text-[#0A0A09] font-bold text-sm inline-flex items-center gap-2 hover:bg-[#F07E38] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Word</span>
              </button>
            </form>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#B6ABA0] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter words..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                  />
                </div>
                <select
                  value={selectedCat}
                  onChange={(e) =>
                    setSelectedCat(e.target.value as CategoryId | 'all')
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]"
                >
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825] max-h-[460px] overflow-y-auto">
                {filteredWords.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p
                        className={`font-semibold truncate ${
                          item.isActive ? 'text-[#F4EBDD]' : 'text-[#787166] line-through'
                        }`}
                      >
                        {item.word}
                      </p>
                      <p className="text-xs text-[#B6ABA0] truncate">
                        {getCategoryName(item.category)} · Hint: {item.hint} · Odd: {item.relatedWord}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleWord(item)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                          item.isActive
                            ? 'bg-[#F4EBDD] text-[#0A0A09]'
                            : 'bg-[#1E1C1A] text-[#B6ABA0]'
                        }`}
                      >
                        {item.isActive && <Check className="w-3.5 h-3.5" />}
                        <span>{item.isActive ? 'Active' : 'Off'}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteWord(item.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#1E1C1A] text-[#B6ABA0] hover:text-[#FF7A66] cursor-pointer"
                        aria-label={`Delete ${item.word}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
