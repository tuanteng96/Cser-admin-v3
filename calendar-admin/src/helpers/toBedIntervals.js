import moment from "moment";
import { getCalendarRootMinutes } from "./getCalendarRootMinutes";
import { isNolaDetailedBooking } from "./getNolaBookingStages";

const getRoomKey = (room, label) =>
  String(room?.value ?? room?.ID ?? room?.id ?? label);

export function normalizeBookedRooms(booking, bufferAfterMinutes) {
  const clients = booking.InfoMore?.Clients;
  if (
    isNolaDetailedBooking() &&
    Array.isArray(clients) &&
    clients.some((client) => client?.RootIdS)
  ) {
    return booking;
  }
  const book = { ...booking, ignoreExtraRooms: true };
  let room = booking.TreatmentJson;
  try {
    // API responses can contain a JSON string or a JSON-encoded string.
    for (let i = 0; i < 2 && typeof room === "string" && room; i += 1) {
      room = JSON.parse(room);
    }
  } catch {
    return book;
  }
  if (!room || typeof room !== "object" || !booking.BookDate) return book;
  const roomKey = getRoomKey(room, "");
  if (!roomKey || roomKey === "0") return book;

  const start = moment(booking.BookDate);
  if (!start.isValid()) return book;

  return {
    ...book,
    treatmentRoomInterval: {
      ID: booking.ID ?? booking.BookID ?? booking.BookingID,
      client: { Room: room },
      start,
      end: start.clone().add(
        getCalendarRootMinutes(booking.RootMinutes) + bufferAfterMinutes,
        "minutes",
      ),
    },
  };
}

// Mỗi giường đang dùng là một phần tử: giường chính và từng giường trong
// ExtraRooms, cùng khung giờ của dịch vụ.
// Chỉ dùng cho tính toán GIƯỜNG. Nhân viên phải dùng danh sách interval gốc,
// nếu không một dịch vụ nhiều giường sẽ bị tính nhiều suất nhân viên.
export default function toBedIntervals(intervals, getRoomLabel, bookings = []) {
  // Các lượt tách từ cùng booking giữ chung một khoảng sử dụng phòng.
  const treatmentRooms = [...new Set(
    bookings.map((booking) => booking.treatmentRoomInterval),
  )]
    .filter(Boolean)
    .map((interval) => ({ ...interval, Room: getRoomLabel(interval.client.Room) }));

  const serviceRooms = intervals.flatMap((interval) => {
    const treatmentRoom = interval.booking?.treatmentRoomInterval?.client.Room;
    const nolaRooms = interval.booking?.nolaRooms;
    if (nolaRooms) {
      const serviceEnd = interval.start.clone().add(interval.ServiceMinutes, "minutes");
      const rooms = new Map();
      nolaRooms.forEach(({ room, extraMinutes }, index) => {
        const label = getRoomLabel(room) || (index === 0 ? interval.Room : "");
        if (!label) return;
        const end = extraMinutes ? interval.end : serviceEnd;
        rooms.set(getRoomKey(room, label), {
          ...interval,
          Room: label,
          end,
          BookEnd: end.format("YYYY-MM-DDTHH:mm:ss"),
          client: { ...interval.client, Room: room },
        });
      });
      return [...rooms.values()];
    }
    const mainRoom = treatmentRoom || interval.client?.Room;
    const used = new Set(
      mainRoom ? [getRoomKey(mainRoom, getRoomLabel(mainRoom))] : [],
    );
    const extraRooms = interval.booking?.ignoreExtraRooms
      ? []
      : interval.client?.ExtraRooms || [];
    const extras = extraRooms.flatMap((room) => {
      const label = getRoomLabel(room);
      const key = getRoomKey(room, label);
      if (!label || used.has(key)) return [];
      used.add(key);
      return [
        {
          ...interval,
          Room: label,
          client: { ...interval.client, Room: room },
        },
      ];
    });
    return treatmentRoom ? extras : [interval, ...extras];
  });

  return [...treatmentRooms, ...serviceRooms];
}
