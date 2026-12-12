import moment from "moment";
import toBedIntervals, { normalizeBookedRooms } from "./toBedIntervals";
import getOsExtraRooms from "./getOsExtraRooms";
import { getCalendarBufferAfterMinutes } from "./getCalendarBufferAfterMinutes";
import {
  isNolaDetailedBooking,
  splitNolaBookingsForChecks,
} from "./getNolaBookingStages";
import CalendarCrud from "../App/modules/Calendar/_redux/CalendarCrud";
import {
  getAvailableStaffByService,
  staffIDs,
} from "./bookingStaffAvailability";

const normalizeRels = (rels) => {
  if (!rels) return [];

  const values = Array.isArray(rels) ? rels : String(rels).split(",");

  return [
    ...new Set(
      values
        .map((item) => String(item?.value ?? item?.Title ?? item).trim())
        .filter(Boolean),
    ),
  ];
};

const getRoomLabel = (room) => {
  if (!room) return "";

  if (typeof room === "string") {
    return room.trim();
  }

  return String(room.label ?? room.Title ?? room.value ?? "").trim();
};

const roomMatchesBedType = (room, title) => {
  const bedType = String(title).trim();
  return (
    room === bedType || room.match(/^\[([^\]]+)\]/)?.[1].trim() === bedType
  );
};

/**
 * Chống chèn HTML từ dữ liệu động.
 */
const escapeHtml = (value) => {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

/**
 * Nội dung cần chú ý:
 * - Có dấu ngoặc kép
 * - Màu đỏ
 * - Font medium
 */
const highlight = (value) => {
  return (
    `<span class="text-red-500 font-medium">` +
    `"${escapeHtml(value)}"` +
    `</span>`
  );
};

const getRootServiceID = (rootIdS) => {
  if (!rootIdS) return null;

  if (typeof rootIdS === "number" || typeof rootIdS === "string") {
    return rootIdS ? Number(rootIdS) : null;
  }

  return rootIdS.value ?? rootIdS.ID ?? rootIdS.id ?? null;
};

const enrichClient = (client, rootsMinutes = []) => {
  const serviceID = getRootServiceID(client?.RootIdS);

  const root = rootsMinutes.find(
    (item) => Number(item.ID) === Number(serviceID),
  );

  let rootIdS = client?.RootIdS;

  if (rootIdS && (typeof rootIdS === "number" || typeof rootIdS === "string")) {
    rootIdS = {
      ID: serviceID,
      value: serviceID,
    };
  }

  const rels = root?.Rels ?? rootIdS?.Rels ?? "";

  const normalizedRels = normalizeRels(rels);

  return {
    ...client,

    RootIdS: rootIdS
      ? {
          ...rootIdS,

          ID: root?.ID ?? rootIdS.ID ?? serviceID,

          value: root?.ID ?? rootIdS.value ?? serviceID,

          Rels: normalizedRels.join(","),

          BedTypes: normalizedRels,

          ServiceMinutes:
            Number(root?.ServiceMinutes) ||
            Number(rootIdS.ServiceMinutes) ||
            Number(
              window?.top?.GlobalConfig?.Admin?.calendar_RootMinutes_default,
            ) ||
            60,
        }
      : null,
  };
};

const enrichExistingBookings = (bookings = [], rootsMinutes = []) => {
  return bookings.map((booking) => ({
    ...booking,

    InfoMore: {
      ...booking.InfoMore,

      Clients: Array.isArray(booking?.InfoMore?.Clients)
        ? booking.InfoMore.Clients.map((client) =>
            enrichClient(
              {
                ...client,
                UserServiceIDs:
                  client.UserServiceIDs ??
                  (booking.InfoMore.Clients.length === 1
                    ? booking.UserServiceIDs ?? booking.UserServices
                    : null),
              },
              rootsMinutes,
            ),
          )
        : [],
    },
  }));
};

const normalizeCurrentBooking = (booking, rootsMinutes = []) => {
  const multipleMembers = Array.isArray(booking?.MultipleMembers)
    ? booking.MultipleMembers
    : [];

  return {
    ...booking,

    InfoMore: {
      ...(booking.InfoMore || {}),

      Clients: multipleMembers.map((member, position) =>
        enrichClient(
          {
            ...member,

            Index: member.Index ?? position,
            StaffRowIndex: position,
          },
          rootsMinutes,
        ),
      ),
    },
  };
};

const splitBookingByClients = (bookings, roots, bufferAfterMinutes) => {
  if (isNolaDetailedBooking()) {
    return splitNolaBookingsForChecks(bookings, roots, bufferAfterMinutes);
  }
  return bookings.flatMap((booking) => {
    const clients = booking?.InfoMore?.Clients;

    if (!Array.isArray(clients) || clients.length <= 1) {
      return [booking];
    }

    const minutesByIndex = {};

    return clients.map((client) => {
      const index = client.Index ?? 0;

      const addedMinutes = minutesByIndex[index] || 0;

      const serviceMinutes = Number(client?.RootIdS?.ServiceMinutes || 0);

      const newBooking = {
        ...booking,

        BookDate: moment(booking.BookDate)
          .add(addedMinutes, "minutes")
          .format("YYYY-MM-DDTHH:mm:ss"),

        InfoMore: {
          ...booking.InfoMore,
          Clients: [client],
        },
      };

      minutesByIndex[index] = addedMinutes + serviceMinutes;

      return newBooking;
    });
  });
};

const bookingToIntervals = (
  bookings = [],
  source = "EXISTING",
  bufferAfterMinutes = 0,
) => {
  return bookings
    .map((booking) => {
      const client = booking?.InfoMore?.Clients?.[0];

      const serviceMinutes = Number(client?.RootIdS?.ServiceMinutes || 0);

      if (!client || !booking.BookDate || serviceMinutes <= 0) {
        return null;
      }

      const start = moment(booking.BookDate);

      const end = start
        .clone()
        .add(serviceMinutes, "minutes")
        .add(booking.bufferAfterMinutes ?? bufferAfterMinutes, "minutes");

      const rels = normalizeRels(client?.RootIdS?.Rels);

      const selectedRoom = getRoomLabel(client?.Room);

      /*
       * Có Room thì luôn kiểm tra giường,
       * kể cả khi Rels rỗng.
       */
      const room =
        selectedRoom ||
        (source === "EXISTING" && rels.length === 1 ? rels[0] : "");

      return {
        ID: booking.ID ?? booking.BookID ?? booking.BookingID,

        source,
        booking,
        client,

        Index: client.Index ?? 0,

        Rels: rels,
        Room: room,

        ServiceMinutes: serviceMinutes,

        start,
        end,

        BookDate: start.format("YYYY-MM-DDTHH:mm:ss"),

        BookEnd: end.format("YYYY-MM-DDTHH:mm:ss"),
      };
    })
    .filter(Boolean);
};

const getResourceAvailability = ({
  existingIntervals = [],
  currentIntervals = [],
  windowIntervals = currentIntervals,
  totalAvailable = 0,
}) => {
  const eventsByTime = new Map();

  const createEvent = (time) => {
    if (!eventsByTime.has(time)) {
      eventsByTime.set(time, {
        existing: 0,
        current: 0,
        window: 0,
      });
    }

    return eventsByTime.get(time);
  };

  existingIntervals.forEach((interval) => {
    const startTime = interval.start.valueOf();

    const endTime = interval.end.valueOf();

    createEvent(startTime).existing += 1;

    createEvent(endTime).existing -= 1;
  });

  currentIntervals.forEach((interval) => {
    const startTime = interval.start.valueOf();

    const endTime = interval.end.valueOf();

    createEvent(startTime).current += 1;

    createEvent(endTime).current -= 1;
  });

  windowIntervals.forEach((interval) => {
    const startTime = interval.start.valueOf();

    const endTime = interval.end.valueOf();

    createEvent(startTime).window += 1;

    createEvent(endTime).window -= 1;
  });

  const times = [...eventsByTime.keys()].sort((a, b) => a - b);

  let existingActive = 0;
  let currentActive = 0;
  let windowActive = 0;

  let result = {
    total: totalAvailable,
    existingUsed: 0,
    currentRequired: 0,
    totalUsed: 0,

    freeBeforeBooking: totalAvailable,

    availableAfterBooking: totalAvailable,

    missing: 0,
    at: null,
  };

  times.forEach((time, index) => {
    const event = eventsByTime.get(time);

    /*
     * Lịch kết thúc 10:00 và lịch bắt đầu
     * 10:00 không bị tính là chồng nhau.
     */
    existingActive += event.existing;

    currentActive += event.current;

    windowActive += event.window;

    const nextTime = times[index + 1];

    if (windowActive <= 0 || nextTime === undefined || nextTime <= time) {
      return;
    }

    const freeBeforeBooking = Math.max(totalAvailable - existingActive, 0);

    const totalUsed = existingActive + currentActive;

    const availableAfterBooking = Math.max(totalAvailable - totalUsed, 0);

    const missing = Math.max(currentActive - freeBeforeBooking, 0);

    const shouldReplace =
      result.at === null ||
      missing > result.missing ||
      (missing === result.missing &&
        availableAfterBooking < result.availableAfterBooking);

    if (shouldReplace) {
      result = {
        total: totalAvailable,

        existingUsed: existingActive,

        currentRequired: currentActive,

        totalUsed,
        freeBeforeBooking,
        availableAfterBooking,
        missing,

        at: moment(time).format("HH:mm DD-MM-YYYY"),
      };
    }
  });

  return result;
};

const validateResources = ({
  existingBookings = [],
  currentBooking,
  stock,
  usersOnline = [],
  userTasks = [],
  staffAvailability = [],
  bufferAfterMinutes = 0,
  roots = [],
}) => {
  const currentBookings = splitBookingByClients(
    [currentBooking],
    roots,
    bufferAfterMinutes,
  );

  const existingIntervals = bookingToIntervals(
    existingBookings,
    "EXISTING",
    bufferAfterMinutes,
  );

  const currentIntervals = bookingToIntervals(
    currentBookings,
    "CURRENT",
    bufferAfterMinutes,
  );

  // Danh sách riêng cho giường (gồm cả ExtraRooms). Nhân viên vẫn tính theo
  // existingIntervals/currentIntervals.
  const existingBeds = toBedIntervals(existingIntervals, getRoomLabel, existingBookings);
  const currentBeds = toBedIntervals(currentIntervals, getRoomLabel);

  const stockBedTypes = stock?.BedTypes || [];

  const userAvailable = Math.max(usersOnline.length - userTasks.length, 0);

  const emptyResult = {
    Beds: stockBedTypes.map((bed) => {
      const qty = Number(bed.Qty || 0);

      return {
        Title: bed.Title,
        Qty: qty,
        Used: 0,
        Required: 0,
        FreeBeforeBooking: qty,
        Available: qty,
        Missing: 0,
        At: null,
      };
    }),

    Staff: {
      Qty: usersOnline.length,
      Used: userTasks.length,
      Required: 0,

      FreeBeforeBooking: userAvailable,

      Available: userAvailable,

      Missing: 0,
      At: null,
    },
  };

  if (currentIntervals.length === 0) {
    const message =
      "Booking chưa có dịch vụ hoặc dịch vụ chưa được cấu hình thời gian.";

    return {
      valid: false,
      message,
      messageText: message,
      messages: [message],

      errors: [
        {
          type: "SERVICE",
          message,
          messageText: message,
        },
      ],

      result: emptyResult,

      details: {
        type: "MULTIPLE_ERRORS",

        errors: [
          {
            type: "SERVICE",
            message,
            messageText: message,
          },
        ],
      },
    };
  }

  const missingRoomIntervals = currentIntervals.filter(
    (interval) => interval.Rels.length > 0 && !interval.Room,
  );

  const invalidServiceRooms = currentBeds.filter(
    (interval) =>
      interval.Room &&
      interval.Rels.length > 0 &&
      !interval.Rels.some((title) => roomMatchesBedType(interval.Room, title)),
  );

  const invalidBedTypes = currentBeds.filter(
    (interval) =>
      interval.Room &&
      !stockBedTypes.some((bed) =>
        roomMatchesBedType(interval.Room, bed.Title),
      ),
  );

  let staffResult = getResourceAvailability({
    // userTasks đã được trừ để tính số nhân viên rảnh.
    currentIntervals,

    totalAvailable: userAvailable,
  });

  if (
    window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet &&
    staffAvailability.length
  ) {
    const worst = staffAvailability.reduce((first, row) =>
      row.Missing > first.Missing ? row : first,
    );
    staffResult = {
      currentRequired: worst.Required,
      freeBeforeBooking: worst.Available,
      availableAfterBooking: Math.max(worst.Available - worst.Required, 0),
      missing: worst.Missing,
      at: moment(worst.From).format("HH:mm DD-MM-YYYY"),
    };
  }

  const bedsResult = stockBedTypes.map((bedType) => {
    const title = bedType.Title;

    const qty = Number(bedType.Qty || 0);

    const existingBedIntervals = existingBeds.filter((interval) =>
      roomMatchesBedType(interval.Room, title),
    );

    const currentBedIntervals = currentBeds.filter((interval) =>
      roomMatchesBedType(interval.Room, title),
    );

    const usage = getResourceAvailability({
      existingIntervals: existingBedIntervals,

      currentIntervals: currentBedIntervals,

      windowIntervals: currentIntervals,

      totalAvailable: qty,
    });

    return {
      Title: title,
      Qty: qty,

      Used: usage.existingUsed,

      Required: usage.currentRequired,

      FreeBeforeBooking: usage.freeBeforeBooking,

      Available: usage.availableAfterBooking,

      Missing: usage.missing,

      At: usage.at,
    };
  });

  const result = {
    Beds: bedsResult,

    Staff: {
      Qty: usersOnline.length,

      Used: userTasks.length,

      Required: staffResult.currentRequired,

      FreeBeforeBooking: staffResult.freeBeforeBooking,

      Available: staffResult.availableAfterBooking,

      Missing: staffResult.missing,

      At: staffResult.at,
    },
  };

  /*
   * Gom tất cả lỗi vào đây.
   */
  const errors = [];

  if (window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet === true) {
    const getRoomID = (interval) => {
      const room = interval.client?.Room;
      return room?.value ?? room?.ID ?? room?.id;
    };
    const sameRoom = (first, second) => {
      const firstID = getRoomID(first);
      const secondID = getRoomID(second);
      if (firstID != null && secondID != null) {
        return String(firstID) === String(secondID);
      }
      // Tên loại giường chỉ dùng để đếm sức chứa, không đại diện một giường cụ thể.
      return (
        Boolean(first.Room) &&
        first.Room === second.Room &&
        !stockBedTypes.some((bed) => String(bed.Title).trim() === first.Room)
      );
    };
    const conflicts = currentBeds.flatMap((interval, index) =>
      [...existingBeds, ...currentBeds.slice(0, index)]
        .filter(
          (other) =>
            sameRoom(interval, other) &&
            interval.start.isBefore(other.end) &&
            other.start.isBefore(interval.end),
        )
        .map((other) => ({
          Index: interval.Index,
          Room: interval.Room,
          BookingID: other.ID,
          From: moment.max(interval.start, other.start).valueOf(),
          To: other.end.valueOf(),
        })),
    );
    const rooms = new Map();
    conflicts.forEach((item) => {
      const previous = rooms.get(item.Room);
      rooms.set(
        item.Room,
        previous
          ? {
              ...item,
              From: Math.min(previous.From, item.From),
              To: Math.max(previous.To, item.To),
            }
          : item,
      );
    });
    const items = Array.from(rooms.values(), (item) => ({
      ...item,
      From: moment(item.From).format("HH:mm DD-MM-YYYY"),
      To: moment(item.To).format("HH:mm DD-MM-YYYY"),
    }));
    if (items.length > 0) {
      errors.push({
        type: "ROOM_OCCUPIED",
        message: items
          .map(
            (item) =>
              `Giường ${highlight(item.Room)} đang được sử dụng từ ${highlight(
                item.From,
              )} đến ${highlight(item.To)}.`,
          )
          .join("<br />"),
        messageText: items
          .map(
            (item) =>
              `Giường "${item.Room}" đang được sử dụng từ ${item.From} đến ${item.To}.`,
          )
          .join(" "),
        items,
      });
    }
    const getStaffs = (interval) => {
      const value = interval.client?.UserServiceIDs;
      const options = Array.isArray(value)
        ? value
        : value == null
        ? []
        : typeof value === "object"
        ? [value]
        : String(value).split(",");
      return options
        .filter((option) => option != null)
        .map((option) => ({
          ID: String(
            option?.value ??
              option?.ID ??
              option?.id ??
              (typeof option === "object" ? "" : option),
          ).trim(),
          Name: option?.label || option?.FullName || option?.text,
        }))
        .filter((staff) => staff.ID && staff.ID !== "0");
    };
    const staffConflicts = new Map();
    currentIntervals.forEach((interval, index) => {
      const selectedStaffs = getStaffs(interval);
      [...existingIntervals, ...currentIntervals.slice(0, index)]
        .filter(
          (other) =>
            interval.start.isBefore(other.end) &&
            other.start.isBefore(interval.end),
        )
        .forEach((other) => {
          const busyStaffs = getStaffs(other);
          selectedStaffs.forEach((staff) => {
            const busy = busyStaffs.find((item) => item.ID === staff.ID);
            if (!busy) return;
            const previous = staffConflicts.get(staff.ID);
            const from = moment.max(interval.start, other.start).valueOf();
            const to = other.end.valueOf();
            staffConflicts.set(staff.ID, {
              UserID: staff.ID,
              Name: staff.Name || busy.Name || `#${staff.ID}`,
              From: previous ? Math.min(previous.From, from) : from,
              To: previous ? Math.max(previous.To, to) : to,
            });
          });
        });
    });
    if (staffConflicts.size > 0) {
      const items = Array.from(staffConflicts.values(), (item) => ({
        ...item,
        From: moment(item.From).format("HH:mm DD-MM-YYYY"),
        To: moment(item.To).format("HH:mm DD-MM-YYYY"),
      }));
      errors.push({
        type: "STAFF_OCCUPIED",
        message: items
          .map(
            (item) =>
              `Nhân viên ${highlight(
                item.Name,
              )} đang thực hiện dịch vụ từ ${highlight(
                item.From,
              )} đến ${highlight(item.To)}.`,
          )
          .join("<br />"),
        messageText: items
          .map(
            (item) =>
              `Nhân viên "${item.Name}" đang thực hiện dịch vụ từ ${item.From} đến ${item.To}.`,
          )
          .join(" "),
        items,
      });
    }
  }

  if (
    window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet &&
    !errors.some((error) => error.type === "STAFF_OCCUPIED")
  ) {
    const unavailable = staffAvailability.flatMap((row) => {
      const interval = currentIntervals.find(
        (item) => item.client.StaffRowIndex === row.RowIndex,
      );
      return staffIDs(interval?.client.UserServiceIDs)
        .filter((id) => !row.AvailableIDs.includes(id))
        .map((UserID) => ({
          UserID,
          RowIndex: row.RowIndex,
          From: row.From,
          To: row.To,
        }));
    });
    if (unavailable.length) {
      const message =
        "Nhân viên đã chọn không hợp lệ trong toàn bộ thời gian dịch vụ.";
      errors.push({
        type: "STAFF_UNAVAILABLE",
        message,
        messageText: message,
        items: unavailable,
      });
    }
  }

  /*
   * Dịch vụ có Rels nhưng chưa chọn Room.
   */
  if (missingRoomIntervals.length > 0) {
    const items = missingRoomIntervals.map((interval) => ({
      Index: interval.Index,

      ServiceID: getRootServiceID(interval.client?.RootIdS),

      ServiceName: interval.client?.RootIdS?.label || "Dịch vụ đã chọn",

      AllowedRooms: interval.Rels,
    }));

    errors.push({
      type: "ROOM_REQUIRED",

      message: items
        .map(
          (item) =>
            `Dịch vụ ${highlight(item.ServiceName)} chưa chọn loại giường.`,
        )
        .join("<br />"),

      messageText: items
        .map((item) => `Dịch vụ "${item.ServiceName}" chưa chọn loại giường.`)
        .join(" "),

      items,
    });
  }

  /*
   * Room không thuộc Rels của dịch vụ.
   */
  if (invalidServiceRooms.length > 0) {
    const items = invalidServiceRooms.map((interval) => ({
      Index: interval.Index,

      ServiceID: getRootServiceID(interval.client?.RootIdS),

      ServiceName: interval.client?.RootIdS?.label || "Dịch vụ đã chọn",

      Room: interval.Room,

      AllowedRooms: interval.Rels,
    }));

    errors.push({
      type: "ROOM_NOT_ALLOWED",

      message: items
        .map(
          (item) =>
            `Dịch vụ ${highlight(
              item.ServiceName,
            )} không được cài đặt với loại giường ${highlight(item.Room)}.`,
        )
        .join("<br />"),

      messageText: items
        .map(
          (item) =>
            `Dịch vụ "${item.ServiceName}" ` +
            `không được cài đặt với loại giường "${item.Room}".`,
        )
        .join(" "),

      items,
    });
  }

  /*
   * Room không có trong cấu hình cơ sở.
   */
  if (invalidBedTypes.length > 0) {
    const items = invalidBedTypes.map((interval) => ({
      Index: interval.Index,

      ServiceID: getRootServiceID(interval.client?.RootIdS),

      ServiceName: interval.client?.RootIdS?.label || "Dịch vụ đã chọn",

      Room: interval.Room,
    }));

    errors.push({
      type: "BED_NOT_CONFIGURED",

      message: items
        .map(
          (item) =>
            `Loại giường ${highlight(item.Room)} của dịch vụ ` +
            `${highlight(item.ServiceName)} chưa được cấu hình tại cơ sở.`,
        )
        .join("<br />"),

      messageText: items
        .map(
          (item) =>
            `Loại giường "${item.Room}" của dịch vụ ` +
            `"${item.ServiceName}" chưa được cấu hình tại cơ sở.`,
        )
        .join(" "),

      items,
    });
  }

  /*
   * Không đủ nhân viên.
   */
  if (
    staffResult.missing > 0 &&
    !errors.some((error) => error.type === "STAFF_OCCUPIED")
  ) {
    const staffMessage =
      usersOnline.length === 0
        ? `Không thể nhận lịch vào lúc ${highlight(
            staffResult.at,
          )} vì hiện không có nhân viên nào có thể nhận ca, ` +
          `thiếu ${highlight(`${staffResult.missing} nhân viên`)}.`
        : staffResult.freeBeforeBooking === 0
        ? `Không thể nhận lịch vào lúc ${highlight(staffResult.at)}. ` +
          `Tất cả nhân viên hiện tại đều đã có lịch thực hiện, ` +
          `thiếu ${highlight(`${staffResult.missing} nhân viên`)}.`
        : `Không đủ nhân viên vào lúc ${highlight(staffResult.at)}. ` +
          `Lịch mới cần ${highlight(
            `${staffResult.currentRequired} nhân viên`,
          )} nhưng chỉ còn ${highlight(
            `${staffResult.freeBeforeBooking} nhân viên rảnh`,
          )}, thiếu ${highlight(`${staffResult.missing} nhân viên`)}.`;

    const staffMessageText =
      usersOnline.length === 0
        ? `Không thể nhận lịch vào lúc "${staffResult.at}" vì hiện không có nhân viên nào có thể nhận ca, ` +
          `thiếu "${staffResult.missing} nhân viên".`
        : staffResult.freeBeforeBooking === 0
        ? `Không thể nhận lịch vào lúc "${staffResult.at}". ` +
          `Tất cả nhân viên hiện tại đều đã có lịch thực hiện, ` +
          `thiếu "${staffResult.missing} nhân viên".`
        : `Không đủ nhân viên vào lúc "${staffResult.at}". ` +
          `Lịch mới cần "${staffResult.currentRequired} nhân viên" nhưng ` +
          `chỉ còn "${staffResult.freeBeforeBooking} nhân viên rảnh", ` +
          `thiếu "${staffResult.missing} nhân viên".`;

    errors.push({
      type: "STAFF",
      message: staffMessage,
      messageText: staffMessageText,

      at: staffResult.at,

      online: usersOnline.length,

      busy: userTasks.length,

      required: staffResult.currentRequired,

      free: staffResult.freeBeforeBooking,

      missing: staffResult.missing,
    });
  }

  /*
   * Tổng hợp tất cả loại giường bị thiếu.
   */
  const occupiedRooms =
    errors.find((error) => error.type === "ROOM_OCCUPIED")?.items || [];
  const unavailableBeds = bedsResult.filter(
    (bed) =>
      bed.Missing > 0 &&
      !occupiedRooms.some((item) => roomMatchesBedType(item.Room, bed.Title)),
  );

  unavailableBeds.forEach((unavailableBed) => {
    const bedMessage =
      unavailableBed.FreeBeforeBooking === 0
        ? `Không thể nhận lịch vào lúc ${highlight(unavailableBed.At)}. ` +
          `Tất cả ${highlight(
            unavailableBed.Title.toLowerCase(),
          )} hiện tại đều đã có lịch sử dụng, ` +
          `thiếu ${highlight(`${unavailableBed.Missing} giường`)}.`
        : `Không đủ ${highlight(
            unavailableBed.Title.toLowerCase(),
          )} vào lúc ${highlight(unavailableBed.At)}. ` +
          `Lịch mới cần ${highlight(
            `${unavailableBed.Required} giường`,
          )} nhưng chỉ còn ${highlight(
            `${unavailableBed.FreeBeforeBooking} giường trống`,
          )}, thiếu ${highlight(`${unavailableBed.Missing} giường`)}.`;

    const bedMessageText =
      unavailableBed.FreeBeforeBooking === 0
        ? `Không thể nhận lịch vào lúc "${unavailableBed.At}". ` +
          `Tất cả "${unavailableBed.Title.toLowerCase()}" hiện tại đều đã có lịch sử dụng, ` +
          `thiếu "${unavailableBed.Missing} giường".`
        : `Không đủ "${unavailableBed.Title.toLowerCase()}" vào lúc ` +
          `"${unavailableBed.At}". ` +
          `Lịch mới cần "${unavailableBed.Required} giường" nhưng chỉ còn ` +
          `"${unavailableBed.FreeBeforeBooking} giường trống", ` +
          `thiếu "${unavailableBed.Missing} giường".`;

    errors.push({
      type: "BED",
      message: bedMessage,
      messageText: bedMessageText,

      at: unavailableBed.At,

      bedType: unavailableBed.Title,

      used: unavailableBed.Used,

      required: unavailableBed.Required,

      free: unavailableBed.FreeBeforeBooking,

      available: unavailableBed.Available,

      missing: unavailableBed.Missing,
    });
  });

  /*
   * Chỉ trả lỗi sau khi kiểm tra toàn bộ.
   */
  if (errors.length > 0) {
    const messages = errors.map((error) => error.message);

    return {
      valid: false,

      /*
       * Message dạng HTML.
       */
      message: messages.join("<br />"),

      /*
       * Message dạng text.
       */
      messageText: errors
        .map((error) => error.messageText || error.message)
        .join("\n"),

      messages,
      errors,
      result,

      details: {
        type: "MULTIPLE_ERRORS",

        errors,
      },
    };
  }

  return {
    valid: true,
    message: "",
    messageText: "",
    messages: [],
    errors: [],
    result,
    details: null,
  };
};

const staffBooking = (Booking) => {
  if (Booking.MultipleMembers?.some((member) => member.RootIdS)) return Booking;
  const roots = Array.isArray(Booking.RootIdS)
    ? Booking.RootIdS
    : Booking.RootIdS
    ? [Booking.RootIdS]
    : [];
  return {
    ...Booking,
    MultipleMembers: roots.map((RootIdS) => ({
      Index: 0,
      RootIdS,
      UserServiceIDs: Booking.UserServiceIDs,
    })),
  };
};

export async function loadBookingStaffResources(Booking) {
  const { BookDate, StockID } = Booking;
  if (!StockID || !BookDate || !moment(BookDate).isValid()) {
    throw new Error("Vui lòng chọn cơ sở và thời gian hợp lệ.");
  }
  const detailedBooking = isNolaDetailedBooking();
  const [rootsMinutesData, bufferAfterMinutes] = await Promise.all([
    detailedBooking
      ? CalendarCrud.getRootsMinutes({ getitems: 1 })
      : CalendarCrud.getRootsMinutes(),
    getCalendarBufferAfterMinutes(),
  ]);
  const roots = Array.isArray(rootsMinutesData)
    ? rootsMinutesData
    : rootsMinutesData?.items || [];
  const targets = bookingToIntervals(
    splitBookingByClients(
      [normalizeCurrentBooking(staffBooking(Booking), roots)],
      roots,
      bufferAfterMinutes,
    ),
    "CURRENT",
    bufferAfterMinutes,
  );
  const end = moment.max([
    moment(BookDate),
    ...targets.map((target) => target.end),
  ]);
  const From = moment(BookDate)
    .subtract(1, "day")
    .format("YYYY-MM-DD");
  const To = end.format("YYYY-MM-DD");
  const months = [];
  for (
    const month = moment(From).startOf("month");
    month.isSameOrBefore(end, "month");
    month.add(1, "month")
  ) {
    months.push(month.format("YYYY-MM"));
  }
  const [
    rosterResponse,
    bookingResponse,
    configs,
    holidaysOff,
    workSheetResponse,
  ] = await Promise.all([
    Promise.all(
      months.map((Mon) =>
        CalendarCrud.getRoster({
          pi: 1,
          ps: 500,
          filter: { Status: "", Mon, StockID },
        }),
      ),
    ).then((responses) => ({
      items: responses.flatMap((response) => response?.items || []),
    })),

    CalendarCrud.getBooking({
      From,

      To,

      StockID,

      Status: "XAC_NHAN,DANG_THUC_HIEN,THUC_HIEN_XONG,CHUA_XAC_NHAN",

      isMultipleMembersBook: "0",
    }),

    CalendarCrud.getConfigName("room_nang_Cao"),
    CalendarCrud.getHolidaysOff({
      body: {
        filter: {
          From,
          Status: "",
          StockID: StockID,
          To,
          UserIDs: "",
        },
      },
      StockID,
    }),
    CalendarCrud.getAllWorkSheet({
      From: moment(From).format("DD-MM-YYYY"),
      To: moment(To).format("DD-MM-YYYY"),
      StockID,
      key: "",
      Roles: "service",
    }),
  ]);

  const rosters = rosterResponse?.items || [];

  const workSheets = workSheetResponse?.list || [];

  const books = bookingResponse?.books || [];

  const osList = bookingResponse?.osList || [];

  const usersOff = holidaysOff?.list || [];

  let bedTypesStocks = [];

  if (configs?.data && configs.data.length > 0) {
    const bedTypesJSON =
      configs.data.find((item) => item.Name === "room_nang_Cao") || null;

    const bedTypes = bedTypesJSON?.Value
      ? JSON.parse(bedTypesJSON.Value)
      : null;

    bedTypesStocks = bedTypes?.Stocks || [];
  }

  const RootsMinutes = roots;

  /*
   * Loại booking trùng ID.
   */
  let newBooks = [...new Map(books.map((item) => [item.ID, item])).values()]
    .map((booking) => normalizeBookedRooms(booking, detailedBooking ? 0 : bufferAfterMinutes));

  /*
   * Chuyển osList thành InfoMore.Clients.
   */

  const osBookings = osList.map((item) => ({
    ...item,
    BookDate: item?.os?.BookDate || "",
    InfoMore: {
      ...item.InfoMore,

      Clients: [
        {
          Index: 0,

          UserServiceIDs: item.staffs || [],

          Room: item?.os?.Room || "",

          ExtraRooms: getOsExtraRooms(item?.os),

          RootIdS: item?.os
            ? {
                ...item?.os,

                ID: item?.os?.ProdServiceID2 || item?.os?.ProdServiceID,

                value: item?.os?.ProdServiceID2 || item?.os?.ProdServiceID,
              }
            : null,
        },
      ],
    },
  }));

  newBooks = newBooks.concat(osBookings);

  /*
   * Khi sửa lịch, loại lịch hiện tại
   * khỏi danh sách lịch cũ.
   */
  const currentBookingID = Booking.ID ?? Booking.BookID ?? Booking.BookingID;

  if (currentBookingID) {
    newBooks = newBooks.filter(
      (item) =>
        String(item.ID ?? item.BookID ?? item.BookingID) !==
        String(currentBookingID),
    );
  }

  newBooks = enrichExistingBookings(newBooks, RootsMinutes);
  newBooks = splitBookingByClients(newBooks, RootsMinutes, bufferAfterMinutes);

  const currentBooking = normalizeCurrentBooking(
    staffBooking(Booking),
    RootsMinutes,
  );

  return {
    rosters,
    workSheets,
    usersOff,
    bedTypesStocks,
    RootsMinutes,
    newBooks,
    currentBooking,
    bufferAfterMinutes,
  };
}

export function getBookingStaffAvailability(Booking, resources) {
  const currentBooking = normalizeCurrentBooking(
    staffBooking(Booking),
    resources.RootsMinutes,
  );
  return getAvailableStaffByService({
    ...resources,
    currentIntervals: bookingToIntervals(
      splitBookingByClients(
        [currentBooking],
        resources.RootsMinutes,
        resources.bufferAfterMinutes,
      ),
      "CURRENT",
      resources.bufferAfterMinutes,
    ),
    existingIntervals: bookingToIntervals(
      resources.newBooks,
      "EXISTING",
      resources.bufferAfterMinutes,
    ),
  });
}

export async function validateBooking(params) {
  try {
    const Booking =
      typeof params.Booking === "string"
        ? JSON.parse(params.Booking)
        : params.Booking;

    if (!Booking) {
      const message = "Không tìm thấy thông tin Booking.";

      return {
        valid: false,
        message,
        messageText: message,
        messages: [message],

        errors: [
          {
            type: "BOOKING_REQUIRED",
            message,
            messageText: message,
          },
        ],

        data: params,
      };
    }

    const { BookDate, StockID } = Booking;

    if (!BookDate) {
      const message = "Booking chưa có ngày đặt lịch.";

      return {
        valid: false,
        message,
        messageText: message,
        messages: [message],

        errors: [
          {
            type: "BOOK_DATE_REQUIRED",

            message,
            messageText: message,
          },
        ],

        data: params,
      };
    }

    if (!StockID) {
      const message = "Booking chưa chọn cơ sở.";

      return {
        valid: false,
        message,
        messageText: message,
        messages: [message],

        errors: [
          {
            type: "STOCK_REQUIRED",

            message,
            messageText: message,
          },
        ],

        data: params,
      };
    }

    const resources = await loadBookingStaffResources(Booking);
    
    const {
      rosters,
      bedTypesStocks,
      newBooks,
      currentBooking,
      bufferAfterMinutes,
    } = resources;
    const staffAvailability = getBookingStaffAvailability(Booking, resources);

    const bookingTime = moment(BookDate);

    const userTasks = newBooks
      .filter((item) => {
        const serviceMinutes = Number(
          item?.InfoMore?.Clients?.[0]?.RootIdS?.ServiceMinutes || 0,
        );

        return (
          item.BookDate && moment(item.BookDate).isValid() && serviceMinutes > 0
        );
      })
      .map((item) => ({
        ...item,
        BookDateEnd: moment(item.BookDate)
          .add(
            Number(item.InfoMore.Clients[0].RootIdS.ServiceMinutes),
            "minutes",
          )
          .add(item.bufferAfterMinutes ?? bufferAfterMinutes, "minutes")
          .format("YYYY-MM-DDTHH:mm:ss"),
      }))
      .filter((item) =>
        bookingTime.isBetween(item.BookDate, item.BookDateEnd, undefined, "[)"),
      );

    const onlineIDs = new Set(staffAvailability[0]?.OnlineIDs || []);
    const UsersOnline = rosters
      .flatMap((roster) => roster?.Data?.Users || [])
      .filter(
        (user, index, users) =>
          onlineIDs.has(String(user.UserID)) &&
          users.findIndex(
            (other) => String(other.UserID) === String(user.UserID),
          ) === index,
      );

    const stockConfig = bedTypesStocks.find(
      (item) => Number(item.StockID) === Number(StockID),
    );

    const currentNeedsBed = currentBooking?.InfoMore?.Clients?.some(
      (client) =>
        normalizeRels(client?.RootIdS?.Rels).length > 0 ||
        Boolean(getRoomLabel(client?.Room)),
    );

    if (!stockConfig && currentNeedsBed) {
      const message = "Cơ sở chưa được cấu hình số lượng giường.";

      return {
        valid: false,
        userTasks,
        message,
        messageText: message,
        messages: [message],

        errors: [
          {
            type: "BED_CONFIG_REQUIRED",

            message,
            messageText: message,
          },
        ],

        result: {
          Beds: [],

          Staff: {
            Qty: UsersOnline.length,

            Used: 0,
            Required: 0,

            FreeBeforeBooking: UsersOnline.length,

            Available: UsersOnline.length,

            Missing: 0,
            At: null,
          },
        },

        data: params,
      };
    }

    /*
     * Không có Rels và Room vẫn kiểm tra nhân viên.
     */
    const stock = stockConfig || {
      StockID,
      BedTypes: [],
    };

    const validation = validateResources({
      existingBookings: newBooks,

      currentBooking,

      stock,

      usersOnline: UsersOnline,
      userTasks,
      staffAvailability,
      bufferAfterMinutes,
      roots: resources.RootsMinutes,
    });

    return {
      ...validation,
      staffAvailability,
      userTasks,
      data: params,
    };
  } catch (error) {
    console.error("validateBooking error:", error);

    const message = error?.message || "Có lỗi xảy ra khi kiểm tra lịch đặt.";

    return {
      valid: false,
      message,
      messageText: message,
      messages: [message],

      errors: [
        {
          type: "SYSTEM",
          message,
          messageText: message,
        },
      ],

      result: {
        Beds: [],

        Staff: {
          Qty: 0,
          Used: 0,
          Required: 0,
          FreeBeforeBooking: 0,
          Available: 0,
          Missing: 0,
          At: null,
        },
      },

      data: params,
    };
  }
}
