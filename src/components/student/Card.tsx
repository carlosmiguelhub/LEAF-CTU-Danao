import { cx } from "@/components/ui/cx";

/** Elevated card: surface-container-low with an outline-variant hairline (card-elevated / card-action). */
export function Card({
  as: Tag = "article",
  className,
  children,
}: {
  as?: "article" | "section" | "div";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag
      className={cx(
        "flex flex-col gap-gutter-sm rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
