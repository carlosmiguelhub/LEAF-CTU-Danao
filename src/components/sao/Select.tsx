import { useId } from "react";
import { cx } from "@/components/ui/cx";

type Props = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
  label?: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
};

/** SAO select (imports: Dataset Type, Academic Term). */
export function Select({ label, hint, error, className, id, children, ...select }: Props) {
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
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${fieldId}-note` : undefined}
        className={cx(
          "w-full rounded border bg-surface px-3 py-2 font-body text-body-md text-ink focus:ring-1 focus:outline-none",
          "disabled:opacity-60",
          error ? "border-danger focus:ring-danger" : "border-line focus:border-primary focus:ring-primary",
        )}
        {...select}
      >
        {children}
      </select>
      {note && (
        <p id={`${fieldId}-note`} className={cx("font-body text-body-sm", error ? "text-danger" : "text-ink-2")}>
          {note}
        </p>
      )}
    </div>
  );
}
