/** SAO side: Slate tokens, Inter + JetBrains Mono, desktop. Sign-in steps live in (signin), the gated shell in (app). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="theme-sao min-h-dvh bg-background font-body text-ink">{children}</div>;
}
