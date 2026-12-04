import moment from "moment";

export default function getClassSalaryByStartTime(
  timeBegin,
  salary,
  teacherLevel,
) {
  const classStart = moment(timeBegin, "YYYY-MM-DD HH:mm:ss");
  if (!classStart.isValid() || !Array.isArray(salary.TimeRanges)) return 0;

  classStart.startOf("minute");
  const classDay = classStart.clone().startOf("day");
  const byLevel = salary.Type === "LUONG_THEO_CAP_BAC_THEO_GIO";
  let amountAtEnd;

  for (const range of salary.TimeRanges) {
    const from = moment(range?.From, "HH:mm", true);
    const to = moment(range?.To, "HH:mm", true);
    if (!from.isValid() || !to.isValid()) continue;

    const rangeStart = classDay
      .clone()
      .set({ hour: from.hour(), minute: from.minute() });
    const rangeEnd = classDay
      .clone()
      .set({ hour: to.hour(), minute: to.minute() });
    const overnight = rangeEnd.isSameOrBefore(rangeStart);
    if (overnight) rangeEnd.add(1, "day");

    for (const offset of overnight ? [0, -1] : [0]) {
      const start = rangeStart.clone().add(offset, "day");
      const end = rangeEnd.clone().add(offset, "day");
      if (classStart.isBefore(start) || classStart.isAfter(end)) continue;
      if (
        byLevel &&
        Array.isArray(range.Days) &&
        !range.Days.some((day) => Number(day) === start.day())
      ) {
        continue;
      }

      const amount = byLevel
        ? (range.Levels || []).find(
            (level) => teacherLevel && level.Name === teacherLevel,
          )?.Value
        : range.Value;

      // Khi hai khung chung mốc, ưu tiên khung còn hiệu lực sau mốc đó.
      if (classStart.isBefore(end)) return amount ?? 0;
      amountAtEnd ??= amount ?? 0;
    }
  }

  return amountAtEnd ?? 0;
}
