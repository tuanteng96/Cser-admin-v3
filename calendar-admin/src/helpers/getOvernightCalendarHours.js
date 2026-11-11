import moment from "moment";

const minutes = (time) => moment.duration(time).asMinutes();
const timeText = (value) =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}:00`;

export function getOvernightCalendarHours(date, today, previous) {
  // Giờ đóng nhỏ hơn giờ mở: ca kết thúc vào ngày hôm sau.
  const overnight = minutes(today.TimeClose) < minutes(today.TimeOpen);
  const carryOver = minutes(previous.TimeClose) < minutes(previous.TimeOpen);
  // Không có ca qua đêm ở cả hai ngày thì giữ luồng lịch cũ.
  if (!overnight && !carryOver) return null;

  const open = Math.max(0, minutes(today.TimeOpen) - (today.TimeAdd || 0));
  const close = overnight
    // Phần sau 00:00 sẽ hiển thị trên lịch ngày hôm sau.
    ? 1440
    : Math.min(1440, minutes(today.TimeClose) + (today.TimeAdd || 0));
  const carryEnd = carryOver
    ? Math.min(1440, minutes(previous.TimeClose) + (previous.TimeAdd || 0))
    : 0;
  const closedRanges = [];
  const addClosedRange = (from, to) => {
    if (from >= to) return;
    closedRanges.push({
      start: moment(date).startOf("day").add(from, "minutes").toDate(),
      end: moment(date).startOf("day").add(to, "minutes").toDate(),
    });
  };

  // Ví dụ hôm trước đóng 02:00, hôm nay mở 09:30: khoá 02:00 → 09:30.
  if (carryEnd > 0) addClosedRange(carryEnd, open);

  return {
    // Có giờ gối từ hôm trước thì bảng lịch bắt đầu từ 00:00.
    TimeOpen: timeText(carryEnd > 0 ? 0 : open),
    TimeClose: timeText(Math.max(close, carryEnd)),
    closedRanges,
  };
}
