"use client";

import { useActionState } from "react";
import { Button } from "@/components/sao/Button";
import { Notice } from "@/components/sao/Notice";
import { PasswordInput } from "@/components/sao/PasswordInput";
import { ADMIN_PASSWORD_MIN } from "@/lib/auth/schemas";
import { type FormState, choosePassword } from "../actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(choosePassword, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <PasswordInput
        name="password"
        label="New password"
        autoComplete="new-password"
        placeholder={`At least ${ADMIN_PASSWORD_MIN} characters`}
        hint="A short sentence you'll remember works well."
        error={state.fields?.password}
        minLength={ADMIN_PASSWORD_MIN}
        required
        autoFocus
      />
      <PasswordInput
        name="confirm"
        label="Type it again"
        autoComplete="new-password"
        error={state.fields?.confirm}
        required
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}
