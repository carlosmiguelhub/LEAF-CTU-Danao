import { useId } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> & {
  label?: string;
  icon?: IconName;
  hint?: string;
  error?: string;
  /** Numbers, IDs and codes render in JetBrains Mono. */
  mono?: boolean;
  /** A control inside the right edge, e.g. the password show/hide button. */
  trailing?: React.ReactNode;
  className?: string;
};

/** SAO text input (input-field-text / input-field-icon from admin_login). */
export function Input({ label, icon, hint, error, mono, trailing, className, id, ...input }: Props) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const note = error ?? hint;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={fieldId} className="font-label text-label-md text-ink">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {icon && <Icon name={icon} className="absolute left-3 text-[18px] text-ink-2" />}
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${fieldId}-note` : undefined}
          className={cx(
            "w-full rounded border bg-surface py-2.5 text-ink placeholder:text-ink-2 focus:ring-1 focus:outline-none",
            mono ? "font-mono text-mono-md" : "font-body text-body-md",
            icon ? "pl-9" : "pl-3",
            trailing ? "pr-10" : "pr-3",
            error
              ? "border-danger focus:border-danger focus:ring-danger"
              : "border-line focus:border-primary focus:ring-primary",
          )}
          {...input}
        />
        {trailing && <div className="absolute right-2 flex items-center">{trailing}</div>}
      </div>
      {note && (
        <p id={`${fieldId}-note`} className={cx("font-body text-body-sm", error ? "text-danger" : "text-ink-2")}>
          {note}
        </p>
      )}
    </div>
  );
}
