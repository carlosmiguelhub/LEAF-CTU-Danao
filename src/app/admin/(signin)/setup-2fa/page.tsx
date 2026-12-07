import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { requireStep } from "@/lib/auth/admin";
import { FIRST_SIGN_IN_STEPS } from "@/lib/auth/steps";
import { authenticatorQr } from "@/lib/auth/qr";
import { adminAuthClient } from "@/lib/auth/supabase";
import { SignInCard } from "../SignInCard";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Set up your authenticator" };
export const dynamic = "force-dynamic";

const STEPS: [IconName, string][] = [
  ["smartphone", "Install Google Authenticator, Authy or Microsoft Authenticator"],
  ["qr_code_scanner", "Scan the QR code, or type the setup key"],
  ["pin", "Enter the 6-digit code the app shows"],
];

/** "ABCDEFGH..." -> "ABCD EFGH ..." for typing by hand. */
const groups = (s: string) => s.replace(/(.{4})(?=.)/g, "$1 ");

/**
 * Step 2 of 3 on a first sign-in (setup_2fa, split as SPEC.md describes: the password moves to step 3).
 * Each visit starts a fresh authenticator; one left half-done from an earlier visit is removed first.
 */
export default async function SetupTwoFactorPage() {
  const { admin } = await requireStep("enroll");
  const supabase = await adminAuthClient();

  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "LEAF SAO (CTU Danao)" });
  if (error || !data) throw new Error(`Couldn't start authenticator setup: ${error?.message ?? "no data"}`);
  // LEAF draws the QR from Supabase's otpauth URI: black on white, bigger squares, a white border (qr.ts).
  const qr = await authenticatorQr(data.totp.uri);

  return (
    <SignInCard
      wide
      icon="shield"
      step={`Step 2 of ${FIRST_SIGN_IN_STEPS}`}
      title="Secure your LEAF SAO account"
      subtitle={
        <>
          {admin.displayName}, every SAO account needs an authenticator app. You&apos;ll enter a code from it each time
          you sign in.
        </>
      }
    >
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
        <div className="flex flex-col items-center gap-4 rounded-lg border border-line bg-surface-2 p-5 text-center md:col-span-5">
          {/* An SVG data URL; next/image adds nothing for it. Its own white border is the scanner's quiet zone. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="QR code for your authenticator app"
            width={240}
            height={240}
            className="h-60 w-60 max-w-full rounded-lg border border-line [image-rendering:pixelated]"
          />
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-ink">Can&apos;t scan? Type this setup key</span>
            <code className="font-mono text-mono-sm break-all text-ink-2 select-all">{groups(data.totp.secret)}</code>
          </div>
        </div>

        <div className="flex flex-col gap-4 md:col-span-7">
          <ol className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface-2 p-4">
            {STEPS.map(([icon, text]) => (
              <li key={icon} className="flex items-center gap-2.5">
                <Icon name={icon} className="text-[18px] text-primary" />
                <span className="font-body text-body-sm text-ink">{text}</span>
              </li>
            ))}
          </ol>
          <SetupForm factorId={data.id} />
        </div>
      </div>
    </SignInCard>
  );
}
