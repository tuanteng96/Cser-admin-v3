import CalendarCrud from "../App/modules/Calendar/_redux/CalendarCrud";

export const defaultCalendarSettings = {
  Tags: "",
  OriginalServices: [],
};

export async function getCalendarSettings() {
  const { data } = await CalendarCrud.getConfigName("ArticleRel");
  const config = data?.find((item) => item.Name === "ArticleRel") || data?.[0];
  if (!config?.Value) return defaultCalendarSettings;

  let settings;
  try {
    settings = JSON.parse(config.Value);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return defaultCalendarSettings;
  }

  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return defaultCalendarSettings;
  }

  return { ...defaultCalendarSettings, ...settings };
}
