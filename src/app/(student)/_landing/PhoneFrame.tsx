/** A phone holding a sample screen: one picture to screen readers (`label`), nothing in it can be focused or tapped. */
export function PhoneFrame({
  label,
  caption,
  children,
}: {
  label: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="flex flex-col items-center gap-gutter-md rounded-xl bg-primary-container px-gutter-lg py-gutter-xl">
      <div
        role="img"
        aria-label={label}
        className="w-full max-w-80 overflow-hidden rounded-xl border-4 border-on-primary-container/80 bg-surface"
      >
        <div aria-hidden="true">{children}</div>
      </div>
      <figcaption className="text-center font-body text-body-sm text-on-primary-container">{caption}</figcaption>
    </figure>
  );
}
