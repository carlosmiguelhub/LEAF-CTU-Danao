"use client";

import { createContext, startTransition, useActionState, useContext } from "react";
import type { IconName } from "@/components/ui/icon-names";
import { Button } from "./Button";
import { Input } from "./Input";
import { Notice } from "./Notice";
import { Select } from "./Select";

/** What a record action returns when it doesn't redirect: a form-level message and/or one error per field. */
export type ActionState = {
  error?: string;
  fields?: Record<string, string>;
  ok?: string;
  /** Shown once under the ok message in a copyable mono box (a temporary password). Never stored. */
  secret?: string;
};

export type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

const Ctx = createContext<ActionState & { pending?: boolean }>({});

/**
 * A form bound to a server action, whose fields (rendered on the server) pick up their own errors.
 * The action redirects on success, or returns ActionState to show what to fix.
 * Submits through onSubmit rather than <form action>: React resets an action form after every submit,
 * which would wipe what the SAO typed whenever the server sends back an error.
 */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => run(data));
  };
  return (
    <Ctx.Provider value={{ ...state, pending }}>
      <form onSubmit={submit} className={className ?? "flex flex-col gap-4"} noValidate>
        {state.error && <Notice tone="danger">{state.error}</Notice>}
        {state.ok && <Notice tone="info">{state.ok}</Notice>}
        {state.secret && (
          <output className="rounded border border-line bg-surface-2 px-4 py-3 font-mono text-mono-lg tracking-wide text-ink select-all">
            {state.secret}
          </output>
        )}
        {children}
      </form>
    </Ctx.Provider>
  );
}

export function FormInput(props: Omit<React.ComponentProps<typeof Input>, "error"> & { name: string }) {
  const { fields } = useContext(Ctx);
  return <Input {...props} error={fields?.[props.name]} />;
}

export function FormSelect(props: Omit<React.ComponentProps<typeof Select>, "error"> & { name: string }) {
  const { fields } = useContext(Ctx);
  return <Select {...props} error={fields?.[props.name]} />;
}

export function FormTextarea({
  name,
  label,
  hint,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { name: string; label: string; hint?: string }) {
  const { fields } = useContext(Ctx);
  const error = fields?.[name];
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-md text-ink">{label}</span>
      <textarea
        name={name}
        aria-invalid={error ? true : undefined}
        className={
          "min-h-20 w-full rounded border bg-surface px-3 py-2 font-body text-body-md text-ink focus:ring-1 focus:outline-none " +
          (error ? "border-danger focus:ring-danger" : "border-line focus:border-primary focus:ring-primary")
        }
        {...rest}
      />
      {(error ?? hint) && (
        <span className={"font-body text-body-sm " + (error ? "text-danger" : "text-ink-2")}>{error ?? hint}</span>
      )}
    </label>
  );
}

/** A group of checkboxes sharing one name (FormData.getAll), with the group's error under it. */
export function FormCheckboxes({
  name,
  label,
  hint,
  options,
  checked = [],
  disabled,
}: {
  name: string;
  label: string;
  hint?: string;
  options: { value: string | number; label: string }[];
  checked?: (string | number)[];
  disabled?: boolean;
}) {
  const { fields } = useContext(Ctx);
  const error = fields?.[name];
  const on = new Set(checked.map(String));
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled} aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 font-label text-label-md text-ink">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="flex items-center gap-2.5 font-body text-body-md text-ink has-disabled:opacity-60"
        >
          <input
            type="checkbox"
            name={name}
            value={o.value}
            defaultChecked={on.has(String(o.value))}
            className="h-4 w-4 accent-primary"
          />
          {o.label}
        </label>
      ))}
      {(error ?? hint) && (
        <span className={"font-body text-body-sm " + (error ? "text-danger" : "text-ink-2")}>{error ?? hint}</span>
      )}
    </fieldset>
  );
}

/** Submit button that disables itself while the action runs. `confirm` asks first (deletes, resets). */
export function SubmitButton({
  children,
  pendingText,
  confirm,
  ...rest
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: IconName;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
  pendingText?: string;
  confirm?: string;
}) {
  const { pending } = useContext(Ctx);
  return (
    <Button
      type="submit"
      {...rest}
      disabled={pending || rest.disabled}
      onClick={confirm ? (e) => void (window.confirm(confirm) || e.preventDefault()) : undefined}
    >
      {pending ? (pendingText ?? "Saving…") : children}
    </Button>
  );
}

/** Hidden fields every record form carries: the record id (empty for new) and the Records URL to go back to. */
export function RecordFields({ id, back }: { id?: number | null; back: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id ?? ""} />
      <input type="hidden" name="back" value={back} />
    </>
  );
}
