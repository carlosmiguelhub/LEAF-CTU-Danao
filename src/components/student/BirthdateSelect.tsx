import { cx } from "@/components/ui/cx";
import { MONTHS } from "@/lib/auth/student-rules";

/**
 * Birthdate as month / day / year dropdowns: quicker on phones than a date picker (docs/SPEC.md >
 * Mobile layout). Names: month, day, year. The server checks the date exists.
 */
export function BirthdateSelect({ error, disabled }: { error?: string; disabled?: boolean }) {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 10 - 1940 + 1 }, (_, i) => thisYear - 10 - i);
  const cls = cx(
    "h-14 rounded-xs border bg-surface px-gutter-sm font-body text-body-lg text-on-surface focus:ring-1 focus:outline-none",
    error ? "border-error focus:ring-error" : "border-outline focus:border-primary focus:ring-primary",
  );
  return (
    <fieldset className="flex flex-col gap-gutter-xs" disabled={disabled} aria-invalid={error ? true : undefined}>
      <legend className="mb-gutter-xs font-label text-label-md text-on-surface-variant">Birthdate</legend>
      <div className="grid grid-cols-[1.6fr_1fr_1.2fr] gap-gutter-sm">
        <select name="month" aria-label="Birth month" defaultValue="" className={cls} required>
          <option value="" disabled>
            Month
          </option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select name="day" aria-label="Birth day" defaultValue="" className={cls} required>
          <option value="" disabled>
            Day
          </option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
        <select name="year" aria-label="Birth year" defaultValue="" className={cls} required>
          <option value="" disabled>
            Year
          </option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="font-body text-body-sm text-error">{error}</p>}
    </fieldset>
  );
}
