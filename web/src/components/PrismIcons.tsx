export function SpotVaultIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="4" fill="#A3F7BF" fillOpacity="0.18" stroke="#A3F7BF" strokeWidth="1.6" />
      <path d="M14.5 9.5H21.5V14.5H14.5C13.12 14.5 12 13.38 12 12C12 10.62 13.12 9.5 14.5 9.5Z" fill="#A3F7BF" />
      <circle cx="15.2" cy="12" r="1.2" fill="#0B0E11" />
    </svg>
  );
}

export function PerpBoltIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M13.5 2.5L4.5 13.5H11.5L10.5 21.5L19.5 10.5H12.5L13.5 2.5Z" fill="#38BDF8" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12.6 5.5L7.6 12H12.2L11.4 18.5L16.4 12H11.8L12.6 5.5Z" fill="#38BDF8" />
    </svg>
  );
}

export function DefiMatrixIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon points="12,2.5 20.5,7.25 20.5,16.75 12,21.5 3.5,16.75 3.5,7.25" fill="#A78BFA" fillOpacity="0.18" stroke="#A78BFA" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="12,7 16.5,9.6 16.5,14.4 12,17 7.5,14.4 7.5,9.6" fill="#A78BFA" />
      <circle cx="12" cy="12" r="1.6" fill="#0B0E11" />
    </svg>
  );
}

export function BullionBarIcon({
  variant = "gold",
  className = "h-4 w-4"
}: {
  variant?: "gold" | "silver";
  className?: string;
}) {
  const isSilver = variant === "silver";
  const top = isSilver ? "#E2E8F0" : "#FDE68A";
  const mid = isSilver ? "#94A3B8" : "#F59E0B";
  const dark = isSilver ? "#475569" : "#B45309";
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5.5 8.5L8.2 5H15.8L18.5 8.5L21 17.5C21.2 18.3 20.6 19 19.8 19H4.2C3.4 19 2.8 18.3 3 17.5L5.5 8.5Z" fill={mid} />
      <path d="M8.2 5H15.8L17.4 9.5H6.6L8.2 5Z" fill={top} />
      <path d="M6.6 9.5H17.4L19.6 17.5H4.4L6.6 9.5Z" fill={dark} fillOpacity="0.35" />
      <path d="M9.5 13.5H14.5" stroke={top} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
