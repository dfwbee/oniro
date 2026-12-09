import React from 'react';
import { X } from 'lucide-react';

export type InfoModalType = 'about' | 'how_to_play' | 'contact' | 'privacy' | null;

interface InfoModalsProps {
  activeModal: InfoModalType;
  onClose: () => void;
  onStartPlaying?: () => void;
}

export const InfoModals: React.FC<InfoModalsProps> = ({
  activeModal,
  onClose,
  onStartPlaying,
}) => {
  if (!activeModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-[#141312] border border-[#2B2825] rounded-t-3xl sm:rounded-2xl p-6 sm:p-8 max-h-[88vh] overflow-y-auto text-[#F4EBDD]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2B2825]">
          <h2 className="text-2xl font-semibold font-display">
            {activeModal === 'about' && 'About Oniro'}
            {activeModal === 'how_to_play' && 'How to Play Oniro'}
            {activeModal === 'contact' && 'Contact & Feedback'}
            {activeModal === 'privacy' && 'Privacy Policy'}
          </h2>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27] transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-[#B6ABA0] text-sm sm:text-base leading-relaxed">
          {activeModal === 'about' && (
            <>
              <p className="text-[#F4EBDD] font-medium">
                Oniro is a Nigerian social deduction party game built for living rooms, campus hangouts, road trips, and remote voice calls.
              </p>
              <p>
                Every round pulls from Nigerian culture — from Amala and Suya to influencers, brands, politicians, festivals, Nollywood classics, and everyday NEPA moments.
              </p>
              <p>
                Play together on one smartphone in <strong className="text-[#F4EBDD]">Pass the Phone</strong> mode without needing an account, or launch a live <strong className="text-[#F4EBDD]">Play Online</strong> room with a shareable code.
              </p>
            </>
          )}

          {activeModal === 'how_to_play' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                <p className="font-semibold text-[#F4EBDD]">01. Gather 3–30 Players</p>
                <p className="mt-1 text-sm">
                  Pick Pass the Phone (one device passed around) or Play Online (everyone joins from their own phone).
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                <p className="font-semibold text-[#F4EBDD]">02. Hold Card to Reveal</p>
                <p className="mt-1 text-sm">
                  Hold your named card to peek privately. Normal players see the Nigerian word (e.g. <span className="text-[#F4EBDD]">Ewa Agoyin</span>). The Oniro gets a related hint (or no hint if disabled).
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                <p className="font-semibold text-[#F4EBDD]">03. Drop Clues Freely</p>
                <p className="mt-1 text-sm">
                  Pick <span className="text-[#F4EBDD]">3, 5, or 6 minute</span> rounds. Talk and drop clues freely without giving away the word. Hit <span className="text-[#E26D27]">End Game Early → Voting</span> anytime.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                <p className="font-semibold text-[#F4EBDD]">04. Vote & Final Guess</p>
                <p className="mt-1 text-sm">
                  Vote out who you think is lying. Caught Oniros get one final chance to guess the word—and watch out for secret plot twists where everybody is Oniro!
                </p>
              </div>
              {onStartPlaying && (
                <button
                  onClick={() => {
                    onClose();
                    onStartPlaying();
                  }}
                  className="w-full py-4 px-6 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold hover:bg-[#F07E38] transition-colors cursor-pointer"
                >
                  Start Playing Now
                </button>
              )}
            </div>
          )}

          {activeModal === 'contact' && (
            <>
              <p>
                Got a hilarious Nigerian slang, influencer, brand, or cultural reference that belongs in Oniro?
              </p>
              <p>
                Add your own custom words directly in the <strong className="text-[#F4EBDD]">Word Bank</strong> drawer at any time, or reach the Oniro studio team at <span className="text-[#E26D27]">hello@onirogame.ng</span>.
              </p>
            </>
          )}

          {activeModal === 'privacy' && (
            <>
              <p>
                Oniro does not require account registration to play. Pass-the-Phone games run completely on your device, and local leaderboards/history are saved strictly in your browser storage.
              </p>
              <p>
                In Play Online rooms, secret role cards are delivered privately to each connected player session and cleared when the room closes.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
