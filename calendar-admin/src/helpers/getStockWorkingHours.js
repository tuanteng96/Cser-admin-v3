import moment from "moment";
import { getOvernightCalendarHours } from "./getOvernightCalendarHours";

export const formatTimeOpenClose = ({ Text, InitialTime, Date }) => {
  let Times = {
    ...InitialTime,
    TimeAdd: 0,
  };

  let CommonTime = Array.from(Text.matchAll(/\[([^\][]*)]/g), (x) => x[1]);

  if (CommonTime && CommonTime.length > 0) {
    let CommonTimeJs = CommonTime[0].split(";");
    Times.TimeOpen = CommonTimeJs[0];
    Times.TimeClose = CommonTimeJs[1];
    if (CommonTimeJs.length > 1) {
      Times.TimeAdd = Number(CommonTimeJs[2]);
    }
  }

  let PrivateTime = Array.from(Text.matchAll(/{+([^}]+)}+/g), (x) => x[1]);
  PrivateTime = PrivateTime.filter((x) => x.split(";").length > 2).map((x) => ({
    DayName: x.split(";")[0],
    TimeOpen: x.split(";")[1],
    TimeClose: x.split(";")[2],
    TimeAdd: x.split(";").length > 2 ? Number(x.split(";")[3]) : 0,
  }));
  if (Date) {
    let index = PrivateTime.findIndex(
      (x) => x.DayName === moment(Date, "DD/MM/YYYY").format("ddd"),
    );

    if (index > -1) {
      Times.TimeOpen = PrivateTime[index].TimeOpen;
      Times.TimeClose = PrivateTime[index].TimeClose;
      Times.TimeAdd = PrivateTime[index].TimeAdd;
    }
  }

  return Times;
};

const toDate = (minutes) => {
  // DatePicker chỉ chọn trong 1 ngày: 24:00 được đưa về 23:59.
  const value = Math.min(Math.max(minutes, 0), 1439);
  return new Date(new Date().setHours(Math.floor(value / 60), value % 60, 0, 0));
};

const toMinutes = (time) => moment.duration(time).asMinutes();

// Props giờ cho DatePicker, tính theo cơ sở và ngày đặt (giống CalendarPage).
export function getBookingTimeProps({ keySEO, date, TimeOpen, TimeClose }) {
  const day = moment(date || new Date()).startOf("day");
  let open = toMinutes(TimeOpen);
  let close = toMinutes(TimeClose);
  let closedRanges = [];

  if (keySEO) {
    const getHours = (value) =>
      formatTimeOpenClose({
        Text: keySEO,
        InitialTime: { TimeOpen, TimeClose },
        Date: value.format("DD/MM/YYYY"),
      });
    const today = getHours(day);
    const overnight = getOvernightCalendarHours(
      day,
      today,
      getHours(day.clone().subtract(1, "day")),
    );
    if (overnight) {
      open = toMinutes(overnight.TimeOpen);
      close = toMinutes(overnight.TimeClose);
      closedRanges = overnight.closedRanges.map(({ start, end }) => [
        moment(start).diff(day, "minutes"),
        moment(end).diff(day, "minutes"),
      ]);
    } else {
      open = toMinutes(today.TimeOpen) - (today.TimeAdd || 0);
      close = toMinutes(today.TimeClose) + (today.TimeAdd || 0);
    }
  }

  return {
    minTime: toDate(open),
    maxTime: toDate(close),
    // Khoá khoảng nghỉ giữa ca qua đêm hôm trước và giờ mở hôm nay.
    filterTime: (time) => {
      const value = time.getHours() * 60 + time.getMinutes();
      return !closedRanges.some(([from, to]) => value >= from && value < to);
    },
  };
}
