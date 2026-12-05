import { cx } from "@/components/ui/cx";

/** The 390px phone column every student screen sits in. `withNav` leaves room for the bottom bar. */
export function StudentFrame({
  children,
  withNav,
  className,
}: {
  children: React.ReactNode;
  withNav?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx("mx-auto flex min-h-dvh w-full max-w-[390px] flex-col bg-surface", withNav && "pb-24", className)}
    >
      {children}
    </div>
  );
}
