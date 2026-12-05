import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StudentNotice } from "@/components/student/StudentNotice";
import { STUDENT_NOT_CONFIGURED, currentStudent, isStudentSignInConfigured } from "@/lib/auth/student";
import { sectionHint } from "@/lib/auth/student-rules";
import { readTurnstile } from "@/lib/auth/turnstile";
import { AuthHeader } from "@/components/student/AuthHeader";
import { AuthPage } from "../_forms/AuthPage";
import { InstallPrompt } from "../_forms/InstallPrompt";
import { LoginForm } from "../_forms/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await currentStudent()) redirect("/forms");
  const section = sectionHint((await searchParams).s);
  const ready = isStudentSignInConfigured();
  return (
    <AuthPage
      from="/login"
      footer={
        <>
          Cebu Technological University · Danao Campus ·{" "}
          <Link href="/privacy" className="underline">
            Privacy notice
          </Link>
        </>
      }
    >
      <AuthHeader
        title="Sign in to LEAF"
        subtitle={
          section ? (
            <>
              Rate your instructors for <strong className="font-label text-label-lg text-on-surface">{section}</strong>.
            </>
          ) : (
            "Rate your instructors for this semester."
          )
        }
      />
      {!ready && <StudentNotice tone="info">{STUDENT_NOT_CONFIGURED}</StudentNotice>}
      <LoginForm disabled={!ready} siteKey={readTurnstile()?.siteKey ?? null} section={section} />
      <InstallPrompt compact />
    </AuthPage>
  );
}
