"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/student/Card";
import { PillButton } from "@/components/student/PillButton";
import { Icon } from "@/components/ui/Icon";
import { type ReminderState, readPhone, turnOff, turnOn } from "@/modules/notifications/phone";
import { removeMySubscription, saveMySubscription } from "./actions";

/**
 * "Phone reminders": turn web push on or off for this phone, or say why it can't be on. Reminders are optional:
 * the bell list works either way.
 */
export function RemindersCard({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<ReminderState | "checking">("checking");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void readPhone(publicKey).then(async ({ state, sub }) => {
      // Already on here: make sure the server has it for whoever is signed in now (a shared phone).
      if (state === "on" && sub) await saveMySubscription(sub);
      if (live) setState(state);
    });
    return () => {
      live = false;
    };
  }, [publicKey]);

  async function on() {
    if (!publicKey) return;
    setBusy(true);
    setNote(null);
    try {
      const sub = await turnOn(publicKey);
      if (!sub) {
        setState(Notification.permission === "denied" ? "blocked" : "off");
        setNote(Notification.permission === "denied" ? null : "Reminders stay off. You can turn them on any time.");
        return;
      }
      const saved = await saveMySubscription(sub);
      if (!saved.ok) {
        setNote("Couldn't save this phone. Check your connection and try again.");
        return;
      }
      setState("on");
    } catch {
      setNote("This phone couldn't turn reminders on. Try again, or use the bell above.");
    } finally {
      setBusy(false);
    }
  }

  async function off() {
    setBusy(true);
    try {
      const endpoint = await turnOff();
      if (endpoint) await removeMySubscription(endpoint);
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section">
      <div className="flex items-center gap-gutter-sm">
        <Icon
          name={state === "on" ? "notifications_active" : state === "blocked" ? "notifications_off" : "notifications"}
          className="text-[24px] text-primary"
        />
        <h2 className="font-title text-title-md text-on-surface">Phone reminders</h2>
      </div>
      <Body state={state} />
      {state === "off" && (
        <PillButton icon="notifications_active" block large onClick={on} disabled={busy}>
          {busy ? "Turning on…" : "Turn on reminders"}
        </PillButton>
      )}
      {state === "on" && (
        <PillButton variant="outlined" block onClick={off} disabled={busy}>
          Turn off reminders
        </PillButton>
      )}
      {note && <p className="font-body text-body-sm text-on-surface-variant">{note}</p>}
    </Card>
  );
}

function Body({ state }: { state: ReminderState | "checking" }) {
  const p = (text: React.ReactNode) => <p className="font-body text-body-md text-on-surface-variant">{text}</p>;
  switch (state) {
    case "checking":
      return p("Checking this phone…");
    case "on":
      return p("Reminders are on for this phone. LEAF tells you when an evaluation opens and before it closes.");
    case "off":
      return p("Get a notification on this phone when an evaluation opens and before it closes. Nothing else.");
    case "blocked":
      return p(
        <>
          Notifications for LEAF are blocked on this phone. To allow them, open your browser&apos;s site settings for
          LEAF (or the phone&apos;s Settings → Notifications), then come back here.
        </>,
      );
    case "ios_install":
      return (
        <ol className="flex list-decimal flex-col gap-gutter-xs pl-5 font-body text-body-md text-on-surface-variant">
          <li>On iPhone, reminders need LEAF on your Home Screen.</li>
          <li>
            In Safari, tap Share <Icon name="ios_share" className="text-[18px]" />, then{" "}
            <strong>Add to Home Screen</strong>.
          </li>
          <li>Open LEAF from your Home Screen and come back here to turn reminders on.</li>
        </ol>
      );
    case "unsupported":
      return p("This browser can't show reminders. The bell above still lists every message.");
    case "not_ready":
      return p("Reminders aren't available on this page right now. Reload, or use the bell above.");
    case "not_configured":
      return p("Phone reminders aren't set up yet. The bell above still lists every message.");
  }
}
