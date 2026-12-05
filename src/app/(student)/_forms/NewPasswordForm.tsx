"use client";

import Link from "next/link";
import { useActionState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { TextField } from "@/components/student/TextField";
import { type StudentFormState, completeActivation, completeReset } from "../actions";

const ACTIONS = { claim: completeActivation, reset: completeReset };

/** Step 2: choose a password (and, when activating, agree to the privacy notice). */
export function NewPasswordForm({ purpose, restart }: { purpose: "claim" | "reset"; restart: string }) {
  const [state, action, pending] = useActionState<StudentFormState, FormData>(ACTIONS[purpose], {});
  const consentError = state.fields?.consent;
  return (
    <form action={action} className="flex flex-col gap-gutter-lg" noValidate>
      {state.error && (
        <StudentNotice tone="error">
          {state.error}{" "}
          {state.error.includes("10 minutes") && (
            <Link href={restart} className="font-label text-label-lg underline">
              Start again
            </Link>
          )}
        </StudentNotice>
      )}
      <TextField
        name="password"
        type="password"
        label="New password"
        icon="lock"
        autoComplete="new-password"
        hint="At least 8 characters with some letters. Not your Student ID."
        error={state.fields?.password}
        required
      />
      <TextField
        name="confirm"
        type="password"
        label="Type it again"
        icon="lock"
        autoComplete="new-password"
        error={state.fields?.confirm}
        required
      />
      {purpose === "claim" && (
        <div className="flex flex-col gap-gutter-xs">
          <label className="flex min-h-12 items-start gap-gutter-md font-body text-body-md text-on-surface">
            <input
              type="checkbox"
              name="consent"
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              aria-invalid={consentError ? true : undefined}
              required
            />
            <span>
              I have read the{" "}
              <Link href="/privacy" target="_blank" className="font-label text-label-lg text-primary underline">
                privacy notice
              </Link>{" "}
              and agree to LEAF using my data as it describes.
            </span>
          </label>
          {consentError && <p className="font-body text-body-sm text-error">{consentError}</p>}
        </div>
      )}
      <PillButton type="submit" block large disabled={pending}>
        {pending ? "Saving…" : purpose === "claim" ? "Activate and sign in" : "Save and sign in"}
      </PillButton>
    </form>
  );
}
