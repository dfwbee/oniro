import React, { useEffect, useState } from 'react';
import { Award, Globe, History, Trash2, Trophy, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  CloudLeaderboardEntry,
  fetchGlobalLeaderboard,
} from '../services/onlineBackend';
import { LocalProfileStats } from '../types/game';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: LocalProfileStats;
  onResetStats: () => void;
}

const MODE_LABELS: Record<string, string> = {
  classic: 'Classic Oniro',
  double_wahala: 'Double Wahala',
  who_be_that: 'Who Be That?',
  family_wahala: 'Family Wahala',
  na_who_sabi: 'Na Who Sabi?',
};

export const StatsModal: React.FC<StatsModalProps> = ({
  isOpen,
  onClose,
  stats,
  onResetStats,
}) => {
  const [boardTab, setBoardTab] = useState<'local' | 'global'>('local');
  const [globalBoard, setGlobalBoard] = useState<CloudLeaderboardEntry[]>([]);
  const [loadingGlobal, setLoadingGlobal] = useState(false);

  useEffect(() => {
    if (!isOpen || !isSupabaseConfigured) return;
    setLoadingGlobal(true);
    fetchGlobalLeaderboard()
      .then((rows) => setGlobalBoard(rows))
      .catch(() => {})
      .finally(() => setLoadingGlobal(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const rankedPlayers = Object.values(stats.leaderboard).sort(
    (a, b) => b.points - a.points || b.wins - a.wins
  );

  const bestModeEntry = Object.entries(stats.modeWins).sort(
    (a, b) => b[1] - a[1]
  )[0];
  const bestModeLabel =
    bestModeEntry && bestModeEntry[1] > 0
      ? MODE_LABELS[bestModeEntry[0]] || 'Classic Oniro'
      : 'None yet';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-[#141312] border border-[#2B2825] rounded-t-3xl sm:rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto text-[#F4EBDD]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2B2825]">
          <div>
            <h2 className="text-2xl font-semibold font-display">Squad Stats & Leaderboard</h2>
            <p className="text-sm text-[#B6ABA0] mt-0.5">
              Saved across your Pass-the-Phone and Online sessions
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27] transition-colors cursor-pointer"
            aria-label="Close stats"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
            <p className="text-xs text-[#B6ABA0]">Games Played</p>
            <p className="text-2xl font-semibold font-mono-nums mt-1 text-[#F4EBDD]">
              {stats.totalGames}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
            <p className="text-xs text-[#B6ABA0]">Squad Wins</p>
            <p className="text-2xl font-semibold font-mono-nums mt-1 text-[#F4EBDD]">
              {stats.totalWins}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
            <p className="text-xs text-[#B6ABA0]">Oniro Escapes</p>
            <p className="text-2xl font-semibold font-mono-nums mt-1 text-[#E26D27]">
              {stats.totalLosses}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
            <p className="text-xs text-[#B6ABA0]">Best Mode</p>
            <p className="text-sm font-semibold mt-2 text-[#E26D27] truncate">
              {bestModeLabel}
            </p>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold font-display flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E26D27]" />
                <span>Leaderboard</span>
              </h3>
              {isSupabaseConfigured && (
                <div className="flex items-center rounded-lg bg-[#0A0A09] border border-[#2B2825] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setBoardTab('local')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      boardTab === 'local'
                        ? 'bg-[#E26D27] text-[#0A0A09]'
                        : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                    }`}
                  >
                    This Device
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTab('global')}
                    className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                      boardTab === 'global'
                        ? 'bg-[#E26D27] text-[#0A0A09]'
                        : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    <span>Global Online</span>
                  </button>
                </div>
              )}
            </div>
            {boardTab === 'local' && stats.totalGames > 0 && (
              <button
                onClick={onResetStats}
                className="text-xs text-[#B6ABA0] hover:text-[#FF7A66] flex items-center gap-1.5 py-1.5 px-3 rounded-lg hover:bg-[#0A0A09] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Stats</span>
              </button>
            )}
          </div>

          {boardTab === 'global' ? (
            loadingGlobal ? (
              <div className="p-6 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
                Loading global standings...
              </div>
            ) : globalBoard.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
                No online rounds synced yet. Finish an Online Room round to rank globally!
              </div>
            ) : (
              <div className="divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825] overflow-hidden">
                {globalBoard.map((entry, idx) => (
                  <div
                    key={entry.playerKey}
                    className="flex items-center justify-between px-4 py-3 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-sm font-mono-nums font-semibold text-[#E26D27]">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F4EBDD] truncate">
                          {entry.displayName}
                        </p>
                        <p className="text-xs text-[#B6ABA0]">
                          {entry.wins} wins · {entry.gamesPlayed} rounds
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono-nums font-semibold text-lg text-[#E26D27]">
                        {entry.points}
                      </span>
                      <span className="text-xs text-[#B6ABA0] ml-1">pts</span>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : rankedPlayers.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
              No rounds recorded yet. Play your first game to rank the squad!
            </div>
          ) : (
            <div className="divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825] overflow-hidden">
              {rankedPlayers.slice(0, 12).map((entry, idx) => (
                <div
                  key={entry.displayName}
                  className="flex items-center justify-between px-4 py-3 gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-sm font-mono-nums font-semibold text-[#E26D27]">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F4EBDD] truncate">
                        {entry.displayName}
                      </p>
                      <p className="text-xs text-[#B6ABA0]">
                        {entry.wins} wins · {entry.gamesPlayed} rounds
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-nums font-semibold text-lg text-[#E26D27]">
                      {entry.points}
                    </span>
                    <span className="text-xs text-[#B6ABA0] ml-1">pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Achievement Badges */}
        <div className="mt-6">
          <h3 className="text-lg font-semibold font-display flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-[#E26D27]" />
            <span>Achievements</span>
          </h3>
          {stats.achievements.length === 0 ? (
            <p className="text-sm text-[#B6ABA0]">
              Complete rounds to unlock Naija party badges.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stats.achievements.map((badge) => (
                <div
                  key={badge.id}
                  className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]"
                >
                  <p className="font-semibold text-[#E26D27] text-sm">
                    {badge.title}
                  </p>
                  <p className="text-xs text-[#B6ABA0] mt-1">
                    {badge.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent History */}
        {stats.history.length > 0 && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold font-display flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-[#B6ABA0]" />
              <span>Recent Rounds</span>
            </h3>
            <div className="space-y-2">
              {stats.history.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F4EBDD] truncate">
                      {item.secretWord} · {MODE_LABELS[item.mode]}
                    </p>
                    <p className="text-xs text-[#B6ABA0] truncate">
                      {item.headline}
                    </p>
                  </div>
                  <span className="text-xs text-[#E26D27] shrink-0">
                    {item.playerCount} players
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
