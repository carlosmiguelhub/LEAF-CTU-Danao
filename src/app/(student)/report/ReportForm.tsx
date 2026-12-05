"use client";

import { useActionState, useState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { TextField } from "@/components/student/TextField";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { PROBLEM_CATEGORIES, PROBLEM_MESSAGE_MAX } from "@/modules/problems/rules";
import { type ReportState, sendProblemReport } from "./actions";

/** The report_a_problem form: what it is about, a message, and (signed out only) an optional Student ID. */
export function ReportForm({
  page,
  signedIn,
  disabled,
  back,
}: {
  page: string;
  signedIn: boolean;
  disabled?: boolean;
  back: string;
}) {
  const [state, action, pending] = useActionState<ReportState, FormData>(sendProblemReport, {});
  const [length, setLength] = useState(0);

  if (state.sent) {
    return (
      <div className="flex flex-col items-center gap-gutter-md py-section text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-success-container text-on-success-container">
          <Icon name="check_circle" className="text-[32px]" />
        </div>
        <h2 className="font-title text-title-lg text-on-surface">Sent to the SAO</h2>
        <p className="max-w-80 font-body text-body-md text-on-surface-variant">
          {signedIn
            ? "They'll look into it. If your classes change, My Forms will show it."
            : "They'll look into it. Check with the SAO office if you can't sign in by tomorrow."}
        </p>
        <PillButton href={back} variant="tonal">
          Back
        </PillButton>
      </div>
    );
  }

  const fieldCls = (error?: string) =>
    cx(
      "w-full rounded-xs border bg-surface px-gutter-md font-body text-body-lg text-on-surface focus:ring-1 focus:outline-none",
      error ? "border-error focus:ring-error" : "border-outline focus:border-primary focus:ring-primary",
    );

  return (
    <form action={action} className="flex flex-col gap-gutter-md" noValidate>
      <input type="hidden" name="page" value={page} />
      {state.error && <StudentNotice tone="error">{state.error}</StudentNotice>}

      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface-variant">What is it about?</span>
        <select
          name="category"
          defaultValue=""
          disabled={disabled}
          aria-invalid={state.fields?.category ? true : undefined}
          className={cx(fieldCls(state.fields?.category), "h-14")}
        >
          <option value="" disabled>
            Choose one
          </option>
          {PROBLEM_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        {state.fields?.category && <span className="font-body text-body-sm text-error">{state.fields.category}</span>}
      </label>

      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface-variant">Message</span>
        <textarea
          name="message"
          rows={6}
          maxLength={PROBLEM_MESSAGE_MAX}
          disabled={disabled}
          onChange={(e) => setLength(e.target.value.length)}
          aria-invalid={state.fields?.message ? true : undefined}
          className={cx(fieldCls(state.fields?.message), "py-gutter-md")}
        />
        <span
          className={cx(
            "flex justify-between gap-gutter-sm font-body text-body-sm",
            state.fields?.message ? "text-error" : "text-on-surface-variant",
          )}
        >
          <span>{state.fields?.message ?? "Include the course code and instructor's name if it's about a class."}</span>
          <span className="shrink-0 tabular-nums">
            {length} / {PROBLEM_MESSAGE_MAX.toLocaleString()}
          </span>
        </span>
      </label>

      {!signedIn && (
        <TextField
          name="student_id"
          label="Student ID (optional)"
          icon="badge"
          inputMode="numeric"
          maxLength={7}
          hint="So the SAO can find your record."
          error={state.fields?.student_id}
          disabled={disabled}
        />
      )}

      <p className="font-body text-body-sm text-on-surface-variant">
        Don&apos;t include your password or birthdate. The SAO sees this note and the page you sent it from.
      </p>
      <div className="flex gap-gutter-sm">
        <PillButton href={back} variant="outlined" large className="flex-1">
          Cancel
        </PillButton>
        <PillButton type="submit" large icon="send" className="flex-[2]" disabled={disabled || pending}>
          {pending ? "Sending…" : "Send report"}
        </PillButton>
      </div>
    </form>
  );
}
