// Mỗi khách có bộ đếm lượt riêng; chỉ so tài nguyên giữa các khách ở cùng lượt.
export default function getMemberResourceErrors(
  members = [],
  checkRooms = true,
) {
  const turns = new Map();
  const resources = new Map();
  const errors = {};

  members.forEach((member, index) => {
    const customer = Number(member.Index ?? 0);
    const turn = turns.get(customer) || 0;
    turns.set(customer, turn + 1);

    // [ô hiển thị lỗi, loại tài nguyên, lựa chọn]. Giường chính và giường
    // dùng thêm cùng một loại tài nguyên nên được so chéo với nhau.
    const selections = [
      ["UserServiceIDs", "UserServiceIDs", member.UserServiceIDs || []],
    ];
    if (checkRooms) {
      selections.push(
        ["Room", "Room", member.Room ? [member.Room] : []],
        ["ExtraRooms", "Room", member.ExtraRooms || []],
      );
    }

    selections.forEach(([field, type, options]) => {
      options.forEach((option) => {
        const id =
          option?.value ??
          option?.ID ??
          option?.id ??
          (typeof option === "object" ? option?.label : option);
        if (id === undefined || id === null || String(id).trim() === "") return;

        const key = JSON.stringify([turn, type, String(id).trim()]);
        const owner = resources.get(key);
        if (owner && owner.customer !== customer) {
          const label =
            option?.label ||
            (type === "Room" ? "Giường / Phòng" : "Nhân viên");
          errors[index] = {
            ...errors[index],
            [field]: `${label} đã được chọn cho Khách hàng ${owner.customer +
              1} ở dịch vụ ${turn + 1}.`,
          };
        } else {
          resources.set(key, { customer });
        }
      });
    });
  });

  return errors;
}
