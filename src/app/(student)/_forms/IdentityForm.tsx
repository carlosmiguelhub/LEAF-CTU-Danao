"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BirthdateSelect } from "@/components/student/BirthdateSelect";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { TextField } from "@/components/student/TextField";
import { Turnstile } from "@/components/student/Turnstile";
import { type StudentFormState, checkIdentity } from "../actions";

/** Step 1 of activation and of forgot password: Student ID + birthdate (or last name, per the SAO's setting). */
export function IdentityForm({
  purpose,
  method,
  siteKey,
  section,
  disabled,
  expired,
}: {
  purpose: "claim" | "reset";
  method: "birthdate" | "last_name";
  siteKey: string | null;
  section: string | null;
  disabled?: boolean;
  expired?: boolean;
}) {
  const [state, action, pending] = useActionState<StudentFormState, FormData>(checkIdentity, {});
  const [tries, setTries] = useState(0);
  return (
    <form action={(f) => (setTries((t) => t + 1), action(f))} className="flex flex-col gap-gutter-lg" noValidate>
      {state.error ? (
        <StudentNotice tone="error">{state.error}</StudentNotice>
      ) : (
        expired && (
          <StudentNotice tone="info">That took more than 10 minutes. Please check your details again.</StudentNotice>
        )
      )}
      <input type="hidden" name="purpose" value={purpose} />
      {section && <input type="hidden" name="s" value={section} />}
      <TextField
        name="student_id"
        label="Student ID"
        icon="badge"
        inputMode="numeric"
        autoComplete="username"
        placeholder="7-digit Student ID"
        defaultValue={state.studentId}
        error={state.fields?.student_id}
        maxLength={9}
        required
        disabled={disabled}
      />
      {method === "birthdate" ? (
        <BirthdateSelect error={state.fields?.birthdate} disabled={disabled} />
      ) : (
        <TextField
          name="last_name"
          label="Last name"
          icon="person"
          autoComplete="family-name"
          hint="As written in your school records."
          error={state.fields?.last_name}
          required
          disabled={disabled}
        />
      )}
      {state.captcha && siteKey && <Turnstile key={tries} siteKey={siteKey} />}
      <PillButton type="submit" block large disabled={disabled || pending}>
        {pending ? "Checking…" : "Continue"}
      </PillButton>
      <Link href="/login" className="self-center py-gutter-xs font-label text-label-lg text-primary">
        Back to sign in
      </Link>
    </form>
  );
}
