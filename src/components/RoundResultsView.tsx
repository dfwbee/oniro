import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Flame, RotateCcw, Settings2, Trophy, XCircle } from 'lucide-react';
import { Player, RoundResult, SpecialRoleId } from '../types/game';

interface RoundResultsViewProps {
  result: RoundResult;
  players: Player[];
  totalRounds?: number;
  canControl: boolean;
  onPlayAgain: () => void;
  onBackToSetup: () => void;
}

const SPECIAL_ROLE_LABELS: Record<SpecialRoleId, string> = {
  chairman: 'Chairman (2x Vote)',
  amebo: 'Amebo (Inside Scoop)',
  whistleblower: 'Whistleblower (+2 Bonus)',
};

export const RoundResultsView: React.FC<RoundResultsViewProps> = ({
  result,
  players,
  totalRounds = 0,
  canControl,
  onPlayAgain,
  onBackToSetup,
}) => {
  const activePlayers = players.filter((p) => !p.isSpectator);
  const oniros = activePlayers.filter(
    (p) =>
      result.oniroIds.includes(p.id) || result.oddWordIds.includes(p.id)
  );
  const sortedStandings = [...activePlayers].sort((a, b) => b.score - a.score);
  const isSquadWin = result.winningSide === 'players';
  const isSeriesComplete = totalRounds > 0 && result.roundNumber >= totalRounds;
  const champion = sortedStandings[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-4xl mx-auto space-y-6"
    >
      {/* Headline Verdict Banner */}
      <div
        className={`p-6 sm:p-8 rounded-2xl border ${
          result.isAllOniroTwist
            ? 'bg-[#E26D27] border-[#F07E38] text-[#0A0A09]'
            : isSquadWin
            ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
            : 'bg-[#141312] border-[#E26D27] text-[#F4EBDD]'
        }`}
      >
        <div>
          <p
            className={`text-xs font-semibold ${
              result.isAllOniroTwist
                ? 'text-[#0A0A09]/80'
                : isSquadWin
                ? 'text-[#B84F14]'
                : 'text-[#E26D27]'
            }`}
          >
            Round {result.roundNumber}
            {totalRounds > 0 ? ` of ${totalRounds}` : ''} Verdict · {result.categoryName}
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-semibold font-display">
            {result.headline}
          </h2>
          <p
            className={`mt-2 text-sm sm:text-base max-w-2xl ${
              result.isAllOniroTwist || isSquadWin
                ? 'text-[#24201C]'
                : 'text-[#B6ABA0]'
            }`}
          >
            {result.subheadline}
          </p>
        </div>
      </div>

      {/* Series Complete Champion Callout */}
      {isSeriesComplete && champion && (
        <div className="p-5 sm:p-6 rounded-2xl bg-[#E26D27] text-[#0A0A09] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0A0A09] text-[#E26D27] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold opacity-80">
                {totalRounds}-Round Match Complete
              </p>
              <h3 className="text-2xl font-semibold font-display">
                Series Champion: {champion.displayName} ({champion.score} pts)
              </h3>
            </div>
          </div>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0A0A09] text-[#F4EBDD] self-start sm:self-auto">
            Odogwu of the Table
          </span>
        </div>
      )}

      {/* Secret Word & Oniro Reveal */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
          <p className="text-xs font-medium text-[#B6ABA0]">
            Original Secret Word
          </p>
          <p className="mt-1.5 text-3xl font-semibold font-display text-[#F4EBDD]">
            {result.secretWord}
          </p>
          {result.oddWord && (
            <p className="mt-2 text-sm text-[#E26D27]">
              Odd Player Word: <strong className="text-[#F4EBDD]">{result.oddWord}</strong>
            </p>
          )}
          <p className="mt-2 text-sm text-[#B6ABA0]">
            Category Hint: <span className="text-[#E26D27] font-semibold">{result.hint}</span>
          </p>
          {result.finalGuessSubmitted !== null && (
            <p className="mt-3 pt-3 border-t border-[#2B2825] text-sm text-[#B6ABA0]">
              Final Guess:{' '}
              <span className="font-semibold text-[#F4EBDD]">
                "{result.finalGuessSubmitted || 'No guess'}"
              </span>{' '}
              ·{' '}
              <span
                className={
                  result.finalGuessCorrect ? 'text-[#E26D27] font-semibold' : 'text-[#FF7A66]'
                }
              >
                {result.finalGuessCorrect ? 'Correct. Stole the win' : 'Missed'}
              </span>
            </p>
          )}
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
          <p className="text-xs font-medium text-[#B6ABA0]">
            {result.isAllOniroTwist
              ? 'Surprise Twist Reveal'
              : result.gameMode === 'who_be_that'
              ? 'Who Had the Odd Word?'
              : 'Who Was the Oniro?'}
          </p>

          {result.isAllOniroTwist ? (
            <p className="mt-3 text-base font-semibold text-[#E26D27]">
              Everybody at the table received an Oniro card this round!
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-3">
              {oniros.map((o) => (
                <div
                  key={o.id}
                  className="px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#E26D27]"
                >
                  <span className="font-semibold text-sm text-[#F4EBDD]">
                    {o.displayName}
                  </span>
                </div>
              ))}
            </div>
          )}

          {result.specialRolesRevealed && (
            <div className="mt-4 pt-3 border-t border-[#2B2825] space-y-1">
              <p className="text-xs font-semibold text-[#B6ABA0]">Special Roles</p>
              {Object.entries(result.specialRolesRevealed).map(([pid, roleId]) => {
                const pl = activePlayers.find((x) => x.id === pid);
                if (!pl) return null;
                return (
                  <p key={pid} className="text-xs text-[#F4EBDD]">
                    {pl.displayName} ·{' '}
                    <span className="text-[#E26D27]">
                      {SPECIAL_ROLE_LABELS[roleId]}
                    </span>
                  </p>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Vote Breakdown & Standings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
          <h3 className="text-lg font-semibold font-display mb-3">
            Vote Breakdown {result.anonymousVoting ? '(Anonymous)' : ''}
          </h3>
          <div className="space-y-3">
            {result.voteTallies.map((t) => {
              const wasImposter =
                result.oniroIds.includes(t.playerId) ||
                result.oddWordIds.includes(t.playerId);
              return (
                <div
                  key={t.playerId}
                  className="p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4EBDD] truncate">
                      {t.displayName}
                      {wasImposter && !result.isAllOniroTwist && (
                        <span className="ml-2 text-xs text-[#E26D27]">
                          (Oniro)
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#B6ABA0] truncate">
                      {result.anonymousVoting
                        ? `${t.votesReceived} ballot weight`
                        : t.voters.length > 0
                        ? `Voted by: ${t.voters.join(', ')}`
                        : 'Zero votes'}
                    </p>
                  </div>
                  <span className="font-mono-nums font-semibold text-base text-[#E26D27] shrink-0">
                    {t.votesReceived}
                  </span>
                </div>
              );
            })}
          </div>

          {!result.isAllOniroTwist && (
            <div className="mt-4 pt-3 border-t border-[#2B2825] flex flex-wrap gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#F4EBDD]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#E26D27]" />
                Sharp eyes: {result.correctVoters.length}
              </span>
              <span className="flex items-center gap-1.5 text-[#B6ABA0]">
                <XCircle className="w-3.5 h-3.5" />
                Missed: {result.incorrectVoters.length}
              </span>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
          <h3 className="text-lg font-semibold font-display mb-3 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#E26D27]" />
            <span>Squad Scoreboard</span>
          </h3>
          <div className="space-y-2">
            {sortedStandings.map((p, idx) => {
              const gained = result.pointsAwarded[p.id] || 0;
              return (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-xs font-mono-nums text-[#B6ABA0]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-sm text-[#F4EBDD] truncate">
                      {p.displayName}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {gained > 0 && (
                      <span className="text-xs font-mono-nums font-semibold text-[#F4EBDD]">
                        +{gained}
                      </span>
                    )}
                    <span className="font-mono-nums font-semibold text-base text-[#E26D27]">
                      {p.score} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Series Rivalry Tracker */}
      {result.rivalries && result.rivalries.callouts.length > 0 && (
        <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#E26D27]/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold font-display flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#E26D27]" />
              <span>Series Rivalry Tracker</span>
            </h3>
            <span className="text-xs font-mono-nums text-[#B6ABA0]">
              {result.rivalries.roundsTracked} rounds tracked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {result.rivalries.callouts.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]"
              >
                <p className="text-xs font-semibold text-[#E26D27]">{c.label}</p>
                <p className="text-xs text-[#F4EBDD] mt-1 leading-relaxed">{c.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {canControl ? (
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={onPlayAgain}
            className="flex-1 min-h-[52px] px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#F07E38] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>
              {isSeriesComplete ? 'Start New Series' : 'Play Next Round'}
            </span>
          </button>
          <button
            onClick={onBackToSetup}
            className="min-h-[52px] px-6 py-4 rounded-xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] font-semibold text-base flex items-center justify-center gap-2 hover:border-[#F4EBDD] transition-colors cursor-pointer"
          >
            <Settings2 className="w-4 h-4" />
            <span>Change Settings</span>
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#141312] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
          Waiting for the host to start the next round...
        </div>
      )}
    </motion.div>
  );
};
