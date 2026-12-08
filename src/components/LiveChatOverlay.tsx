import React, { useEffect, useState } from 'react';
import { Send, SmilePlus } from 'lucide-react';
import { ChatMessage } from '../types/game';

interface LiveChatOverlayProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  reactions: Array<{ emoji: string; label: string }>;
  onReact: (emoji: string) => void;
  placeholder?: string;
  visibleCount?: number;
}

/**
 * Live-stream style chat. New comments appear at the bottom and older ones
 * drift up and fade. The input sits at the very bottom and lifts above the keyboard.
 */
export const LiveChatOverlay: React.FC<LiveChatOverlayProps> = ({
  messages,
  onSend,
  reactions,
  onReact,
  placeholder = 'Write a message...',
  visibleCount = 6,
}) => {
  const [text, setText] = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  // Keep the bar above the on-screen keyboard
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () =>
      setKeyboardOffset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  const recent = messages.slice(-visibleCount);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSend(clean);
    setText('');
  };

  const fade =
    'linear-gradient(to top, #000 0%, #000 55%, transparent 100%)';

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 pointer-events-none"
      style={{
        bottom: keyboardOffset,
        paddingBottom: keyboardOffset > 0 ? 0 : 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3">
        <div className="max-w-sm">
          <div
            aria-live="polite"
            className="flex flex-col gap-2 pb-3"
            style={{ WebkitMaskImage: fade, maskImage: fade }}
          >
            {recent.map((m) =>
              m.isSystem ? (
                <p
                  key={m.id}
                  className="chat-in self-start text-xs font-medium text-[#E26D27] px-1"
                >
                  {m.text}
                </p>
              ) : (
                <div
                  key={m.id}
                  className="chat-in self-start max-w-full px-3 py-2 rounded-2xl bg-black/55 backdrop-blur-sm text-sm leading-snug break-words"
                >
                  <span className="font-semibold text-[#E26D27] mr-1.5">
                    {m.senderName}
                  </span>
                  <span className="text-[#F4EBDD]">{m.text}</span>
                </div>
              )
            )}
          </div>

          {showReactions && (
            <div className="pointer-events-auto mb-2 flex items-center gap-1 p-1 rounded-full bg-[#141312]/95 border border-[#2B2825] w-fit">
              {reactions.map(({ emoji, label }) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={label}
                  onClick={() => onReact(emoji)}
                  className="min-h-11 min-w-11 rounded-full text-2xl leading-none flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={submit} className="pointer-events-auto flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={240}
              enterKeyHint="send"
              autoComplete="off"
              aria-label="Write a message"
              placeholder={placeholder}
              className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[#141312]/90 backdrop-blur-sm border border-[#2B2825] text-base text-[#F4EBDD] placeholder:text-[#8A847A] focus:outline-none focus:border-[#E26D27]"
            />
            {text.trim() ? (
              <button
                type="submit"
                aria-label="Send message"
                className="h-11 w-11 shrink-0 rounded-full bg-[#E26D27] text-[#0A0A09] flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Reactions"
                aria-pressed={showReactions}
                onClick={() => setShowReactions((v) => !v)}
                className={`h-11 w-11 shrink-0 rounded-full border flex items-center justify-center cursor-pointer ${
                  showReactions
                    ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                    : 'bg-[#141312]/90 border-[#2B2825] text-[#E26D27]'
                }`}
              >
                <SmilePlus className="w-5 h-5" />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
