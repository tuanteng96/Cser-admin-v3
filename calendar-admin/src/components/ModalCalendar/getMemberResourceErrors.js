import { useQuery } from "react-query";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import {
  getNolaBookingStages,
  getNolaStageResources,
} from "../../helpers/getNolaBookingStages";

export function useNolaBookingRoots(enabled) {
  return useQuery({
    queryKey: ["NolaBookingRoots"],
    queryFn: async () => {
      const response = await CalendarCrud.getRootsMinutes({ getitems: 1 });
      return Array.isArray(response) ? response : response?.items || [];
    },
    enabled,
  }).data;
}

export function getNolaMemberResourceErrors(
  values,
  checkRooms,
  roots = [],
  bufferAfterMinutes = 0,
) {
  const stages = getNolaBookingStages(
    values.BookDate,
    values.MultipleMembers || [],
    roots,
    bufferAfterMinutes,
  );
  const resources = new Map();
  const servicesByCustomer = new Map();
  const errors = {};

  stages.forEach((stage) => {
    const { client, clientIndex, stageIndex, startMinutes, minutes } = stage;
    const customer = Number(client.Index ?? 0);
    const turn = (servicesByCustomer.get(customer) || 0) + (stageIndex === 0 ? 1 : 0);
    servicesByCustomer.set(customer, turn);
    const { rooms, staff } = getNolaStageResources(stage);
    const assignments = staff.map((option) => ({
      option,
      field: "UserServiceIDs",
      extraMinutes: stage.extraMinutes,
    }));
    if (checkRooms) {
      rooms.forEach(({ room, extraMinutes }, index) => {
        assignments.push({
          option: room,
          field: stageIndex === 0 && index === 0 && room === client.Room
            ? "Room"
            : "ExtraRooms",
          extraMinutes,
        });
      });
    }

    assignments.forEach(({ option, field, extraMinutes }) => {
      const id = option?.value ?? option?.ID ?? option?.id ??
        (typeof option === "object" ? option?.label : option);
      if (!id) return;

      const staffField = field === "UserServiceIDs";
      const key = JSON.stringify([staffField, String(id)]);
      const end = startMinutes + minutes + (extraMinutes ? bufferAfterMinutes : 0);
      const reservations = resources.get(key) || [];
      const conflict = reservations.find(
        (previous) => previous.customer !== customer &&
          previous.start < end && startMinutes < previous.end,
      );
      if (conflict) {
        const label = option?.label || (staffField ? "Nhân viên" : "Giường / Phòng");
        errors[clientIndex] = {
          ...errors[clientIndex],
          [field]: `${label} đã được chọn cho Khách hàng ${conflict.customer + 1} ở dịch vụ ${conflict.turn}.`,
        };
      }
      reservations.push({ customer, turn, start: startMinutes, end });
      resources.set(key, reservations);
    });
  });

  return errors;
}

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
