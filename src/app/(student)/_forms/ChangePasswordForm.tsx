"use client";

import { useActionState, useState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { TextField } from "@/components/student/TextField";
import { Turnstile } from "@/components/student/Turnstile";
import { type StudentFormState, changeStudentPassword } from "../actions";

export function ChangePasswordForm({ siteKey }: { siteKey: string | null }) {
  const [state, action, pending] = useActionState<StudentFormState, FormData>(changeStudentPassword, {});
  const [tries, setTries] = useState(0);
  return (
    <form action={(f) => (setTries((t) => t + 1), action(f))} className="flex flex-col gap-gutter-md" noValidate>
      {state.error && <StudentNotice tone="error">{state.error}</StudentNotice>}
      {state.ok && <StudentNotice tone="success">{state.ok}</StudentNotice>}
      <TextField
        name="current"
        type="password"
        label="Current password"
        autoComplete="current-password"
        error={state.fields?.current}
        required
      />
      <TextField
        name="password"
        type="password"
        label="New password"
        autoComplete="new-password"
        hint="At least 8 characters with some letters. Not your Student ID."
        error={state.fields?.password}
        required
      />
      <TextField
        name="confirm"
        type="password"
        label="Type the new one again"
        autoComplete="new-password"
        error={state.fields?.confirm}
        required
      />
      {state.captcha && siteKey && <Turnstile key={tries} siteKey={siteKey} />}
      <PillButton type="submit" variant="tonal" icon="key" block disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </PillButton>
    </form>
  );
}
