"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setNotMine } from "../rate/actions";

/** "Not my class" / "Put back" on My forms. Asks first when removing. */
export function NotMineButton({ classId, notMine, label }: { classId: number; notMine: boolean; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const click = () => {
    if (
      notMine &&
      !window.confirm(`Remove ${label} from your list? Do this only if you don't take this class. You can put it back.`)
    )
      return;
    start(async () => {
      const r = await setNotMine({ classId, notMine });
      if (r.ok) router.refresh();
      else setError(r.error);
    });
  };
  return (
    <span className="flex flex-col items-end gap-gutter-xs">
      <button
        type="button"
        onClick={click}
        disabled={pending}
        className="inline-flex h-10 items-center rounded-full px-gutter-md font-label text-label-lg text-primary hover:bg-surface-container disabled:opacity-40"
      >
        {pending ? "…" : notMine ? "Not my class" : "Put back"}
      </button>
      {error && <span className="font-body text-body-sm text-error">{error}</span>}
    </span>
  );
}
