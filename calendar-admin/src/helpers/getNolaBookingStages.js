import moment from "moment";
import { getCalendarRootMinutes } from "./getCalendarRootMinutes";

export const isNolaDetailedBooking = () =>
  Boolean(window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet);

export function getNolaBookingStages(
  BookDate,
  clients,
  roots,
  bufferAfterMinutes = 0,
) {
  const minutesByCustomer = new Map();

  return clients.flatMap((client, clientIndex) => {
    const service = client.RootIdS;
    if (!service) return [];

    const serviceID = service.value ?? service.ID ?? service.id ?? service;
    const root = roots.find((item) => Number(item.ID) === Number(serviceID));
    const items = root?.Items ?? service.Items;
    const comboItems = items?.length === 1 ? items[0]?.ComboItems : null;
    const activeComboItems = Array.isArray(comboItems) && comboItems.length > 1
      ? comboItems.filter((item) => item.qty > 0)
      : [];
    const isCombo = activeComboItems.length > 0;
    const stageIDs = isCombo ? activeComboItems.map(({ Id }) => Id) : [serviceID];
    const stageCount = stageIDs.length;
    const customer = String(client.Index ?? 0);
    let elapsed = minutesByCustomer.get(customer) || 0;
    const extraMinutes = Boolean(client.ExtraMinutes);

    const stages = stageIDs.map((stageServiceID, stageIndex) => {
      const stageRoot = isCombo
        ? roots.find((item) => Number(item.ID) === Number(stageServiceID))
        : root;
      const minutes = getCalendarRootMinutes(
        isCombo
          ? stageRoot?.ServiceMinutes
          : root?.ServiceMinutes ?? service.ServiceMinutes,
      );
      const childTitle = isCombo ? stageRoot?.Title || stageRoot?.label : "";
      const startMinutes = elapsed;
      elapsed += minutes;

      return {
        client,
        clientIndex,
        stageIndex,
        stageCount,
        serviceID: stageServiceID,
        serviceTitle: childTitle || service.label || root?.Title || "",
        minutes,
        startMinutes,
        BookDate: moment(BookDate)
          .add(startMinutes, "minutes")
          .format("YYYY-MM-DDTHH:mm:ss"),
        extraMinutes: extraMinutes && stageIndex === stageCount - 1,
      };
    });

    minutesByCustomer.set(customer, elapsed + (extraMinutes ? bufferAfterMinutes : 0));
    return stages;
  });
}

export function getNolaStageResources({
  client,
  stageIndex,
  stageCount,
  extraMinutes,
}) {
  const assignedRooms = [client.Room, ...(client.ExtraRooms || [])];
  const users = client.UserServiceIDs;
  const staff = Array.isArray(users)
    ? users
    : String(users || "").split(",").filter(Boolean);
  const rooms =
    stageCount > 1 ? [assignedRooms.filter(Boolean)[stageIndex]] : assignedRooms;

  return {
    rooms: rooms.map((room) => ({ room, extraMinutes })),
    staff: stageCount > 1 ? staff.slice(stageIndex, stageIndex + 1) : staff,
  };
}

export function splitNolaBookingsForChecks(bookings, roots, bufferAfterMinutes) {
  return bookings.flatMap((booking) => {
    const clients = booking.InfoMore?.Clients || [];
    if (booking.os) {
      const [client] = clients;
      return [
        {
          ...booking,
          bufferAfterMinutes: 0,
          InfoMore: {
            ...booking.InfoMore,
            Clients: [
              {
                ...client,
                RootIdS: {
                  ...client?.RootIdS,
                  ServiceMinutes: getCalendarRootMinutes(
                    booking.os.RootMinutes ?? client?.RootIdS?.ServiceMinutes,
                  ),
                },
              },
            ],
          },
        },
      ];
    }
    if (!clients.length) return [{ ...booking, bufferAfterMinutes: 0 }];

    const stages = getNolaBookingStages(
      booking.BookDate,
      clients,
      roots,
      bufferAfterMinutes,
    );
    if (!stages.length) return [{ ...booking, bufferAfterMinutes: 0 }];

    return stages.map((stage) => {
      const { rooms, staff } = getNolaStageResources(stage);
      return {
        ...booking,
        BookDate: stage.BookDate,
        nolaRooms: rooms,
        bufferAfterMinutes: stage.extraMinutes ? bufferAfterMinutes : 0,
        InfoMore: {
          ...booking.InfoMore,
          Clients: [
            {
              ...stage.client,
              RootIdS: {
                ...stage.client.RootIdS,
                ID: stage.serviceID,
                value: stage.serviceID,
                label: stage.serviceTitle,
                ServiceMinutes: stage.minutes,
              },
              Room: rooms[0].room,
              UserServiceIDs: staff,
            },
          ],
        },
      };
    });
  });
}
