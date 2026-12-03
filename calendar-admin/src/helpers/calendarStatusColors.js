import clsx from "clsx";

export const calendarStatuses = [
  {
    value: "XAC_NHAN",
    label: "Đã xác nhận",
    color: "#3699FF",
    bg: "#E1F0FF",
  },
  {
    value: "XAC_NHAN_TU_DONG",
    label: "Đặt lịch dự kiến",
    color: "#17C653",
    bg: "#E4FFED",
  },
  {
    value: "CHUA_XAC_NHAN",
    label: "Chưa xác nhận",
    color: "#FFA800",
    bg: "#FFF4DE",
  },
  {
    value: "KHACH_KHONG_DEN",
    label: "Khách không đến",
    color: "#F64E60",
    bg: "#FFE2E5",
  },
  {
    value: "TU_CHOI",
    label: "Khách hủy lịch",
    color: "#F64E60",
    bg: "#FFE2E5",
  },
  {
    value: "KHACH_DEN",
    label: "Khách có đến",
    color: "#8950FC",
    bg: "#EEE5FF",
  },
  {
    value: "DANG_THUC_HIEN",
    label: "Đang thực hiện",
    color: "#1bc5bd",
    bg: "#C9F7F5",
  },
  {
    value: "THUC_HIEN_XONG",
    label: "Thực hiện xong",
    color: "#92929e",
    bg: "#EBEDF3",
  },
];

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

function getCalendarStatusKey(status, description) {
  return status === "XAC_NHAN" && isTentativeCalendarBooking(description)
    ? "XAC_NHAN_TU_DONG"
    : serviceStatuses[status] || status;
}

export function getCalendarStatusColor(statusColors, status, description) {
  const color = statusColors?.[getCalendarStatusKey(status, description)];
  return isCalendarStatusColor(color) ? color : undefined;
}

export function getBookingTitleColor(statusColors, status, description) {
  const color = getCalendarStatusColor(statusColors, status, description);
  return color && getCalendarStatusTextColor(getCalendarColorChannels(color));
}

function getFirstTagColor(tagColors, description) {
  if (!tagColors || typeof description !== "string") return undefined;

  const tag = description.match(/^[ \t]*Tags:[ \t]*([^,\r\n]*)/im)?.[1].trim();
  const color = tag && tagColors[tag];
  return isCalendarStatusColor(color) ? color : undefined;
}

export function applyCalendarEventColors(event, statusColors, tagColors) {
  if (
    event.display === "background" ||
    event.display === "inverse-background" ||
    event.display === "none"
  ) {
    return event;
  }

  const status = event.os?.Status ?? event.Status;
  const description = event.os ? event.os.Desc : event.Desc;
  const tagColor = getFirstTagColor(tagColors, event.os?.Desc ?? event.Desc);
  const statusColor =
    status && getCalendarStatusColor(statusColors, status, description);
  const color = tagColor || statusColor;
  if (!color) return event;

  const classes = clsx(event.className, event.classNames)
    .split(/\s+/)
    .filter(Boolean);
  const statusDefinition =
    tagColor &&
    calendarStatuses.find(
      ({ value }) => value === getCalendarStatusKey(status, description),
    );
  const statusIndicator = statusDefinition && {
    label: statusDefinition.label,
    color: statusColor || statusDefinition.color,
  };

  return {
    ...event,
    className: undefined,
    classNames: [
      ...classes.filter((name) => !name.startsWith("fc-event-solid-")),
      "calendar-status-event",
      ...(statusIndicator ? ["calendar-tag-status-event"] : []),
    ],
    ...(statusIndicator && { statusIndicator }),
    // The month view renders per-event backgrounds in block mode.
    display: !event.display || event.display === "auto" ? "block" : event.display,
    backgroundColor: color,
    borderColor: statusIndicator?.color || color,
    textColor: getCalendarContrastingColor(getCalendarColorChannels(color)),
  };
}

export function appendCalendarStatusIndicator(content, statusIndicator, tagColor) {
  if (!statusIndicator) return;

  content.title = statusIndicator.label;
  const stripe = document.createElement("span");
  stripe.className = "calendar-status-indicator";
  stripe.style.backgroundColor = tagColor;
  stripe.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.className = "sr-only";
  label.textContent = `Trạng thái: ${statusIndicator.label}`;
  content.append(stripe, label);
}
