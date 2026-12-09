import moment from "moment";

export function isCollaboratorWorkTrack(track) {
  const workToday = track?.Info?.WorkToday;
  return [
    workToday?.CrValue,
    workToday?.SubTitle,
    workToday?.value,
    workToday?.Title,
  ].some((value) => typeof value === "string" && /^CTV/i.test(value.trimStart()));
}

export const staffIDs = (value) => {
  const items = Array.isArray(value)
    ? value
    : value == null
    ? []
    : typeof value === "object"
    ? [value]
    : String(value).split(",");
  return [
    ...new Set(
      items
        .filter((item) => item != null)
        .map((item) =>
          String(
            item?.UserID ?? item?.value ?? item?.ID ?? item?.id ?? item,
          ).trim(),
        )
        .filter((id) => id && id !== "0" && id !== "[object Object]"),
    ),
  ];
};

const overlaps = (first, second) =>
  first.start.isBefore(second.end) && second.start.isBefore(first.end);

const covers = (periods, target) => {
  let cursor = target.start.valueOf();
  for (const period of periods.sort((a, b) => a.start - b.start)) {
    if (period.start > cursor) break;
    cursor = Math.max(cursor, period.end);
    if (cursor >= target.end.valueOf()) return true;
  }
  return false;
};

// Cùng quy tắc cho dropdown và kiểm tra trước khi lưu; khoảng thời gian là [từ, đến).
export function getAvailableStaffByService({
  currentIntervals,
  existingIntervals,
  rosters,
  workSheets,
  usersOff,
}) {
  const shifts = new Map();
  const scheduledDays = new Set();
  rosters.forEach((roster) =>
    (roster?.Data?.Users || []).forEach((user) => {
      const id = String(user.UserID);
      if (!shifts.has(id)) shifts.set(id, []);
      (user.Dates || []).forEach((date) => {
        const types = Array.isArray(date.WorkShiftType)
          ? date.WorkShiftType
          : date.WorkShiftType && typeof date.WorkShiftType === "object"
          ? [date.WorkShiftType]
          : [];
        types.forEach(({ TimeFrom, TimeTo }) => {
          const formats = ["YYYY-MM-DD HH:mm", "YYYY-MM-DD HH:mm:ss"];
          const start = moment(`${date.Date} ${TimeFrom}`, formats, true);
          const end = moment(`${date.Date} ${TimeTo}`, formats, true);
          if (!start.isValid() || !end.isValid()) return;
          if (end.isSameOrBefore(start)) end.add(1, "day");
          scheduledDays.add(`${id}/${date.Date}`);
          shifts.get(id).push({ start: start.valueOf(), end: end.valueOf() });
        });
      });
    }),
  );
  const attendance = new Map();
  workSheets.forEach((user) => {
    const id = String(user.UserID);
    if (!attendance.has(id)) attendance.set(id, []);
    (user.Dates || []).forEach(({ WorkTrack: track }) => {
      if (!track?.CheckIn) return;
      const checkIn = moment(track.CheckIn);
      const start = checkIn.valueOf();
      const end = track.CheckOut ? moment(track.CheckOut).valueOf() : Infinity;
      if (!Number.isFinite(start) || !(end > start)) return;
      const period = { start, end };
      attendance.get(id).push(period);
      if (
        isCollaboratorWorkTrack(track) &&
        !scheduledDays.has(`${id}/${checkIn.format("YYYY-MM-DD")}`)
      ) {
        if (!shifts.has(id)) shifts.set(id, []);
        shifts.get(id).push(period);
      }
    });
  });
  return currentIntervals.map((target, index) => {
    const OnlineIDs = [...attendance.keys()].filter(
      (id) =>
        covers(shifts.get(id) || [], target) &&
        covers(attendance.get(id), target) &&
        !usersOff.some(
          (off) =>
            String(off.UserID) === id &&
            overlaps(target, {
              start: moment(off.From),
              end: moment(off.To),
            }),
        ),
    );
    const otherCurrent = currentIntervals.filter(
      (_, otherIndex) => otherIndex !== index,
    );
    const occupied = [...existingIntervals, ...otherCurrent].filter((other) =>
      overlaps(target, other),
    );
    const busy = new Set(
      occupied.flatMap((other) => staffIDs(other.client.UserServiceIDs)),
    );
    const AvailableIDs = OnlineIDs.filter((id) => !busy.has(id));
    const unassigned = occupied.filter(
      (other) => !staffIDs(other.client.UserServiceIDs).length,
    );
    const points = [
      target.start,
      ...unassigned.map((other) => other.start),
    ].filter(
      (time) => time.isSameOrAfter(target.start) && time.isBefore(target.end),
    );
    const Reserved = Math.max(
      0,
      ...points.map(
        (time) =>
          unassigned.filter(
            (other) =>
              time.isSameOrAfter(other.start) && time.isBefore(other.end),
          ).length,
      ),
    );
    const Required = Math.max(staffIDs(target.client.UserServiceIDs).length, 1);
    const Available = Math.max(AvailableIDs.length - Reserved, 0);
    return {
      RowIndex: target.client.StaffRowIndex ?? index,
      From: target.start.format("YYYY-MM-DDTHH:mm:ss"),
      To: target.end.format("YYYY-MM-DDTHH:mm:ss"),
      OnlineIDs,
      AvailableIDs,
      Reserved,
      Required,
      Available,
      Missing: Math.max(Required - Available, 0),
    };
  });
}
