import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeader } from "@/components/student/AuthHeader";
import { StudentNotice } from "@/components/student/StudentNotice";
import {
  STUDENT_NOT_CONFIGURED,
  type SignInMethod,
  currentStudent,
  isStudentSignInConfigured,
  signInMethod,
} from "@/lib/auth/student";
import { sectionHint } from "@/lib/auth/student-rules";
import { readTurnstile } from "@/lib/auth/turnstile";
import { AuthPage } from "../_forms/AuthPage";
import { IdentityForm } from "../_forms/IdentityForm";

export const metadata: Metadata = { title: "Forgot password" };

/** Same check as activation (ID + birthdate), not email: students have no LEAF email (docs/SPEC.md). */
export default async function ForgotPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await currentStudent()) redirect("/profile");
  const sp = await searchParams;
  const ready = isStudentSignInConfigured();
  const method: SignInMethod = ready ? await signInMethod() : "birthdate";
  return (
    <AuthPage from="/forgot">
      <AuthHeader
        icon="lock_reset"
        step="Step 1 of 2"
        title="Reset your password"
        subtitle={`Enter your Student ID and ${method === "birthdate" ? "birthdate" : "last name"}. Then choose a new password.`}
      />
      {!ready && <StudentNotice tone="info">{STUDENT_NOT_CONFIGURED}</StudentNotice>}
      <IdentityForm
        purpose="reset"
        method={method}
        siteKey={readTurnstile()?.siteKey ?? null}
        section={sectionHint(sp.s)}
        disabled={!ready}
        expired={sp.expired === "1"}
      />
    </AuthPage>
  );
}
