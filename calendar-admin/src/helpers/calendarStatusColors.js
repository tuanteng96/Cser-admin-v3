import clsx from "clsx";

export const hexColorPattern = "#[0-9a-fA-F]{6}";
const hexColor = new RegExp(`^${hexColorPattern}$`);

export const isCalendarStatusColor = (color) =>
  typeof color === "string" && hexColor.test(color);

export function getCalendarColorChannels(color) {
  return color
    .slice(1)
    .match(/../g)
    .map((hex) => parseInt(hex, 16));
}

export function getCalendarContrastingColor(channels) {
  const [red, green, blue] = channels.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  return luminance > 0.179 ? "#000" : "#fff";
}

export function getCalendarStatusTextColor(channels) {
  const text = channels.map((value) => Math.round(value * 0.42));
  return `rgb(${text.join(", ")})`;
}

export const isTentativeCalendarBooking = (description) =>
  typeof description === "string" &&
  description.toUpperCase().includes("TỰ ĐỘNG ĐẶT LỊCH");

const serviceStatuses = {
  doing: "DANG_THUC_HIEN",
  done: "THUC_HIEN_XONG",
};

export function getCalendarStatusColor(statusColors, status, description) {
  const statusKey =
    status === "XAC_NHAN" && isTentativeCalendarBooking(description)
      ? "XAC_NHAN_TU_DONG"
      : serviceStatuses[status] || status;
  const color = statusColors?.[statusKey];
  return isCalendarStatusColor(color) ? color : undefined;
}

export function getBookingTitleColor(statusColors, status, description) {
  const color = getCalendarStatusColor(statusColors, status, description);
  return color && getCalendarStatusTextColor(getCalendarColorChannels(color));
}

export function applyCalendarEventColors(event, statusColors) {
  const status = event.os?.Status ?? event.Status;
  if (
    !statusColors ||
    !status ||
    event.display === "background" ||
    event.display === "inverse-background" ||
    event.display === "none"
  ) {
    return event;
  }

  const color = getCalendarStatusColor(
    statusColors,
    status,
    event.os ? event.os.Desc : event.Desc,
  );
  if (!color) return event;

  const classes = clsx(event.className, event.classNames)
    .split(/\s+/)
    .filter(Boolean);

  return {
    ...event,
    className: undefined,
    classNames: [
      ...classes.filter((name) => !name.startsWith("fc-event-solid-")),
      "calendar-status-event",
    ],
    // The month view renders per-event backgrounds in block mode.
    display: !event.display || event.display === "auto" ? "block" : event.display,
    backgroundColor: color,
    borderColor: color,
    textColor: getCalendarContrastingColor(getCalendarColorChannels(color)),
  };
}
