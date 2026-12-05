import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { LeafMark } from "@/components/ui/LeafMark";

type Props = {
  /** Shows a back arrow instead of the LEAF mark (task screens like the rating form). */
  back?: { href: string; label?: string };
  /** Title next to the mark or back arrow. Defaults to "LEAF". */
  title?: string;
  /** Right-hand actions (icon buttons). */
  actions?: React.ReactNode;
};

/** Sticky 64px top bar from my_forms/code.html. */
export function AppBar({ back, title = "LEAF", actions }: Props) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-outline-variant/50 bg-surface px-page-margin">
      <div className="flex min-w-0 items-center gap-gutter-sm">
        {back ? (
          <Link
            href={back.href}
            aria-label={back.label ?? "Back"}
            className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high"
          >
            <Icon name="arrow_back" />
          </Link>
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary-container text-on-primary-container">
            <LeafMark className="h-5 w-5" />
          </div>
        )}
        <span className="truncate font-title text-title-lg text-on-surface">{title}</span>
      </div>
      {actions && <div className="flex items-center gap-gutter-xs">{actions}</div>}
    </header>
  );
}

/** 40px round icon button used in the app bar. */
export function AppBarIconButton({
  icon,
  label,
  href,
  dot,
}: {
  icon: React.ComponentProps<typeof Icon>["name"];
  label: string;
  href?: string;
  dot?: boolean;
}) {
  const cls =
    "relative inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high";
  const inner = (
    <>
      <Icon name={icon} />
      {dot && <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-error" />}
    </>
  );
  return href ? (
    <Link href={href} aria-label={label} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" aria-label={label} className={cls}>
      {inner}
    </button>
  );
}
