export function BrandLogo({ showWordmark = true, compact = false }: { showWordmark?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={compact ? 28 : 34}
        height={compact ? 28 : 34}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill="#E0F2FE" />
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#38BDF8" strokeWidth="1.5" />
        {/* Protective leaf & nutrition bowl curve */}
        <path
          d="M9 21.5C9 26.2 13.03 29 18 29C22.97 29 27 26.2 27 21.5H9Z"
          fill="#0284C7"
        />
        {/* Child growth sprout arc */}
        <path
          d="M12.5 18.5C12.5 13.8 15.8 10 21.5 9C21.5 14.2 18.2 18.5 12.5 18.5Z"
          fill="#38BDF8"
        />
        <circle cx="14.2" cy="11.8" r="2.3" fill="#0284C7" />
      </svg>
      {showWordmark && (
        <span className="font-semibold tracking-tight text-[#0F172A] whitespace-nowrap">
          Smart Anganwadi
        </span>
      )}
    </span>
  );
}
