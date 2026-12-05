"use client";

import { useActionState } from "react";
import { Button } from "@/components/sao/Button";
import { CodeInput } from "@/components/sao/CodeInput";
import { Notice } from "@/components/sao/Notice";
import { type FormState, signOut, verifyCode } from "../actions";

export function VerifyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyCode, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <CodeInput error={state.fields?.code} autoFocus />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Checking…" : "Verify and sign in"}
      </Button>
      <p className="border-t border-line pt-4 font-body text-body-sm text-ink-2">
        Lost your phone? Another SAO admin can reset your authenticator from Settings.{" "}
        <button
          type="submit"
          formAction={signOut}
          formNoValidate
          className="font-label text-label-md text-primary hover:underline"
        >
          Use another account
        </button>
      </p>
    </form>
  );
}
