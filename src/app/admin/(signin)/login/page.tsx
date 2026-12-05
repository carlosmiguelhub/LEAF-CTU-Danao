import type { Metadata } from "next";
import { Notice } from "@/components/sao/Notice";
import { NOT_CONFIGURED_MESSAGE } from "@/lib/auth/config";
import { IDLE_MINUTES } from "@/lib/auth/idle";
import { isAuthConfigured } from "@/lib/auth/supabase";
import { SignInCard } from "../SignInCard";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "SAO sign in" };

const REASONS: Record<string, string> = {
  idle: `You were signed out after ${IDLE_MINUTES} minutes without activity. Sign in again to continue.`,
  refused: "This account can't sign in to the SAO site. Ask an SAO admin to add you.",
};

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { reason } = await searchParams;
  const note = typeof reason === "string" ? REASONS[reason] : undefined;
  const configured = isAuthConfigured();

  return (
    <SignInCard title="LEAF SAO Sign In" subtitle="Cebu Technological University - Danao Campus">
      {!configured && <Notice tone="warning">{NOT_CONFIGURED_MESSAGE}</Notice>}
      {note && <Notice tone={reason === "refused" ? "danger" : "info"}>{note}</Notice>}
      <LoginForm disabled={!configured} />
      <footer className="flex flex-col gap-1 border-t border-line pt-4 font-body text-body-sm text-ink-2">
        <span className="font-label text-label-md text-ink">First-time SAO admin?</span>
        <span>
          Sign in with the temporary password you were given. You&apos;ll set up an authenticator app and choose your
          own password next.
        </span>
      </footer>
    </SignInCard>
  );
}
