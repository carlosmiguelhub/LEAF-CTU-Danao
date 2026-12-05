"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/sao/Button";
import { Input } from "@/components/sao/Input";
import { Notice } from "@/components/sao/Notice";
import { PasswordInput } from "@/components/sao/PasswordInput";
import { type FormState, signIn } from "../actions";

export function LoginForm({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  const [forgot, setForgot] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      <Input
        name="email"
        type="email"
        label="SAO email address"
        icon="mail"
        autoComplete="username"
        placeholder="admin@ctu.edu.ph"
        defaultValue={state.email}
        error={state.fields?.email}
        required
        autoFocus
        disabled={disabled}
      />
      <div className="flex flex-col gap-1.5">
        <PasswordInput
          name="password"
          label="Password"
          icon="lock"
          autoComplete="current-password"
          error={state.fields?.password}
          required
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => setForgot((f) => !f)}
          aria-expanded={forgot}
          className="self-end font-label text-label-md text-primary hover:underline"
        >
          Forgot password?
        </button>
        {forgot && (
          <Notice tone="info">
            Ask another SAO admin to reset it from Settings. You&apos;ll get a new temporary password and set up your
            authenticator again.
          </Notice>
        )}
      </div>
      <Button type="submit" className="w-full" disabled={disabled || pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
