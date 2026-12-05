/** SAO side: Slate tokens, Inter + JetBrains Mono, desktop. requireAdmin() and the shell arrive in Phase 3. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="theme-sao min-h-dvh bg-background font-body text-ink">{children}</div>;
}
