import { getCalendarSettings } from "./getCalendarSettings";

export async function getCalendarBufferAfterMinutes() {
  const settings = await getCalendarSettings();
  return Number(settings.bufferAfterMinutes) || 0;
}
