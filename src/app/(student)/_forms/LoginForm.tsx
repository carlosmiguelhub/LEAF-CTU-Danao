"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { TextField } from "@/components/student/TextField";
import { Turnstile } from "@/components/student/Turnstile";
import { type StudentFormState, signInStudent } from "../actions";

export function LoginForm({
  disabled,
  siteKey,
  section,
}: {
  disabled?: boolean;
  siteKey: string | null;
  section: string | null;
}) {
  const [state, action, pending] = useActionState<StudentFormState, FormData>(signInStudent, {});
  const [tries, setTries] = useState(0);
  const qs = section ? `?s=${encodeURIComponent(section)}` : "";
  return (
    <form action={(f) => (setTries((t) => t + 1), action(f))} className="flex flex-col gap-gutter-lg" noValidate>
      {state.error && <StudentNotice tone="error">{state.error}</StudentNotice>}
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
      <div className="flex flex-col gap-gutter-sm">
        <TextField
          name="password"
          type="password"
          label="Password"
          icon="lock"
          autoComplete="current-password"
          error={state.fields?.password}
          required
          disabled={disabled}
        />
        <Link href={`/forgot${qs}`} className="self-end py-gutter-xs font-label text-label-lg text-primary">
          Forgot password?
        </Link>
      </div>
      {state.captcha && siteKey && <Turnstile key={tries} siteKey={siteKey} />}
      <PillButton type="submit" block large disabled={disabled || pending}>
        {pending ? "Signing in…" : "Sign in"}
      </PillButton>
      <p className="text-center font-body text-body-md text-on-surface-variant">
        First time?{" "}
        <Link href={`/activate${qs}`} className="font-label text-label-lg text-primary">
          Activate your account
        </Link>
      </p>
    </form>
  );
}
