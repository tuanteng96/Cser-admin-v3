import moment from "moment";
import { getCalendarRootMinutes } from "./getCalendarRootMinutes";

export const isNolaDetailedBooking = () =>
  Boolean(window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet);

export function getNolaBookingStages(BookDate, clients, roots) {
  const minutesByCustomer = new Map();

  return clients.flatMap((client, clientIndex) => {
    const service = client.RootIdS;
    if (!service) return [];

    const serviceID = service.value ?? service.ID ?? service.id ?? service;
    const root = roots.find((item) => Number(item.ID) === Number(serviceID));
    const minutes = getCalendarRootMinutes(
      root?.ServiceMinutes ?? service.ServiceMinutes,
    );
    const stageCount = Math.max(1, (root?.Items ?? service.Items)?.length || 0);
    const customer = String(client.Index ?? 0);
    const elapsed = minutesByCustomer.get(customer) || 0;
    minutesByCustomer.set(customer, elapsed + stageCount * minutes);

    return Array.from({ length: stageCount }, (_, stageIndex) => ({
      client,
      clientIndex,
      stageIndex,
      stageCount,
      minutes,
      startMinutes: elapsed + stageIndex * minutes,
      BookDate: moment(BookDate)
        .add(elapsed + stageIndex * minutes, "minutes")
        .format("YYYY-MM-DDTHH:mm:ss"),
      extraMinutes: Boolean(client.ExtraMinutes) && stageIndex === stageCount - 1,
    }));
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
    rooms: rooms.map((room, index) => ({
      room,
      extraMinutes: extraMinutes && index === rooms.length - 1,
    })),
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

    const stages = getNolaBookingStages(booking.BookDate, clients, roots);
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
              RootIdS: { ...stage.client.RootIdS, ServiceMinutes: stage.minutes },
              Room: rooms[0].room,
              UserServiceIDs: staff,
            },
          ],
        },
      };
    });
  });
}
