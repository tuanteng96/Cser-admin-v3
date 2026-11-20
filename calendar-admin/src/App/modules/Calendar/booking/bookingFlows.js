import ModalCalendar from "../../../../components/ModalCalendar/ModalCalendar";
import ModalCalendarKaraoke from "../../../../components/ModalCalendar/ModalCalendarKaraoke";
import ModalCalendarNola from "../../../../components/ModalCalendar/ModalCalendarNola";
import { createDefaultBookingHandlers } from "./defaultBookingHandlers";
import { createKaraokeBookingHandlers } from "./karaokeBookingHandlers";

const defaultBookingFlow = {
  id: "default",
  Modal: ModalCalendar,
  createHandlers: createDefaultBookingHandlers,
};

// The first enabled flow takes precedence.
const bookingFlows = [
  {
    id: "karaoke",
    flag: "isCalendarKaraoke",
    Modal: ModalCalendarKaraoke,
    createHandlers: createKaraokeBookingHandlers,
  },
  {
    id: "nola",
    flag: "Nola_chinhsachluongchitiet",
    Modal: ModalCalendarNola,
    createHandlers: createDefaultBookingHandlers,
  },
];

export function getBookingFlow(adminConfig) {
  return (
    bookingFlows.find(({ flag }) => adminConfig?.[flag]) ?? defaultBookingFlow
  );
}
