/**
 * Every Material Symbols icon LEAF uses. The font request is subset to exactly these names, so a phone on
 * mobile data downloads a few KB instead of the whole icon font. Add a name here before using it.
 */
export const ICON_NAMES = [
  "add", "analytics", "arrow_back", "arrow_forward", "assignment", "assignment_turned_in", "badge", "bookmark",
  "calendar_month", "calendar_today", "chat", "check", "check_circle", "chevron_left", "chevron_right", "close",
  "cloud_done", "cloud_off", "cloud_upload", "dashboard", "delete", "description", "donut_large", "download", "edit",
  "error", "filter_list", "folder_shared", "gavel", "help", "history", "info", "install_mobile", "key", "lock",
  "lock_reset", "logout", "mail", "more_vert", "notifications", "password", "person", "person_add",
  "picture_as_pdf", "pin", "progress_activity", "qr_code_scanner", "refresh", "report_problem", "school", "search",
  "send", "settings", "shield", "smartphone", "tune", "upload_file", "verified_user", "visibility",
  "visibility_off", "warning",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** Google Fonts wants icon_names sorted alphabetically. */
export const iconFontHref = () =>
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0" +
  `&icon_names=${[...ICON_NAMES].sort().join(",")}&display=block`;
