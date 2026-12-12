import moment from "moment";
import toBedIntervals, { normalizeBookedRooms } from "./toBedIntervals";
import getOsExtraRooms from "./getOsExtraRooms";
import { getCalendarBufferAfterMinutes } from "./getCalendarBufferAfterMinutes";
import { getCalendarRootMinutes } from "./getCalendarRootMinutes";
import {
  getNolaBookingStages,
  isNolaDetailedBooking,
  splitNolaBookingsForChecks,
} from "./getNolaBookingStages";
import { isCollaboratorWorkTrack } from "./bookingStaffAvailability";
import CalendarCrud from "../App/modules/Calendar/_redux/CalendarCrud";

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

const getRoomID = (room) => room?.value ?? room?.ID ?? room?.id;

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

const splitBookingByClients = (bookings = []) => {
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

const loadBookingResources = async ({
  BookDate,
  StockID,
  From = moment(BookDate).format("YYYY-MM-DD"),
  To = From,
}) => {
  const detailedBooking = isNolaDetailedBooking();
  const [
    rosterResponse,
    bookingResponse,
    rootsMinutesResponse,
    configs,
    holidaysOff,
    workSheetResponse,
    roomsResponse,
    bufferAfterMinutes,
  ] = await Promise.all([
    CalendarCrud.getRoster({
      pi: 1,
      ps: 500,

      filter: {
        Status: "",

        Mon: moment(BookDate).format("YYYY-MM"),

        StockID,
      },
    }),

    CalendarCrud.getBooking({
      From,

      To,

      StockID,

      Status: "XAC_NHAN,DANG_THUC_HIEN,THUC_HIEN_XONG,CHUA_XAC_NHAN",

      isMultipleMembersBook: "0",
    }),

    detailedBooking
      ? CalendarCrud.getRootsMinutes({ getitems: 1 })
      : CalendarCrud.getRootsMinutes(),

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
      From: moment(BookDate).format("DD-MM-YYYY"),
      To: moment(BookDate).format("DD-MM-YYYY"),
      StockID,
      key: "",
      Roles: "service",
    }),
    CalendarCrud.getConfigName("room"),
    getCalendarBufferAfterMinutes(),
  ]);

  const rosters = rosterResponse?.items || [];

  const books = bookingResponse?.books || [];

  const osList = bookingResponse?.osList || [];

  const usersOff = holidaysOff?.list || [];
  const roomConfig =
    roomsResponse?.data?.find((item) => item.Name === "room") ||
    roomsResponse?.data?.[0];
  const roomStocks = roomConfig?.Value ? JSON.parse(roomConfig.Value) : [];
  const rooms = (
    roomStocks.find((stock) => Number(stock.StockID) === Number(StockID))
      ?.ListRooms || []
  ).flatMap((group) =>
    (group.Children || []).map((room) => ({
      ID: room.ID,
      value: room.ID,
      label: room.label,
    })),
  );

  let bedTypesStocks = [];

  if (configs?.data && configs.data.length > 0) {
    const bedTypesJSON =
      configs.data.find((item) => item.Name === "room_nang_Cao") || null;

    const bedTypes = bedTypesJSON?.Value
      ? JSON.parse(bedTypesJSON.Value)
      : null;

    bedTypesStocks = bedTypes?.Stocks || [];
  }

  const RootsMinutes = (Array.isArray(rootsMinutesResponse)
    ? rootsMinutesResponse
    : rootsMinutesResponse?.items || []
  ).map((root) => ({
    ...root,
    ServiceMinutes: detailedBooking
      ? getCalendarRootMinutes(root.ServiceMinutes)
      : root.ServiceMinutes === 0 || root.ServiceMinutes === "0"
        ? 60
        : root.ServiceMinutes,
  }));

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

  newBooks = enrichExistingBookings(newBooks, RootsMinutes);

  newBooks = detailedBooking
    ? splitNolaBookingsForChecks(newBooks, RootsMinutes, bufferAfterMinutes)
    : splitBookingByClients(newBooks);

  return {
    rosters,
    newBooks,
    bufferAfterMinutes,
    RootsMinutes,
    usersOff,
    bedTypesStocks,
    rooms,
    workSheets: workSheetResponse?.list || [],
  };
};

const resourceUserIDs = (value) => {
  const values = Array.isArray(value)
    ? value
    : value == null
    ? []
    : typeof value === "object"
    ? [value]
    : String(value).split(",");
  return [
    ...new Set(
      values
        .map((user) =>
          String(
            user?.UserID ?? user?.value ?? user?.ID ?? user?.id ?? user,
          ).trim(),
        )
        .filter((id) => id && id !== "0" && id !== "[object Object]"),
    ),
  ];
};

// Tra cứu độc lập với thao tác tạo/sửa booking; lỗi tải dữ liệu được trả về cho UI.
export async function getBookingAvailability({
  StockID,
  BookDate,
  Services = [],
  Customers = 1,
}) {
  const start = moment(BookDate);
  if (!StockID || !BookDate || !start.isValid()) {
    throw new Error("Vui lòng chọn cơ sở và thời gian hợp lệ.");
  }
  if (!Number.isSafeInteger(Customers) || Customers < 1) {
    throw new Error("Số lượng khách phải là số nguyên lớn hơn 0.");
  }
  // Lấy thêm ngày trước để tính lịch/ca đêm kéo dài qua ngày tra cứu.
  const From = start
    .clone()
    .subtract(1, "day")
    .format("YYYY-MM-DD");
  // Metadata thời lượng dùng chung với validateBooking, không dùng thời lượng từ select.
  let resources = await loadBookingResources({
    StockID,
    BookDate,
    From,
    To: start
      .clone()
      .add(1, "day")
      .format("YYYY-MM-DD"),
  });
  const { RootsMinutes, bufferAfterMinutes } = resources;
  const services = Services.map((service) => {
    const serviceID = getRootServiceID(service);
    const serviceName = service.label || service.Title || serviceID;
    const root = RootsMinutes.find(
      (item) => Number(item.ID) === Number(serviceID),
    );
    if (!root) {
      throw new Error(
        `Không tìm thấy dịch vụ "${serviceName}" (ID: ${serviceID}) trong dữ liệu thời lượng trả về từ getRootsMinutes.`,
      );
    }
    if (
      !Number.isFinite(Number(root.ServiceMinutes)) ||
      Number(root.ServiceMinutes) <= 0
    ) {
      throw new Error(
        `Dịch vụ "${serviceName}" (ID: ${serviceID}) có ServiceMinutes không hợp lệ: ${String(
          root.ServiceMinutes,
        )}.`,
      );
    }
    return {
      ...root,
      label: service.label || root.Title,
      BedTypes: normalizeRels(root.Rels),
    };
  });
  const detailedBooking = isNolaDetailedBooking();
  let cursor = start.clone();
  const requests = detailedBooking
    ? getNolaBookingStages(
        BookDate,
        services.map((RootIdS) => ({ RootIdS })),
        RootsMinutes,
      ).map((stage) => ({
        service: services[stage.clientIndex],
        serviceIndex: stage.clientIndex,
        start: moment(stage.BookDate),
        end: moment(stage.BookDate).add(stage.minutes, "minutes"),
        Customers,
      }))
    : services.map((service, serviceIndex) => {
        const from = cursor.clone();
        cursor.add(Number(service.ServiceMinutes), "minutes");
        return {
          service,
          serviceIndex,
          start: from,
          end: cursor.clone().add(bufferAfterMinutes, "minutes"),
          Customers,
        };
      });
  const end = requests.length
    ? requests[requests.length - 1].end
    : start.clone().add(1, "millisecond");
  // Một lịch nhiều dịch vụ có thể kéo dài qua nhiều ngày/tháng.
  if (
    end.isAfter(
      start
        .clone()
        .add(1, "day")
        .endOf("day"),
    )
  ) {
    resources = await loadBookingResources({
      StockID,
      BookDate,
      From,
      To: end.format("YYYY-MM-DD"),
    });
  }
  const { newBooks, usersOff, bedTypesStocks, workSheets, rooms } = resources;
  let { rosters } = resources;
  const months = [];
  for (
    let month = moment(From).startOf("month");
    month.isSameOrBefore(end, "month");
    month.add(1, "month")
  ) {
    if (!month.isSame(start, "month")) months.push(month.format("YYYY-MM"));
  }
  for (const Mon of months) {
    const response = await CalendarCrud.getRoster({
      pi: 1,
      ps: 500,
      filter: { Status: "", Mon, StockID },
    });
    rosters = rosters.concat(response?.items || []);
  }
  const result = summarizeBookingAvailability({
    StockID,
    start,
    end,
    requests,
    newBooks,
    usersOff,
    bedTypesStocks,
    rosters,
    workSheets,
    rooms,
    bufferAfterMinutes,
  });
  if (!detailedBooking) return result;

  const stagesByService = services.map(() => []);
  result.Services.forEach((stage, index) => {
    stagesByService[requests[index].serviceIndex].push(stage);
  });
  return {
    ...result,
    Services: stagesByService.map(([first, ...next]) => {
      if (!next.length) return first;
      const stages = [first, ...next];
      return {
        ...first,
        To: next[next.length - 1].To,
        StaffAvailable: Math.min(...stages.map((stage) => stage.StaffAvailable)),
        BedAvailability: first.BedAvailability.map((bed, index) => ({
          ...bed,
          Available: Math.min(...stages.map((stage) => stage.BedAvailability[index].Available)),
        })),
        StageRooms: stages.map((stage) => stage.Rooms),
      };
    }),
  };
}

function summarizeBookingAvailability({
  StockID,
  start,
  end,
  requests,
  newBooks,
  usersOff,
  bedTypesStocks,
  rosters,
  workSheets,
  rooms,
  bufferAfterMinutes,
}) {
  const serviceUserIDs = new Set(workSheets.map((user) => String(user.UserID)));
  const attendance = workSheets.flatMap((user) => {
    const track = user.Dates?.[0]?.WorkTrack;
    return track?.CheckIn
      ? [
          {
            ID: String(user.UserID),
            start: moment(track.CheckIn),
            end: track.CheckOut ? moment(track.CheckOut) : null,
            isCollaborator: isCollaboratorWorkTrack(track),
          },
        ]
      : [];
  });
  const intervals = bookingToIntervals(
    newBooks,
    "EXISTING",
    bufferAfterMinutes,
  ).filter((item) => item.start.isBefore(end) && start.isBefore(item.end));
  // Chỉ dùng cho giường (gồm cả ExtraRooms); nhân viên tính theo intervals.
  const bedIntervals = toBedIntervals(intervals, getRoomLabel, newBooks);
  const beds = (
    bedTypesStocks.find((item) => Number(item.StockID) === Number(StockID))
      ?.BedTypes || []
  ).map((bed) => ({
    Title: bed.Title,
    Qty: Math.max(Number(bed.Qty) || 0, 0),
  }));
  const shifts = rosters.flatMap((roster) =>
    (roster?.Data?.Users || []).flatMap((user) =>
      (user.Dates || []).flatMap((date) => {
        const shifts = Array.isArray(date.WorkShiftType)
          ? date.WorkShiftType
          : date.WorkShiftType && typeof date.WorkShiftType === "object"
          ? [date.WorkShiftType]
          : [];
        return shifts.flatMap((shift) => {
          if (!shift?.TimeFrom || !shift.TimeTo) return [];
          const { TimeFrom, TimeTo } = shift;
          const from = moment(`${date.Date} ${TimeFrom}`, "YYYY-MM-DD HH:mm");
          let to = moment(`${date.Date} ${TimeTo}`, "YYYY-MM-DD HH:mm");
          if (!from.isValid() || !to.isValid()) return [];
          if (to.isSameOrBefore(from)) to.add(1, "day");
          return [{ ID: String(user.UserID), start: from, end: to }];
        });
      }),
    ),
  );
  const activeAt = (item, time) =>
    time.isSameOrAfter(item.start) && time.isBefore(item.end);
  const scheduledDays = new Set(
    shifts.map((shift) => `${shift.ID}/${shift.start.format("YYYY-MM-DD")}`),
  );
  const unscheduledCollaborators = new Set(
    attendance.filter(
      (item) =>
        item.isCollaborator &&
        !scheduledDays.has(`${item.ID}/${item.start.format("YYYY-MM-DD")}`),
    ),
  );
  const snapshot = (time) => {
    const active = intervals.filter((item) => activeAt(item, time));
    const online = new Set(
      shifts
        .filter((item) => activeAt(item, time) && serviceUserIDs.has(item.ID))
        .map((item) => item.ID),
    );
    const checkedInUserIDs = new Set();
    for (const item of attendance) {
      if (time.isSameOrAfter(item.start) && (!item.end || time.isBefore(item.end))) {
        checkedInUserIDs.add(item.ID);
        if (unscheduledCollaborators.has(item)) online.add(item.ID);
      }
    }
    usersOff.forEach((off) => {
      if (time.isSameOrAfter(moment(off.From)) && time.isBefore(moment(off.To)))
        online.delete(String(off.UserID));
    });
    const busy = new Set(
      active.flatMap((item) => resourceUserIDs(item.client.UserServiceIDs)),
    );
    // Lịch chưa chỉ định nhân viên vẫn giữ một suất, như validateBooking.
    const unassigned = active.filter(
      (item) => resourceUserIDs(item.client.UserServiceIDs).length === 0,
    ).length;
    const summarizeStaff = (ids) => {
      const used = ids.filter((id) => busy.has(id)).length;
      return {
        Qty: ids.length,
        Used: used,
        Reserved: unassigned,
        Available: Math.max(ids.length - used - unassigned, 0),
      };
    };
    const checkedIn = [...online].filter((id) => checkedInUserIDs.has(id));

    return {
      Beds: beds.map((bed) => {
        const occupied = bedIntervals.filter(
          (item) =>
            activeAt(item, time) && roomMatchesBedType(item.Room, bed.Title),
        );
        const named = new Set();
        let unnamed = 0;
        occupied.forEach((item) => {
          const roomID = getRoomID(item.client.Room);
          if (roomID == null && item.Room === String(bed.Title).trim()) unnamed += 1;
          else named.add(String(roomID ?? item.Room));
        });
        const Used = named.size + unnamed;
        return { ...bed, Used, Available: Math.max(bed.Qty - Used, 0) };
      }),
      Staff: summarizeStaff([...online]),
      StaffCheckedIn: summarizeStaff(checkedIn),
      freeStaffIDs: checkedIn.filter((id) => !busy.has(id)),
    };
  };
  const current = snapshot(start);
  const points = [
    start.valueOf(),
    ...intervals.flatMap((item) => [item.start.valueOf(), item.end.valueOf()]),
    ...shifts.flatMap((item) => [item.start.valueOf(), item.end.valueOf()]),
    ...attendance.flatMap((item) =>
      item.end
        ? [item.start.valueOf(), item.end.valueOf()]
        : [item.start.valueOf()],
    ),
    ...usersOff.flatMap((off) => [
      moment(off.From).valueOf(),
      moment(off.To).valueOf(),
    ]),
  ];
  const allocation = [];
  const reasons = [];
  for (const request of requests) {
    const times = [...new Set([request.start.valueOf(), ...points])]
      .filter(
        (time) =>
          time >= request.start.valueOf() && time < request.end.valueOf(),
      )
      .sort((a, b) => a - b);
    const states = times.map((time) => snapshot(moment(time)));
    let remaining = request.Customers;
    const BedAllocations = [];
    const BedAvailability = [];
    const Rooms = [];
    for (const bed of beds) {
      if (
        !request.service.BedTypes.some(
          (title) => String(title).trim() === String(bed.Title).trim(),
        )
      )
        continue;
      // Giữ cùng giường suốt dịch vụ: hai giường bận luân phiên không thành một giường rảnh.
      const occupiedRooms = new Set(
        bedIntervals
          .filter(
            (item) =>
              roomMatchesBedType(item.Room, bed.Title) &&
              (getRoomID(item.client.Room) != null || item.Room !== String(bed.Title).trim()) &&
              item.start.isBefore(request.end) &&
              request.start.isBefore(item.end),
          )
          .map((item) => String(getRoomID(item.client.Room) ?? item.Room)),
      );
      const anonymousPeak = Math.max(
        ...times.map(
          (time) =>
            bedIntervals.filter(
              (item) =>
                getRoomID(item.client.Room) == null &&
                item.Room === String(bed.Title).trim() &&
                activeAt(item, moment(time)),
            ).length,
        ),
      );
      const freeRooms = [
        ...new Map(
          rooms
            .filter(
              (room) =>
                room.value != null &&
                roomMatchesBedType(getRoomLabel(room), bed.Title),
            )
            .map((room) => [String(room.value), room]),
        ).values(),
      ].filter(
        (room) =>
          !bedIntervals.some((item) => {
            if (
              !item.start.isBefore(request.end) ||
              !request.start.isBefore(item.end)
            )
              return false;
            const roomID = getRoomID(item.client.Room);
            return roomID != null
              ? String(roomID) === String(room.value)
              : item.Room === room.label;
          }),
      );
      const capacity = Math.max(
        Math.min(
          bed.Qty - occupiedRooms.size - anonymousPeak,
          freeRooms.length - anonymousPeak,
        ),
        0,
      );
      const Qty = Math.min(remaining, capacity);
      BedAvailability.push({ Title: bed.Title, Available: capacity });
      if (Qty > 0) BedAllocations.push({ Title: bed.Title, Qty });
      Rooms.push(...freeRooms.slice(0, Qty));
      remaining -= Qty;
    }
    const freeThroughout = states[0].freeStaffIDs.filter((id) =>
      states.every((state) => state.freeStaffIDs.includes(id)),
    );
    const StaffAvailable = Math.max(
      freeThroughout.length -
        Math.max(...states.map((state) => state.Staff.Reserved)),
      0,
    );
    if (request.service.BedTypes.length && remaining > 0)
      reasons.push(
        `Không đủ giường cho ${request.service.label ||
          request.service.ID} (thiếu ${remaining}).`,
      );
    if (StaffAvailable < request.Customers)
      reasons.push(
        `Không đủ nhân viên cho ${request.service.label ||
          request.service.ID} (cần ${
          request.Customers
        }, rảnh ${StaffAvailable}).`,
      );
    allocation.push({
      ServiceID: request.service.ID,
      Title: request.service.label || request.service.Title,
      From: request.start.format("YYYY-MM-DDTHH:mm:ss"),
      To: request.end.format("YYYY-MM-DDTHH:mm:ss"),
      BedAllocations,
      BedAvailability,
      Rooms,
      Customers: request.Customers,
      StaffAvailable,
    });
  }
  return {
    StockID,
    BookDate: start.format("YYYY-MM-DDTHH:mm:ss"),
    BookEnd: end.format("YYYY-MM-DDTHH:mm:ss"),
    Beds: current.Beds,
    Staff: current.Staff,
    StaffCheckedIn: current.StaffCheckedIn,
    valid: reasons.length === 0,
    reasons: [...new Set(reasons)],
    Services: allocation,
  };
}
