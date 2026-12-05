import { useId } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";

/**
 * The 6-digit authenticator code (admin_login's 2FA block). One field rather than six boxes, so paste and the
 * phone's one-time-code autofill work, styled to read like the design's digit row.
 */
export function CodeInput({ error, autoFocus }: { error?: string; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-2 p-4">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="flex items-center gap-2 font-label text-label-md text-ink">
          <Icon name="verified_user" className="text-[18px] text-primary" />
          Authenticator code
        </label>
        <span className="font-label text-label-sm text-ink-2">6 digits</span>
      </div>
      <input
        id={id}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus={autoFocus}
        placeholder="000000"
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        className={cx(
          "w-full rounded border bg-surface py-2 text-center font-mono text-mono-lg tracking-[0.5em] text-ink tabular-nums",
          "placeholder:text-line focus:ring-1 focus:outline-none",
          error ? "border-danger focus:ring-danger" : "border-line focus:border-primary focus:ring-primary",
        )}
      />
      <p id={`${id}-note`} className={cx("font-body text-body-sm", error ? "text-danger" : "text-ink-2")}>
        {error ?? "Enter the 6-digit code from Google Authenticator or Authy."}
      </p>
    </div>
  );
}
