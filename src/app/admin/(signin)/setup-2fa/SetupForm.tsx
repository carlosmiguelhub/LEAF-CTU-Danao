"use client";

import { useActionState } from "react";
import { Button } from "@/components/sao/Button";
import { CodeInput } from "@/components/sao/CodeInput";
import { Notice } from "@/components/sao/Notice";
import { Icon } from "@/components/ui/Icon";
import { type FormState, confirmAuthenticator, signOut } from "../actions";

export function SetupForm({ factorId }: { factorId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(confirmAuthenticator, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="factorId" value={factorId} />
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <CodeInput error={state.fields?.code} autoFocus />
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <span className="flex items-center gap-2 font-body text-body-sm text-ink-2">
          <Icon name="lock" className="text-[18px]" />
          Required for every SAO account
        </span>
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" formAction={signOut} formNoValidate>
            Cancel setup
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Checking…" : "Verify and activate"}
          </Button>
        </div>
      </footer>
    </form>
  );
}
