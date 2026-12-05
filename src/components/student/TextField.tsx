"use client";

import { useId, useState } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> & {
  label: string;
  icon?: IconName;
  /** Helper text under the field; replaced by `error` when set. */
  hint?: string;
  error?: string;
};

/** 56px outlined M3 text field with a leading icon (input-field-icon). Passwords get a show/hide button. */
export function TextField({ label, icon, hint, error, type = "text", id, ...input }: Props) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const noteId = `${fieldId}-note`;
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const note = error ?? hint;

  return (
    <div className="flex w-full flex-col gap-gutter-xs">
      <label htmlFor={fieldId} className="font-label text-label-md text-on-surface-variant">
        {label}
      </label>
      <div className="relative flex items-center">
        {icon && <Icon name={icon} className="absolute left-gutter-md text-on-surface-variant" />}
        <input
          id={fieldId}
          type={isPassword && shown ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className={cx(
            "h-14 w-full rounded-xs border bg-surface font-body text-body-lg text-on-surface",
            "placeholder:text-on-surface-variant/70 focus:ring-1 focus:outline-none",
            icon ? "pl-11" : "pl-gutter-lg",
            isPassword ? "pr-12" : "pr-gutter-lg",
            error
              ? "border-error focus:border-error focus:ring-error"
              : "border-outline focus:border-primary focus:ring-primary",
          )}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            className="absolute right-1 inline-flex h-12 w-12 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
          >
            <Icon name={shown ? "visibility" : "visibility_off"} />
          </button>
        )}
      </div>
      {note && (
        <p id={noteId} className={cx("font-body text-body-sm", error ? "text-error" : "text-on-surface-variant")}>
          {note}
        </p>
      )}
    </div>
  );
}
