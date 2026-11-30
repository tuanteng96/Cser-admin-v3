const getRoomKey = (room, label) =>
  String(room?.value ?? room?.ID ?? room?.id ?? label);

// Mỗi giường đang dùng là một phần tử: giường chính và từng giường trong
// ExtraRooms, cùng khung giờ của dịch vụ.
// Chỉ dùng cho tính toán GIƯỜNG. Nhân viên phải dùng danh sách interval gốc,
// nếu không một dịch vụ nhiều giường sẽ bị tính nhiều suất nhân viên.
export default function toBedIntervals(intervals, getRoomLabel) {
  return intervals.flatMap((interval) => {
    const mainRoom = interval.client?.Room;
    const used = new Set(
      mainRoom ? [getRoomKey(mainRoom, interval.Room)] : [],
    );
    const extras = (interval.client?.ExtraRooms || []).flatMap((room) => {
      const label = getRoomLabel(room);
      const key = getRoomKey(room, label);
      if (!label || used.has(key)) return [];
      used.add(key);
      return [
        {
          ...interval,
          Room: label,
          client: { ...interval.client, Room: room },
        },
      ];
    });
    return [interval, ...extras];
  });
}
