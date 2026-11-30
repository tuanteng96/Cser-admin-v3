// POS trả os.ContextJSON dạng chuỗi: '{"ExtraRooms":[{ID, label, value}]}'.
// Dữ liệu trống hoặc hỏng thì coi như không có giường dùng thêm, để một buổi
// lỗi không làm hỏng cả lần kiểm tra giường.
export default function getOsExtraRooms(os) {
  try {
    const context =
      typeof os?.ContextJSON === "string"
        ? JSON.parse(os.ContextJSON)
        : os?.ContextJSON;
    return Array.isArray(context?.ExtraRooms) ? context.ExtraRooms : [];
  } catch (error) {
    return [];
  }
}
