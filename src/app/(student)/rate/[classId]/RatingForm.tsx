"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { StudentNotice } from "@/components/student/StudentNotice";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { useOnline } from "@/lib/use-online";
import { available, deleteDraft, getDraft, recordChange } from "@/modules/forms/draft-store";
import { type Change, type DraftRef, mergeDraft } from "@/modules/forms/drafts";
import { isSignedOut } from "@/modules/forms/messages";
import { type QueueStatus, SaveQueue } from "@/modules/forms/queue";
import { COMMENT_MAX, ITEM_COUNT, ITEM_STEM, PARTS, SCALE, type Score } from "@/modules/sast/instrument";
import { setNotMine, submitForm } from "../actions";
import { queueKey, sendChange } from "../sync";

type Info = { courseCode: string; title: string; section: string; instructor: string };

const OFFLINE_SUBMIT =
  "You're offline. Submitting needs a connection; your answers are saved on this phone until then.";

const REVIEW = PARTS.length; // step index of the Review screen
const STEP_NAMES = [...PARTS.map((p) => p.title), "Review"];

/** The first part with an unanswered item, or Review when all 30 are answered. */
const firstOpenStep = (answers: Record<number, Score>) => {
  const i = PARTS.findIndex((p) => p.items.some((it) => !answers[it.no]));
  return i === -1 ? REVIEW : i;
};

/**
 * The rating form. Every tap is kept on the phone first (IndexedDB, drafts.ts), then sent by the autosave
 * queue; reopening the form merges this phone's unsent changes over the server's copy (docs/SPEC.md >
 * Offline-safe answers).
 */
export function RatingForm({
  draft: draftProp,
  info,
  initialAnswers,
  initialComment,
}: {
  draft: DraftRef;
  info: Info;
  initialAnswers: Record<number, Score>;
  initialComment: string;
}) {
  const router = useRouter();
  const { student, period, classId } = draftProp;
  const draft = useMemo<DraftRef>(() => ({ student, period, classId }), [student, period, classId]);
  const initial = useRef(initialAnswers);
  const online = useOnline();
  const [answers, setAnswers] = useState(initialAnswers);
  const [comment, setComment] = useState(initialComment);
  const [step, setStep] = useState(() => firstOpenStep(initialAnswers));
  const [status, setStatus] = useState<QueueStatus>({ kind: "saved" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const queue = useRef<SaveQueue | null>(null);
  queue.current ??= new SaveQueue(setStatus);
  const commentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Whether this phone keeps drafts (IndexedDB works). Until known, assume not. */
  const [onPhone, setOnPhone] = useState(false);
  /** Items tapped (and the comment typed) before the draft was read: those win over the draft. */
  const touched = useRef(new Set<string>());

  const answered = Object.keys(answers).length;
  const stopped = status.kind === "stopped";

  /** Keep a change on the phone, then queue it for the server. */
  const sync = useCallback(
    (c: Change) => {
      void recordChange(draft, c).then(() => queue.current!.put(queueKey(c), sendChange(draft, c)));
    },
    [draft],
  );

  // Reopening: merge this phone's unsent changes over the server's copy and send them.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const kept = await available();
      const merged = mergeDraft({ answers: initial.current, comment: "" }, await getDraft(draft));
      if (cancelled) return;
      setOnPhone(kept);
      const pending = merged.pending.filter((c) => !touched.current.has(queueKey(c)));
      if (!pending.length) return;
      if (!touched.current.size) setStep(firstOpenStep(merged.answers));
      setAnswers((cur) => {
        const next = { ...cur };
        for (const c of pending) if (c.kind === "answer") next[c.item] = c.score;
        return next;
      });
      for (const c of pending) {
        if (c.kind === "comment") setComment(c.text);
        queue.current!.put(queueKey(c), sendChange(draft, c));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [draft]);

  // Back online: send what is waiting now instead of waiting out the backoff.
  useEffect(() => {
    if (online) queue.current!.retryNow();
  }, [online]);

  // A refusal that will never pass (form closed or already sent): nothing left worth keeping. Signed out:
  // keep the drafts; they are sent after the student signs in again.
  useEffect(() => {
    if (status.kind === "stopped" && !isSignedOut(status.error)) void deleteDraft(draft);
  }, [status, draft]);

  // Warn before leaving with saves on their way, unless the phone keeps them.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!onPhone && queue.current && queue.current.pending > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [onPhone]);

  const go = useCallback((s: number) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  }, []);

  function tap(item: number, score: Score) {
    if (stopped) return;
    const next = { ...answers, [item]: score };
    setAnswers(next);
    touched.current.add(`item:${item}`);
    sync({ kind: "answer", item, score });
    // Scroll to the next unanswered statement in this part (a first answer, not a change of mind).
    if (answers[item]) return;
    const part = PARTS[step]!;
    const after = part.items.filter((it) => it.no > item).find((it) => !next[it.no]);
    const target = after ?? part.items.find((it) => !next[it.no]);
    if (target) {
      requestAnimationFrame(() =>
        document.getElementById(`item-${target.no}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
    }
  }

  function typeComment(text: string) {
    setComment(text);
    touched.current.add("comment");
    // Kept on the phone at once, so a reload or a closed tab right after typing loses nothing (reopening sends
    // it); only the trip to the server waits for a pause in typing.
    const c: Change = { kind: "comment", text };
    void recordChange(draft, c);
    if (commentTimer.current) clearTimeout(commentTimer.current);
    commentTimer.current = setTimeout(() => {
      commentTimer.current = null;
      queue.current!.put(queueKey(c), sendChange(draft, c));
    }, 800);
  }

  async function submit() {
    setSubmitError(null);
    if (answered < ITEM_COUNT) {
      setSubmitError(`Answer all ${ITEM_COUNT} statements first.`);
      return;
    }
    if (!navigator.onLine) {
      setSubmitError(OFFLINE_SUBMIT);
      return;
    }
    if (!window.confirm("Submit this form? You can't change your answers after.")) return;
    setSubmitting(true);
    if (commentTimer.current) {
      clearTimeout(commentTimer.current);
      commentTimer.current = null;
      const c: Change = { kind: "comment", text: comment };
      await recordChange(draft, c);
      queue.current!.put(queueKey(c), sendChange(draft, c));
    }
    const saved = await queue.current!.flush();
    if (!saved) {
      setSubmitting(false);
      return;
    }
    try {
      const r = await submitForm({ classId });
      if (r.ok) {
        await deleteDraft(draft);
        router.replace(`/rate/${classId}/done`);
        return;
      }
      setSubmitError(r.error);
    } catch {
      setSubmitError("Couldn't reach LEAF. Your answers are kept; check your connection and submit again.");
    }
    setSubmitting(false);
  }

  async function notMine() {
    if (!window.confirm(`Remove ${info.courseCode} from your list? Do this only if you don't take this class.`)) return;
    const r = await setNotMine({ classId, notMine: true });
    if (r.ok) router.replace("/forms");
    else setSubmitError(r.error);
  }

  const part = PARTS[step];
  const partDone = part ? part.items.filter((it) => answers[it.no]).length : 0;

  return (
    <div className="flex flex-col">
      {/* Header: class, step, part tabs */}
      <div className="sticky top-16 z-10 flex flex-col gap-gutter-sm border-b border-outline-variant/50 bg-surface px-page-margin pt-gutter-md pb-gutter-sm">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-title text-title-md text-on-surface">
              {info.courseCode} · {info.instructor}
            </span>
            <span className="truncate font-body text-body-sm text-on-surface-variant">
              {info.title} · {info.section}
            </span>
          </div>
          <SaveStatus status={status} online={online} onPhone={onPhone} />
        </div>
        <div className="flex items-center justify-between font-label text-label-md text-on-surface-variant">
          <span>
            Step {step + 1} of {STEP_NAMES.length} · {part ? `Part ${part.roman}` : "Review"}
          </span>
          <span className="tabular-nums">
            {part ? `${partDone} of ${part.items.length} rated` : `${answered} of ${ITEM_COUNT} rated`}
          </span>
        </div>
        <nav aria-label="Parts" className="grid grid-cols-4 gap-gutter-xs">
          {STEP_NAMES.map((name, i) => {
            const complete = i < REVIEW && PARTS[i]!.items.every((it) => answers[it.no]);
            return (
              <button
                key={name}
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={cx(
                  "flex h-10 items-center justify-center gap-0.5 rounded-full font-label text-label-sm",
                  i === step
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-on-surface-variant hover:bg-surface-container",
                )}
              >
                {complete && <Icon name="check" className="text-[14px]" />}
                {name}
              </button>
            );
          })}
        </nav>
      </div>

      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        {stopped && (
          <StudentNotice tone="error">
            {status.error}{" "}
            {isSignedOut(status.error) && (
              <Link href="/login" className="font-label text-label-lg underline">
                Sign in
              </Link>
            )}
          </StudentNotice>
        )}

        {part ? (
          <>
            <header className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-sm text-on-surface">
                Part {part.roman} · {part.title}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">{ITEM_STEM}</p>
            </header>
            <ol className="flex flex-col gap-gutter-md">
              {part.items.map((it) => (
                <ItemRow key={it.no} no={it.no} text={it.text} value={answers[it.no]} onPick={tap} disabled={stopped} />
              ))}
            </ol>
            <div className="flex gap-gutter-sm">
              {step > 0 && (
                <PillButton variant="outlined" large onClick={() => go(step - 1)} className="flex-1">
                  Back
                </PillButton>
              )}
              <PillButton large onClick={() => go(step + 1)} className="flex-[2]" icon="arrow_forward">
                {step + 1 < REVIEW ? `Part ${PARTS[step + 1]!.roman}` : "Review"}
              </PillButton>
            </div>
          </>
        ) : (
          <Review
            answers={answers}
            comment={comment}
            onComment={typeComment}
            onEdit={(s, item) => {
              go(s);
              requestAnimationFrame(() => document.getElementById(`item-${item}`)?.scrollIntoView({ block: "center" }));
            }}
            disabled={stopped}
          />
        )}

        {step === REVIEW && (
          <div className="flex flex-col gap-gutter-sm">
            {submitError && <StudentNotice tone="error">{submitError}</StudentNotice>}
            {!online && !submitError && <StudentNotice tone="info">{OFFLINE_SUBMIT}</StudentNotice>}
            <PillButton
              large
              block
              icon="send"
              onClick={submit}
              disabled={submitting || stopped || !online || answered < ITEM_COUNT}
            >
              {submitting ? "Submitting…" : "Submit"}
            </PillButton>
            <p className="text-center font-body text-body-sm text-on-surface-variant">
              {answered < ITEM_COUNT
                ? `${ITEM_COUNT - answered} statement${ITEM_COUNT - answered === 1 ? "" : "s"} left to answer.`
                : "Once submitted, your answers are locked."}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-outline-variant/50 pt-gutter-md">
          <Link href="/forms" className="font-label text-label-lg text-primary">
            Save and exit
          </Link>
          <button type="button" onClick={notMine} className="font-label text-label-lg text-on-surface-variant">
            Not my class
          </button>
        </div>
      </main>
    </div>
  );
}

/** One statement with its five buttons, 5 to 1. On wide screens the statement and buttons share a row. */
function ItemRow({
  no,
  text,
  value,
  onPick,
  disabled,
}: {
  no: number;
  text: string;
  value: Score | undefined;
  onPick: (item: number, score: Score) => void;
  disabled?: boolean;
}) {
  return (
    <li
      id={`item-${no}`}
      className={cx(
        "flex scroll-mt-48 flex-col gap-gutter-sm rounded-md border p-gutter-md md:grid md:grid-cols-[1fr_auto] md:items-center",
        value ? "border-outline-variant/60 bg-surface-container-low" : "border-outline-variant bg-surface",
      )}
    >
      <p id={`item-${no}-text`} className="font-body text-body-lg text-on-surface">
        <span className="font-label text-label-lg text-on-surface-variant">{no}. </span>
        {text}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`item-${no}-text`}
        className="grid grid-cols-5 gap-gutter-xs md:w-[300px]"
      >
        {SCALE.map((s) => {
          const on = value === s.value;
          return (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${s.value} ${s.label}`}
              disabled={disabled}
              onClick={() => onPick(no, s.value)}
              className={cx(
                "duration-state-change flex h-14 flex-col items-center justify-center rounded-sm border transition-colors",
                "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-40",
                on
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline-variant bg-surface text-on-surface hover:bg-surface-container",
              )}
            >
              <span className="font-title text-title-lg leading-none">{s.value}</span>
              <span className="mt-0.5 font-label text-[10px] leading-none">{s.short}</span>
            </button>
          );
        })}
      </div>
    </li>
  );
}

function Review({
  answers,
  comment,
  onComment,
  onEdit,
  disabled,
}: {
  answers: Record<number, Score>;
  comment: string;
  onComment: (text: string) => void;
  onEdit: (step: number, item: number) => void;
  disabled?: boolean;
}) {
  const label = (s: Score | undefined) => SCALE.find((x) => x.value === s);
  return (
    <>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-sm text-on-surface">Review your answers</h1>
        <p className="font-body text-body-md text-on-surface-variant">Tap a statement to change its answer.</p>
      </header>
      {PARTS.map((p, i) => (
        <section key={p.no} className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">
            Part {p.roman} · {p.title}
          </h2>
          <ul className="flex flex-col divide-y divide-outline-variant/50 rounded-md border border-outline-variant/60">
            {p.items.map((it) => {
              const s = label(answers[it.no]);
              return (
                <li key={it.no}>
                  <button
                    type="button"
                    onClick={() => onEdit(i, it.no)}
                    className="flex w-full items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm text-left hover:bg-surface-container"
                  >
                    <span className="line-clamp-2 font-body text-body-md text-on-surface">
                      {it.no}. {it.text}
                    </span>
                    {s ? (
                      <span className="shrink-0 rounded-sm bg-primary-container px-gutter-sm py-0.5 font-label text-label-md text-on-primary-container">
                        {s.value} · {s.short}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-sm bg-error-container px-gutter-sm py-0.5 font-label text-label-md text-on-error-container">
                        Answer
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <label className="flex flex-col gap-gutter-xs">
        <span className="font-title text-title-md text-on-surface">Comments or suggestions (optional)</span>
        <span className="font-body text-body-sm text-on-surface-variant">
          Shown to the instructor without your name. Don&apos;t write anything that identifies you.
        </span>
        <textarea
          value={comment}
          onChange={(e) => onComment(e.target.value.slice(0, COMMENT_MAX))}
          maxLength={COMMENT_MAX}
          rows={5}
          disabled={disabled}
          className="rounded-xs border border-outline bg-surface p-gutter-md font-body text-body-lg text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        <span className="self-end font-body text-body-sm text-on-surface-variant tabular-nums">
          {comment.length.toLocaleString()} / {COMMENT_MAX.toLocaleString()}
        </span>
      </label>
    </>
  );
}

/**
 * Saved (on the server), Saving, or, while the connection is down: "On this phone" when the phone keeps the
 * drafts, "Not saved yet" when it can't.
 */
function SaveStatus({ status, online, onPhone }: { status: QueueStatus; online: boolean; onPhone: boolean }) {
  type View = {
    icon: "cloud_done" | "progress_activity" | "cloud_off" | "smartphone" | "error";
    text: string;
    cls: string;
  };
  const waiting = status.kind === "retrying" || (status.kind === "saving" && !online);
  const view: View =
    waiting && onPhone
      ? { icon: "smartphone", text: "On this phone", cls: "text-on-surface-variant" }
      : waiting
        ? { icon: "cloud_off", text: "Not saved yet", cls: "text-error" }
        : status.kind === "saving"
          ? { icon: "progress_activity", text: "Saving…", cls: "text-on-surface-variant" }
          : status.kind === "stopped"
            ? { icon: "error", text: "Not saving", cls: "text-error" }
            : { icon: "cloud_done", text: "Saved", cls: "text-on-surface-variant" };
  return (
    <span role="status" className={cx("flex shrink-0 items-center gap-gutter-xs font-label text-label-md", view.cls)}>
      <Icon name={view.icon} className="text-[18px]" />
      {view.text}
    </span>
  );
}
