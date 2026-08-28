export function TasteLockBadge({ label = "Locked" }) {
  return (
    <span className="taste-locked__badge" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M7 11V8a5 5 0 0 1 10 0v3"
          stroke="#ff7a00"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect
          x="5"
          y="11"
          width="14"
          height="10"
          rx="2"
          stroke="#ff7a00"
          strokeWidth="2"
        />
      </svg>
    </span>
  );
}
