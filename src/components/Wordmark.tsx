import React from 'react';

/** Oniro wordmark: set in the surrounding font, with a dot under the last o. */
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={className}>
      Onir
      <span className="relative inline-block">
        o
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[0.9em] -ml-[0.055em] h-[0.11em] w-[0.11em] rounded-full bg-current"
        />
      </span>
    </span>
  );
}
