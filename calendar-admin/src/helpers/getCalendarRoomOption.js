export function getCalendarRoomOption(resource) {
  const id = resource?.extendedProps?.ID ?? resource?.id;
  if (!id || String(id) === "0") return null;
  return { ID: id, value: id, label: resource.title };
}
