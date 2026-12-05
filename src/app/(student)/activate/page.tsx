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

export const metadata: Metadata = { title: "Activate your account" };

export default async function ActivatePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await currentStudent()) redirect("/forms");
  const sp = await searchParams;
  const ready = isStudentSignInConfigured();
  const method: SignInMethod = ready ? await signInMethod() : "birthdate";
  return (
    <AuthPage from="/activate">
      <AuthHeader
        icon="shield"
        step="Step 1 of 2"
        title="Activate your account"
        subtitle={`Your account is already set up by the SAO. Prove it's you with your Student ID and ${method === "birthdate" ? "birthdate" : "last name"}, then choose a password.`}
      />
      {!ready && <StudentNotice tone="info">{STUDENT_NOT_CONFIGURED}</StudentNotice>}
      <IdentityForm
        purpose="claim"
        method={method}
        siteKey={readTurnstile()?.siteKey ?? null}
        section={sectionHint(sp.s)}
        disabled={!ready}
        expired={sp.expired === "1"}
      />
    </AuthPage>
  );
}
