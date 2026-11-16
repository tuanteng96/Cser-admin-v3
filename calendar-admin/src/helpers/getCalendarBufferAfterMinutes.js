import CalendarCrud from "../App/modules/Calendar/_redux/CalendarCrud";

export async function getCalendarBufferAfterMinutes() {
  const response = await CalendarCrud.getConfigName("ArticleRel");
  const config = response?.data?.find((item) => item.Name === "ArticleRel") ||
    response?.data?.[0];
  const settings = config?.Value ? JSON.parse(config.Value) : {};
  return Number(settings?.bufferAfterMinutes) || 0;
}
