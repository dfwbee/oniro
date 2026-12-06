import { useEffect, useState } from 'react';

/** Quiet notice when the device has no connection. Pass the Phone keeps working offline. */
export function OfflineNotice() {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (online) return null;
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-32px)] px-4 py-2 rounded-xl bg-[#141312] border border-[#2B2825] text-xs text-[#B6ABA0] text-center"
    >
      You are offline. Pass the Phone still works. Online rooms need internet.
    </div>
  );
}
