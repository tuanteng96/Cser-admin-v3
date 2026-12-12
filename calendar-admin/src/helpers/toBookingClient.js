// Một dòng dịch vụ trong InfoMore.Clients khi lưu lịch.
// ExtraRooms (giường dùng thêm) chỉ được ghi khi có chọn.
export default function toBookingClient(member) {
  return {
    Index: member.Index,
    RootIdS: member.RootIdS
      ? { label: member.RootIdS.label, value: member.RootIdS.value }
      : null,
    UserServiceIDs: member.UserServiceIDs
      ? member.UserServiceIDs.map((staff) => ({
          label: staff.label,
          value: staff.value,
        }))
      : [],
    Room: member.Room,
    ...(member.ExtraRooms?.length ? { ExtraRooms: member.ExtraRooms } : {}),
    ExtraMinutes: Boolean(member.ExtraMinutes),
  };
}
