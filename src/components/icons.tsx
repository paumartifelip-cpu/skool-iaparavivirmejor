type P = { className?: string };
const base = (className = "w-5 h-5") => ({
  className,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
});

export const SearchIcon = ({ className }: P) => (
  <svg {...base(className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);
export const ChatIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 5h16v11H9l-5 4z" /></svg>
);
export const BellIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
);
export const UpDownIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="m8 9 4-4 4 4M8 15l4 4 4-4" /></svg>
);
export const CompassIcon = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
);
export const PlusIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 5v14M5 12h14" /></svg>
);
export const DotsIcon = ({ className }: P) => (
  <svg {...base(className)} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
);
export const CheckCircleIcon = ({ className, done }: P & { done?: boolean }) =>
  done ? (
    <svg viewBox="0 0 24 24" className={className ?? "w-5 h-5"}><circle cx="12" cy="12" r="10" fill="#469c63" /><path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg {...base(className)}><circle cx="12" cy="12" r="9" /></svg>
  );
export const ChevronIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="m9 6 6 6-6 6" /></svg>
);
export const ArrowLeftIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M19 12H5m6-6-6 6 6 6" /></svg>
);
export const LockIcon = ({ className }: P) => (
  <svg {...base(className)}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);
export const PencilIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>
);
export const TrashIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
);
export const UpIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="m6 15 6-6 6 6" /></svg>
);
export const DownIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="m6 9 6 6 6-6" /></svg>
);
export const EyeOffIcon = ({ className }: P) => (
  <svg {...base(className)}><path d="M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.5M6.6 6.6C4.4 8.1 3 12 3 12s4 6 9 6a9 9 0 0 0 4.4-1.2" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
);
export const GripIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className ?? "w-4 h-4"} fill="currentColor"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
);
