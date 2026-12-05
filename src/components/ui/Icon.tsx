import type { IconName } from "./icon-names";

type Props = {
  name: IconName;
  /** Solid style, used for the active bottom-nav item. */
  filled?: boolean;
  className?: string;
  /** Leave unset for decorative icons; set it when the icon is the only label. */
  label?: string;
};

export function Icon({ name, filled, className, label }: Props) {
  return (
    <span
      className={`material-symbols-outlined ${className ?? ""}`}
      data-filled={filled ? "true" : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name}
    </span>
  );
}
