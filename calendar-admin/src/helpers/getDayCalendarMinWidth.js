export function getDayCalendarMinWidth(events = []) {
  const boundaries = [];

  events.forEach((event) => {
    if (event.allDay || ["background", "inverse-background", "none"].includes(event.display)) return;
    const start = new Date(event.start).getTime();
    const end = event.end ? new Date(event.end).getTime() : start + 60 * 60 * 1000;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    boundaries.push([start, 1], [end, -1]);
  });

  // End a booking before starting the next one at the same time.
  boundaries.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let active = 0;
  let columns = 1;
  boundaries.forEach(([, change]) => {
    active += change;
    columns = Math.max(columns, active);
  });
  return columns * 300;
}
