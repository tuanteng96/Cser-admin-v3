import moment from "moment";
import CalendarCrud from "../App/modules/Calendar/_redux/CalendarCrud";

/**
 * Chuẩn hóa Rels thành mảng loại giường.
 *
 * "Giường đơn,Giường đôi"
 * =>
 * ["Giường đơn", "Giường đôi"]
 */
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

/**
 * Lấy ID dịch vụ từ RootIdS.
 */
const getRootServiceID = (rootIdS) => {
  if (!rootIdS) return null;

  if (typeof rootIdS === "number" || typeof rootIdS === "string") {
    return rootIdS ? Number(rootIdS) : null;
  }

  return rootIdS.value ?? rootIdS.ID ?? rootIdS.id ?? null;
};

/**
 * Tìm Rels và ServiceMinutes cho một Client.
 */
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
            Number(root?.ServiceMinutes) || Number(rootIdS.ServiceMinutes) || 0,
        }
      : null,
  };
};

/**
 * Thêm thông tin dịch vụ cho booking cũ.
 */
const enrichExistingBookings = (bookings = [], rootsMinutes = []) => {
  return bookings.map((booking) => ({
    ...booking,

    InfoMore: {
      ...booking.InfoMore,

      Clients: Array.isArray(booking?.InfoMore?.Clients)
        ? booking.InfoMore.Clients.map((client) =>
            enrichClient(client, rootsMinutes),
          )
        : [],
    },
  }));
};

/**
 * Chuyển MultipleMembers của Booking mới
 * thành InfoMore.Clients.
 */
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
          },
          rootsMinutes,
        ),
      ),
    },
  };
};

/**
 * Tách booking thành từng dịch vụ.
 *
 * Dịch vụ cùng Index sẽ nối tiếp nhau.
 * Index khác nhau bắt đầu từ BookDate gốc.
 */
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

/**
 * Chuyển booking thành khoảng thời gian.
 */
const bookingToIntervals = (bookings = [], source = "EXISTING") => {
  return bookings
    .map((booking) => {
      const client = booking?.InfoMore?.Clients?.[0];

      const serviceMinutes = Number(client?.RootIdS?.ServiceMinutes || 0);

      if (!client || !booking.BookDate || serviceMinutes <= 0) {
        return null;
      }

      const start = moment(booking.BookDate);

      const end = start.clone().add(serviceMinutes, "minutes");

      const rels = normalizeRels(client?.RootIdS?.Rels);

      return {
        ID: booking.ID ?? booking.BookID ?? booking.BookingID,

        source,

        booking,
        client,

        Index: client.Index ?? 0,

        Rels: rels,

        ServiceMinutes: serviceMinutes,

        start,
        end,

        BookDate: start.format("YYYY-MM-DDTHH:mm:ss"),

        BookEnd: end.format("YYYY-MM-DDTHH:mm:ss"),
      };
    })
    .filter(Boolean);
};

/**
 * Tính số tài nguyên sử dụng nhiều nhất
 * trong thời gian Booking mới hoạt động.
 */
const getMaxResourceDuringCurrentBooking = ({
  resourceIntervals = [],
  currentIntervals = [],
}) => {
  const eventsByTime = new Map();

  const createEvent = (time) => {
    if (!eventsByTime.has(time)) {
      eventsByTime.set(time, {
        resource: 0,
        currentWindow: 0,
      });
    }

    return eventsByTime.get(time);
  };

  resourceIntervals.forEach((interval) => {
    const startTime = interval.start.valueOf();

    const endTime = interval.end.valueOf();

    createEvent(startTime).resource += 1;

    createEvent(endTime).resource -= 1;
  });

  currentIntervals.forEach((interval) => {
    const startTime = interval.start.valueOf();

    const endTime = interval.end.valueOf();

    createEvent(startTime).currentWindow += 1;

    createEvent(endTime).currentWindow -= 1;
  });

  const times = [...eventsByTime.keys()].sort((a, b) => a - b);

  let resourceActive = 0;
  let currentWindowActive = 0;

  let maxUsed = 0;
  let maxAt = null;

  times.forEach((time, index) => {
    const event = eventsByTime.get(time);

    resourceActive += event.resource;

    currentWindowActive += event.currentWindow;

    const nextTime = times[index + 1];

    if (
      currentWindowActive > 0 &&
      nextTime !== undefined &&
      nextTime > time &&
      resourceActive > maxUsed
    ) {
      maxUsed = resourceActive;
      maxAt = time;
    }
  });

  return {
    used: maxUsed,

    at: maxAt !== null ? moment(maxAt).format("HH:mm DD-MM-YYYY") : null,
  };
};

/**
 * Tính tình trạng nhân viên trong thời gian Booking mới hoạt động.
 *
 * Nhân viên rảnh trước khi thêm lịch = Online - Đang làm dịch vụ.
 * Booking chỉ hợp lệ khi số nhân viên lịch mới cần không vượt quá
 * số nhân viên đang rảnh tại mọi thời điểm.
 */
const getStaffAvailability = ({
  existingIntervals = [],
  currentIntervals = [],
  staffOnline = 0,
}) => {
  const eventsByTime = new Map();

  const createEvent = (time) => {
    if (!eventsByTime.has(time)) {
      eventsByTime.set(time, {
        existing: 0,
        current: 0,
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

  const times = [...eventsByTime.keys()].sort((a, b) => a - b);

  let existingActive = 0;
  let currentActive = 0;

  let result = {
    online: staffOnline,
    existingUsed: 0,
    currentRequired: 0,
    totalUsed: 0,
    freeBeforeBooking: staffOnline,
    availableAfterBooking: staffOnline,
    missing: 0,
    at: null,
  };

  times.forEach((time, index) => {
    const event = eventsByTime.get(time);

    // Các thay đổi cùng thời điểm được cộng gộp nên lịch kết thúc lúc 10:00
    // và lịch bắt đầu lúc 10:00 không bị tính là chồng lên nhau.
    existingActive += event.existing;
    currentActive += event.current;

    const nextTime = times[index + 1];

    if (currentActive <= 0 || nextTime === undefined || nextTime <= time) {
      return;
    }

    const freeBeforeBooking = Math.max(staffOnline - existingActive, 0);
    const totalUsed = existingActive + currentActive;
    const availableAfterBooking = Math.max(staffOnline - totalUsed, 0);
    const missing = Math.max(currentActive - freeBeforeBooking, 0);

    const shouldReplace =
      result.at === null ||
      missing > result.missing ||
      (missing === result.missing &&
        availableAfterBooking < result.availableAfterBooking);

    if (shouldReplace) {
      result = {
        online: staffOnline,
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

/**
 * Kiểm tra số lượng giường và nhân viên.
 */
const validateResources = ({
  existingBookings = [],
  currentBooking,
  stock,
  usersOnline = [],
}) => {
  const currentBookings = splitBookingByClients([currentBooking]);

  const existingIntervals = bookingToIntervals(existingBookings, "EXISTING");

  const currentIntervals = bookingToIntervals(currentBookings, "CURRENT");

  const allIntervals = [...existingIntervals, ...currentIntervals];

  const stockBedTypes = stock?.BedTypes || [];

  const emptyResult = {
    Beds: stockBedTypes.map((bed) => {
      const qty = Number(bed.Qty || 0);

      return {
        Title: bed.Title,
        Qty: qty,
        Used: 0,
        Available: qty,
        At: null,
      };
    }),

    Staff: {
      Qty: usersOnline.length,
      Used: 0,
      Required: 0,
      FreeBeforeBooking: usersOnline.length,
      Available: usersOnline.length,
      Missing: 0,
      At: null,
    },
  };

  if (currentIntervals.length === 0) {
    return {
      valid: false,

      message:
        "Booking chưa có dịch vụ hoặc dịch vụ chưa được cấu hình thời gian.",

      result: emptyResult,

      details: {
        type: "SERVICE",
      },
    };
  }

  const configuredBedTypes = new Set(stockBedTypes.map((item) => item.Title));

  /**
   * Kiểm tra tất cả loại giường
   * trong Rels có được cấu hình không.
   */
  const invalidBedType = currentIntervals
    .flatMap((interval) => interval.Rels || [])
    .find((bedType) => !configuredBedTypes.has(bedType));

  /**
   * Tính số nhân viên đang bận, số nhân viên còn rảnh
   * và số nhân viên Booking mới cần.
   */
  const staffResult = getStaffAvailability({
    existingIntervals,
    currentIntervals,
    staffOnline: usersOnline.length,
  });

  /**
   * Tính số lượng còn lại
   * của từng loại giường.
   */
  const bedsResult = stockBedTypes.map((bedType) => {
    const title = bedType.Title;

    const qty = Number(bedType.Qty || 0);

    const bedIntervals = allIntervals.filter((interval) =>
      interval.Rels?.includes(title),
    );

    const usage = getMaxResourceDuringCurrentBooking({
      resourceIntervals: bedIntervals,

      currentIntervals,
    });

    return {
      Title: title,
      Qty: qty,
      Used: usage.used,

      Available: Math.max(qty - usage.used, 0),

      At: usage.at,
    };
  });

  const result = {
    Beds: bedsResult,

    Staff: {
      // Tổng số nhân viên online.
      Qty: staffResult.online,

      // Số nhân viên đã bận trước khi thêm Booking mới.
      Used: staffResult.existingUsed,

      // Số nhân viên Booking mới cần tại thời điểm cao nhất.
      Required: staffResult.currentRequired,

      // Số nhân viên rảnh trước khi thêm Booking mới.
      FreeBeforeBooking: staffResult.freeBeforeBooking,

      // Số nhân viên còn rảnh sau khi thêm Booking mới.
      Available: staffResult.availableAfterBooking,

      Missing: staffResult.missing,

      At: staffResult.at,
    },
  };

  if (invalidBedType) {
    return {
      valid: false,

      message: `Cơ sở chưa cấu hình loại giường ` + `"${invalidBedType}".`,

      result,

      details: {
        type: "BED_NOT_CONFIGURED",

        bedType: invalidBedType,
      },
    };
  }

  /**
   * Kiểm tra nhân viên.
   */
  if (staffResult.missing > 0) {
    const staffMessage =
      staffResult.online === 0
        ? `Không thể nhận lịch vào lúc ${staffResult.at} vì hiện không có nhân viên nào có thể nhận ca, ` +
          `thiếu ${staffResult.missing} nhân viên.`
        : staffResult.freeBeforeBooking === 0
        ? `Không thể nhận lịch vào lúc ${staffResult.at}. ` +
          `Tất cả nhân viên hiện tại đều đã có lịch thực hiện, ` +
          `thiếu ${staffResult.missing} nhân viên.`
        : `Không đủ nhân viên vào lúc ${staffResult.at}. ` +
          `Lịch mới cần ${staffResult.currentRequired} nhân viên nhưng ` +
          `chỉ còn ${staffResult.freeBeforeBooking} nhân viên rảnh, ` +
          `thiếu ${staffResult.missing} nhân viên.`;

    return {
      valid: false,

      message: staffMessage,

      result,

      details: {
        type: "STAFF",
        at: staffResult.at,
        online: staffResult.online,
        busy: staffResult.existingUsed,
        required: staffResult.currentRequired,
        free: staffResult.freeBeforeBooking,
        missing: staffResult.missing,
      },
    };
  }

  /**
   * Kiểm tra giường.
   */
  const unavailableBed = bedsResult.find((bed) => bed.Used > bed.Qty);

  if (unavailableBed) {
    const missing = unavailableBed.Used - unavailableBed.Qty;

    const bedMessage =
      unavailableBed.Available === 0
        ? `Không thể nhận lịch vào lúc ${unavailableBed.At}. ` +
          `Tất cả ${unavailableBed.Title.toLowerCase()} hiện tại đều đã được sử dụng, ` +
          `thiếu ${missing} giường.`
        : `Không đủ ${unavailableBed.Title.toLowerCase()} vào lúc ${
            unavailableBed.At
          }. ` +
          `Lịch mới làm số lượng sử dụng vượt quá giới hạn, ` +
          `thiếu ${missing} giường.`;

    return {
      valid: false,
      message: bedMessage,
      result,

      details: {
        type: "BED",
        at: unavailableBed.At,
        bedType: unavailableBed.Title,
        required: unavailableBed.Used,
        available: unavailableBed.Qty,
        missing,
      },
    };
  }

  return {
    valid: true,
    message: "",
    result,
    details: null,
  };
};

export async function validateBooking(params) {
  try {
    const Booking =
      typeof params.Booking === "string"
        ? JSON.parse(params.Booking)
        : params.Booking;

    if (!Booking) {
      return {
        valid: false,

        message: "Không tìm thấy thông tin Booking.",

        data: params,
      };
    }

    const { BookDate, StockID } = Booking;

    if (!BookDate) {
      return {
        valid: false,

        message: "Booking chưa có ngày đặt lịch.",

        data: params,
      };
    }

    if (!StockID) {
      return {
        valid: false,

        message: "Booking chưa chọn cơ sở.",

        data: params,
      };
    }

    const [
      rosterResponse,
      bookingResponse,
      rootsMinutesResponse,
      configs,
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
        From: moment(BookDate).format("YYYY-MM-DD"),

        To: moment(BookDate).format("YYYY-MM-DD"),

        StockID,

        Status: "XAC_NHAN,DANG_THUC_HIEN,THUC_HIEN_XONG,CHUA_XAC_NHAN",

        isMultipleMembersBook: "0",
      }),

      CalendarCrud.getRootsMinutes(),

      CalendarCrud.getConfigName("room_nang_Cao"),
    ]);

    const rosters = rosterResponse?.items || [];

    const books = bookingResponse?.books || [];

    const osList = bookingResponse?.osList || [];

    let bedTypesStocks = [];

    if (configs?.data && configs?.data.length > 0) {
      let bedTypesJSON =
        configs?.data?.find((x) => x.Name === "room_nang_Cao") || null;

      let bedTypes = bedTypesJSON?.ValueText
        ? JSON.parse(bedTypesJSON?.ValueText)
        : null;

      bedTypesStocks = bedTypes?.Stocks || [];
    }

    const RootsMinutes = Array.isArray(rootsMinutesResponse)
      ? rootsMinutesResponse
      : rootsMinutesResponse?.items || [];

    /**
     * Loại booking trùng ID.
     */
    let newBooks = [...new Map(books.map((item) => [item.ID, item])).values()];

    /**
     * Chuyển osList thành
     * InfoMore.Clients.
     */
    const osBookings = osList.map((item) => ({
      ...item,

      InfoMore: {
        ...item.InfoMore,

        Clients: [
          {
            Index: 0,

            UserServiceIDs: item.staffs || null,

            RootIdS: item?.os
              ? {
                  ...item.os,

                  ID: item.ProdServiceID2 || item.ProdServiceID,

                  value: item.ProdServiceID2 || item.ProdServiceID,
                }
              : null,
          },
        ],
      },
    }));

    newBooks = newBooks.concat(osBookings);

    /**
     * Khi sửa lịch, loại lịch hiện tại
     * khỏi danh sách lịch cũ.
     */
    const currentBookingID = Booking.ID ?? Booking.BookID ?? Booking.BookingID;

    if (currentBookingID) {
      newBooks = newBooks.filter(
        (item) =>
          Number(item.ID ?? item.BookID ?? item.BookingID) !==
          Number(currentBookingID),
      );
    }

    /**
     * Tìm Rels, ServiceMinutes
     * và tách lịch cũ.
     */
    newBooks = enrichExistingBookings(newBooks, RootsMinutes);

    newBooks = splitBookingByClients(newBooks);
    /**
     * Chuyển MultipleMembers
     * thành InfoMore.Clients.
     */
    const currentBooking = normalizeCurrentBooking(Booking, RootsMinutes);

    /**
     * Danh sách nhân viên đang làm việc
     * tại BookDate.
     */
    let UsersOnline = [];

    if (rosters.length > 0) {
      const currentRoster = rosters?.[0]?.Data?.Users || [];

      const bookingDateString = moment(BookDate).format("YYYY-MM-DD");

      UsersOnline = currentRoster.filter((user) =>
        user.Dates?.some(
          (dateItem) =>
            dateItem.Date === bookingDateString &&
            dateItem.WorkShiftType?.some(({ TimeFrom, TimeTo }) => {
              const from = moment(
                `${dateItem.Date} ${TimeFrom}`,
                "YYYY-MM-DD HH:mm",
              );

              let to = moment(`${dateItem.Date} ${TimeTo}`, "YYYY-MM-DD HH:mm");

              /*
               * Hỗ trợ ca qua ngày:
               * 22:00 - 06:00.
               */
              if (to.isSameOrBefore(from)) {
                to = to.add(1, "day");
              }

              return moment(BookDate).isBetween(from, to, undefined, "[]");
            }),
        ),
      );
    }

    /**
     * Tìm cấu hình giường của cơ sở.
     */
    const stock = bedTypesStocks.find(
      (item) => Number(item.StockID) === Number(StockID),
    );

    if (!stock) {
      return {
        valid: false,

        message: "Cơ sở chưa được cấu hình số lượng giường.",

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

    const validation = validateResources({
      existingBookings: newBooks,

      currentBooking,

      stock,

      usersOnline: UsersOnline,
    });

    // console.log("Existing bookings:", newBooks);

    // console.log("Current booking:", currentBooking);

    // console.log("Users online:", UsersOnline);

    // console.log("Validation:", validation);

    return {
      ...validation,
      data: params,
    };
  } catch (error) {
    console.error("validateBooking error:", error);

    return {
      valid: false,

      message: error?.message || "Có lỗi xảy ra khi kiểm tra lịch đặt.",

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
