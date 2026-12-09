import React, { useState } from 'react';
import { PlayerCardSecret } from '../types/game';

interface FanCardPeekProps {
  card: PlayerCardSecret;
  playerName?: string | null;
}

/** Hold-to-reveal card for a fan, showing the card of the player they cheer for. No limit on peeks. */
export const FanCardPeek: React.FC<FanCardPeekProps> = ({ card, playerName }) => {
  const [holding, setHolding] = useState(false);
  const isOniro = card.role === 'oniro';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Hold to see ${playerName || 'your player'}'s card`}
      onPointerDown={() => setHolding(true)}
      onPointerUp={() => setHolding(false)}
      onPointerLeave={() => setHolding(false)}
      onPointerCancel={() => setHolding(false)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setHolding(true);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') setHolding(false);
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`rounded-3xl border select-none touch-none cursor-pointer min-h-[340px] p-6 flex flex-col justify-between text-center transition-colors ${
        !holding
          ? 'bg-[#141312] border-[#2B2825]'
          : 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
      }`}
    >
      {!holding ? (
        <>
          <p className="text-xs font-semibold text-[#E26D27]">
            Cheering for {playerName || 'your player'}
          </p>
          <div className="my-auto py-6">
            <div className="inline-block px-5 py-3 rounded-2xl bg-[#0A0A09] border border-[#E26D27]">
              <p className="text-sm font-semibold font-display text-[#F4EBDD]">
                Hold to see their card
              </p>
            </div>
          </div>
          <p className="text-xs text-[#B6ABA0]">
            Peek as often as you like. Release to hide.
          </p>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold">{playerName || 'Their card'}</p>
          {isOniro ? (
            <div className="my-auto py-6">
              <p className="text-xs font-semibold text-[#0A0A09]/70">Their Role</p>
              <h3 className="mt-1 text-3xl font-semibold font-display text-[#0A0A09]">Oniro</h3>
              <div className="mt-4 p-4 rounded-xl bg-[#0A0A09] text-[#F4EBDD]">
                <p className="text-xs text-[#B6ABA0]">Their hint</p>
                <p className="text-lg font-semibold font-display text-[#F4EBDD]">
                  {card.hint || 'No hint this round'}
                </p>
              </div>
            </div>
          ) : (
            <div className="my-auto py-6">
              <p className="text-xs font-semibold text-[#0A0A09]/70">Secret word</p>
              <h3 className="mt-1 text-3xl font-semibold font-display">{card.word}</h3>
            </div>
          )}
          <p className="text-xs font-semibold opacity-75">Release to hide</p>
        </>
      )}
    </div>
  );
};
