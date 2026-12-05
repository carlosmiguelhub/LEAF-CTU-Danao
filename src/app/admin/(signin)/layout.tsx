/** The SAO sign-in steps: one centred card on the page background, no sidebar (admin_login, setup_2fa). */
export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8">
      {children}
      <p className="text-center font-body text-body-sm text-ink-2">
        Learner Evaluation and Assessment of Faculty (LEAF) · Student Affairs Office
      </p>
    </main>
  );
}
