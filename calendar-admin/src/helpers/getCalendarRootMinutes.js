export function getCalendarRootMinutes(rootMinutes) {
  const minutes = Number(rootMinutes);
  if (Number.isFinite(minutes) && minutes > 0) return minutes;

  const defaultMinutes = Number(
    window?.top?.GlobalConfig?.Admin?.calendar_RootMinutes_default,
  );
  return Number.isFinite(defaultMinutes) && defaultMinutes > 0
    ? defaultMinutes
    : 60;
}
