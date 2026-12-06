import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

type Variant = "filled" | "tonal" | "outlined" | "text";

const VARIANTS: Record<Variant, string> = {
  filled: "bg-primary text-on-primary hover:opacity-90",
  tonal: "bg-secondary-container text-on-secondary-container hover:opacity-90",
  outlined: "border border-outline text-primary hover:bg-surface-container",
  text: "text-primary hover:bg-surface-container",
};

type Common = {
  variant?: Variant;
  icon?: IconName;
  /** Full width (sign-in, submit). */
  block?: boolean;
  /** 48px tall instead of the 40px M3 default, for primary task actions on phones. */
  large?: boolean;
  className?: string;
  children: React.ReactNode;
};

const classes = ({ variant = "filled", block, large, className }: Omit<Common, "children" | "icon">) =>
  cx(
    "inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-xl font-label text-label-lg",
    "transition-opacity duration-state-change ease-state-change",
    "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none",
    "disabled:pointer-events-none disabled:opacity-40",
    large ? "h-12" : "h-10",
    block && "w-full",
    VARIANTS[variant],
    className,
  );

/** M3 pill button (button-primary). Renders a Link when href is given. */
export function PillButton(
  props: Common &
    (
      | { href: string; /** A file to download (a route handler): a plain link, no prefetch. */ download?: boolean }
      | (React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
    ),
) {
  const { variant, icon, block, large, className, children, ...rest } = props;
  const cls = classes({ variant, block, large, className });
  const inner = (
    <>
      {icon && <Icon name={icon} className="text-[18px]" />}
      <span>{children}</span>
    </>
  );
  if ("href" in rest && rest.href !== undefined && "download" in rest && rest.download) {
    return (
      <a href={rest.href} download className={cls}>
        {inner}
      </a>
    );
  }
  if ("href" in rest && rest.href !== undefined) {
    return (
      <Link href={rest.href} className={cls}>
        {inner}
      </Link>
    );
  }
  const { type = "button", ...buttonProps } = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={cls} {...buttonProps}>
      {inner}
    </button>
  );
}
