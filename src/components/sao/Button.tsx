import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:opacity-95",
  secondary: "border border-line bg-surface text-ink hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
  danger: "bg-danger text-on-danger hover:opacity-95",
};

type Common = {
  variant?: Variant;
  icon?: IconName;
  size?: "sm" | "md";
  className?: string;
  children?: React.ReactNode;
  /** Needed when there is no text, only the icon. */
  "aria-label"?: string;
};

/** SAO button (button-primary / button-with-icon). Icon-only when there are no children: pass aria-label. */
export function Button(
  props: Common &
    (
      | {
          href: string;
          /** A file download (CSV, PDF): a plain link, not a client-side navigation. */ download?: boolean;
        }
      | (React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
    ),
) {
  const { variant = "primary", icon, size = "md", className, children, "aria-label": label, ...rest } = props;
  const cls = cx(
    "inline-flex items-center justify-center gap-2 rounded font-label text-label-lg transition-colors duration-state-change",
    "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:outline-none",
    "disabled:pointer-events-none disabled:opacity-50",
    children ? (size === "sm" ? "px-3 py-1.5" : "px-4 py-2") : size === "sm" ? "p-1.5" : "h-9 w-9",
    VARIANTS[variant],
    className,
  );
  const inner = (
    <>
      {icon && <Icon name={icon} className="text-[18px]" />}
      {children}
    </>
  );
  if ("href" in rest && rest.href !== undefined && "download" in rest && rest.download)
    return (
      <a href={rest.href} download aria-label={label} className={cls}>
        {inner}
      </a>
    );
  if ("href" in rest && rest.href !== undefined)
    return (
      <Link href={rest.href} aria-label={label} className={cls}>
        {inner}
      </Link>
    );
  const { type = "button", ...buttonProps } = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} aria-label={label} className={cls} {...buttonProps}>
      {inner}
    </button>
  );
}
