"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Input } from "./Input";

type Props = Omit<React.ComponentProps<typeof Input>, "type" | "trailing">;

/** SAO password field with a show/hide button (admin_login). */
export function PasswordInput(props: Props) {
  const [shown, setShown] = useState(false);
  return (
    <Input
      {...props}
      type={shown ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="rounded p-1 text-ink-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <Icon name={shown ? "visibility_off" : "visibility"} className="text-[18px]" />
        </button>
      }
    />
  );
}
