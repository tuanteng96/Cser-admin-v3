import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useQuery, useQueryClient } from "react-query";
import { Modal } from "react-bootstrap";
import Select from "react-select";
import Text from "react-texty";
import moment from "moment";
import clsx from "clsx";
import {
  ArrowRight,
  Building2,
  Clock3,
  DoorClosed,
  DoorOpen,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { AppContext } from "../../App";
import { getCalendarRootMinutes } from "../../../helpers/getCalendarRootMinutes";
import { useRoles } from "../../../hooks/useRoles";
import ModalCalendarKaraoke from "../../../components/ModalCalendar/ModalCalendarKaraoke";
import ModalRoom from "../../../components/ModalRoom/ModalRoom";
import { setCrStockID } from "../Auth/_redux/authSlice";
import CalendarCrud from "./_redux/CalendarCrud";
import { createKaraokeBookingHandlers } from "./booking/karaokeBookingHandlers";
import ModalTelesalesService from "./components/ModalTelesalesService";
import PickerConfirmCheckin from "./components/PickerConfirmCheckin";
import PickerKaraokeDebt from "./components/PickerKaraokeDebt";
import PickerReportKaraoke from "./components/PickerReportKaraoke";

const floorPanelClass = "!rounded-xl !border !border-gray-200 !bg-white !p-4";
const floorHeaderClass =
  "!flex !items-center !gap-2.5 !border-b !border-gray-200 !pb-3";
const roomGridClass =
  "!grid !auto-rows-fr !grid-cols-1 sm:!grid-cols-2 md:!grid-cols-3 xl:!grid-cols-5 !items-stretch !gap-4 !pt-3";
const roomCardClass = "!min-h-[143px] !min-w-0 !rounded-xl";
const roomGradientClass = "!bg-gradient-to-br !from-white/20 !via-transparent !to-black/15";
const bookedRoomClass = "!bg-primary !border-primary !text-white";
const skeletonCardVisibility = [
  "",
  "",
  "!hidden md:!flex",
  "!hidden xl:!flex",
  "!hidden xl:!flex",
];

function UnassignedBookingDetails({ booking, showPhone }) {
  const name =
    booking.MemberCurrent?.FullName || booking.FullName || "Chưa xác định khách";
  const phone = [booking.MemberCurrent?.MobilePhone, booking.Phone]
    .map((value) => String(value ?? "").trim())
    .find((value) => value && value !== "0000000000");
  const description = booking.os?.Desc ?? booking.Desc;
  const note =
    typeof description === "string"
      ? (description.match(/^\s*Ghi chú:[ \t]*([^\r\n]*)/im)?.[1] ??
          description
            .split(/\r?\n/)
            .filter(
              (line) =>
                !/^\s*(?:Số lượng khách:|Tags:|TỰ ĐỘNG ĐẶT LỊCH)/i.test(line),
            )
            .join("\n"))
          .replace(/<\/?br\s*\/?\s*>/gi, "\n")
          .trim()
      : "";

  return (
    <div className="!mt-1 !w-full !min-w-0 !space-y-0.5 !break-words">
      <div className="!flex !min-w-0 !items-baseline !gap-1.5 !leading-4">
        <Text
          tagName="span"
          className="!min-w-0 !truncate !text-[13px] !font-semibold"
          tooltipClassName="break-words text-[13px]"
          tooltipMaxWidth={280}
        >
          {name}
        </Text>
        {showPhone && phone && (
          <span className="!shrink-0 !whitespace-nowrap !text-[11px] !font-medium !tabular-nums">
            {phone}
          </span>
        )}
      </div>
      {note && (
        <div className="!whitespace-pre-line !text-[11px] !leading-[14px]">
          <span className="!font-medium">Ghi chú</span> {note}
        </div>
      )}
    </div>
  );
}

function RoomMapSkeleton() {
  return [0, 1].map((floor) => (
    <div key={floor} className={floorPanelClass} aria-hidden="true">
      <div className="motion-safe:!animate-pulse">
        <div className={floorHeaderClass}>
          <div className="!h-8 !w-8 !shrink-0 !rounded-lg !bg-secondary" />
          <div className="!h-4 !w-24 !rounded !bg-secondary" />
          <div className="!ml-auto !h-6 !w-16 !rounded-full !bg-light" />
        </div>
        <div className={roomGridClass}>
          {skeletonCardVisibility.map((visibility, room) => (
            <div
              key={room}
              className={clsx(
                roomCardClass,
                "!flex !flex-col !justify-between !bg-light !p-3",
                visibility,
              )}
            >
              <div className="!flex !items-center !gap-2">
                <div className="!h-7 !w-7 !shrink-0 !rounded-lg !bg-secondary" />
                <div className="!h-2.5 !w-20 !rounded !bg-secondary" />
              </div>
              <div className="!space-y-1.5">
                <div className="!h-4 !w-24 !rounded !bg-secondary" />
                <div className="!h-2.5 !w-16 !rounded !bg-secondary" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  ));
}

const getTextToast = (status) =>
  status ? "Cập nhật lịch thành công !" : "Thêm mới lịch thành công !";

const secondMs = 1_000;

function RoomUsageTimer({ start }) {
  const startedAt = moment(start).valueOf();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!Number.isFinite(startedAt)) return;

    let timer;
    const update = () => {
      const currentTime = Date.now();
      setNow(currentTime);
      const elapsed = currentTime - startedAt;
      const delay = secondMs - (elapsed < 0 ? elapsed : elapsed % secondMs);
      timer = window.setTimeout(update, delay);
    };

    update();
    return () => window.clearTimeout(timer);
  }, [startedAt]);

  if (!Number.isFinite(startedAt)) return null;
  const seconds = Math.max(0, Math.floor((now - startedAt) / secondMs));
  const elapsed = [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");

  return (
    <time
      dateTime={`PT${seconds}S`}
      aria-label={`Thời gian đã dùng ${elapsed}`}
      className="!ml-auto !inline-flex !shrink-0 !items-center !gap-1 !whitespace-nowrap !text-[12px] !font-semibold !leading-4 !text-white !tabular-nums"
    >
      <Clock3 size={11} strokeWidth={1.75} aria-hidden="true" />
      {elapsed}
    </time>
  );
}

const checkStar = (item) => {
  if (item?.Member?.MobilePhone !== "0000000000") return "";
  return item?.IsNew ? "**" : "*";
};

const getClassWrap = (item) => {
  if (item?.Book) {
    if (item?.Book?.Status === "doing") {
      return "!bg-success !border-success !text-white";
    }
    if (item?.Book?.Status === "XAC_NHAN") {
      return bookedRoomClass;
    }
  } else {
    return "!bg-[#fffde0]";
  }
};

const getStatusClss = (Status, item) => {
  const isAuto =
    item?.Desc && item.Desc.toUpperCase().indexOf("TỰ ĐỘNG ĐẶT LỊCH");
  if (Status === "XAC_NHAN") {
    if (isAuto !== "" && isAuto > -1) return "primary1";
    return "primary";
  }
  if (Status === "CHUA_XAC_NHAN") {
    return "warning";
  }
  if (Status === "KHACH_KHONG_DEN") {
    return "danger";
  }
  if (Status === "KHACH_DEN") {
    return "info";
  }
  if (Status === "doing") {
    return "success";
  }
  if (Status === "done") {
    return "secondary";
  }
};

function CalendarKaraokePage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { isTelesales } = useContext(AppContext);
  const AuthCrStockID = useSelector(({ Auth }) => Auth.CrStockID);
  const stocks = useSelector(({ Auth }) => Auth.Stocks);
  const GlobalConfig = useSelector(({ JsonConfig }) => JsonConfig);
  const isQLDL = useSelector(({ Auth }) =>
    Auth.Groups?.some(
      (group) => group.Title.toUpperCase() === "QUẢN LÝ ĐẶT LỊCH",
    ),
  );
  const { pos_mng_pos_mng } = useRoles("pos_mng_pos_mng", AuthCrStockID);
  const stockOptions = pos_mng_pos_mng.StockRoles;
  const canViewDebt = !isTelesales && pos_mng_pos_mng.hasRight;

  const [isModal, setIsModal] = useState(false);
  const [isDebtOpen, setIsDebtOpen] = useState(false);
  const [isRoomSettingsOpen, setIsRoomSettingsOpen] = useState(false);
  const [initialValue, setInitialValue] = useState({});
  const [btnLoading, setBtnLoading] = useState({});
  const [telesalesService, setTelesalesService] = useState(null);
  const pickerConfirmRef = useRef(null);

  const onOpenModal = useCallback(
    (booking) => {
      setInitialValue({
        ...booking,
        StockID: booking?.StockID || AuthCrStockID,
      });
      setIsModal(true);
    },
    [AuthCrStockID],
  );

  const onHideModal = () => {
    setIsModal(false);
    setInitialValue({});
  };

  const checkout_time = Boolean(GlobalConfig?.Admin?.checkout_time);
  const today = moment().format("YYYY-MM-DD");
  const filters = {
    Status: ["XAC_NHAN", "DANG_THUC_HIEN", "THUC_HIEN_XONG"],
    MemberID: "",
    From: today,
    To: today,
    StockID: AuthCrStockID,
    StatusMember: "",
    StatusBook: "",
    StatusAtHome: "",
    Tags: "",
  };

  const roomBookings = useQuery({
    queryKey: ["ListCalendarRooms", { filters }],
    queryFn: async () => {
      let CrDate = new Date();
      const newFilters = {
        ...filters,
        IsMassage: checkout_time,
      };

      let data = await CalendarCrud.getBooking(newFilters);

      let { data: dataRooms } = await CalendarCrud.getConfigName(`room`);
      const rsRooms = dataRooms?.[0]?.Value
        ? JSON.parse(dataRooms[0].Value)
        : [];

      let dataBooks =
        data.books && Array.isArray(data.books)
          ? data.books
              .map((item) => {
                let TreatmentJson = item?.TreatmentJson
                  ? JSON.parse(item?.TreatmentJson)
                  : "";

                return {
                  ...item,
                  start: item.BookDate,
                  end: moment(item.BookDate)
                    .add(getCalendarRootMinutes(item.RootMinutes), "minutes")
                    .toDate(),
                  title: item.RootTitles,
                  className: `fc-event-solid-${getStatusClss(
                    item.Status,
                    item,
                  )}`,
                  MemberCurrent: {
                    FullName:
                      item?.IsAnonymous ||
                      item.Member?.MobilePhone === "0000000000"
                        ? item?.FullName
                        : item?.Member?.FullName,
                    MobilePhone:
                      item?.IsAnonymous ||
                      item.Member?.MobilePhone === "0000000000"
                        ? item?.Phone
                        : item?.Member?.MobilePhone,
                  },
                  isBook: true,
                  RoomID: TreatmentJson?.ID || TreatmentJson?.value || "",
                  RoomTitle: TreatmentJson?.label || "",
                };
              })
              .filter((item) => item.Status !== "TU_CHOI")
          : [];

      let dataBooksAuto =
        data.osList && Array.isArray(data.osList)
          ? data.osList.map((item) => {
              let obj = {
                ...item,
                ID: item?.os?.ID,
                Status: item?.os?.Status,
                AtHome: false,
                Member: item.member,
                MemberCurrent: {
                  FullName: item?.member?.FullName,
                  MobilePhone: item?.member?.MobilePhone,
                },
                start: item.os.BookDate,
                end: moment(item.os.BookDate)
                  .add(getCalendarRootMinutes(item.os.RootMinutes), "minutes")
                  .toDate(),
                BookDate: item.os.BookDate,
                title: item.os.Title,
                RootTitles: item.os.ProdService2 || item.os.ProdService,
                className: `fc-event-solid-${getStatusClss(item.os.Status)} ${
                  item?.os?.RoomStatus === "done" ? "!bg-stripes" : ""
                }`,
                RoomID: item?.os?.RoomID || "",
                RoomTitle: "",
              };
              let newRooms = [];
              if (rsRooms && rsRooms.length > 0) {
                for (let v1 of rsRooms) {
                  for (let v2 of v1?.ListRooms || []) {
                    newRooms = [...newRooms, ...(v2?.Children || [])];
                  }
                }
              }
              if (item?.os?.RoomID) {
                let index = newRooms.findIndex(
                  (x) =>
                    x.ID === item?.os?.RoomID || item?.os?.RoomID === x?.label,
                );
                if (index > -1) {
                  obj.RoomTitle = newRooms[index].label;
                  obj.RoomID = newRooms[index].ID;
                }
              }
              return obj;
            })
          : [];

      const allBookings = [...dataBooks, ...dataBooksAuto];
      const unassignedBookings = allBookings
        .filter(({ RoomID }) =>
          ["", "0"].includes(String(RoomID || "").trim()),
        )
        .sort((a, b) => new Date(a.BookDate) - new Date(b.BookDate));

      const currentBooks = allBookings.filter(
        (book) =>
          (!book.os || book.Status !== "done") &&
          moment(CrDate).isAfter(book.start),
      );

      let Rooms = [];

      if (AuthCrStockID) {
        let index =
          rsRooms &&
          rsRooms.findIndex((x) => Number(x.StockID) === Number(AuthCrStockID));
        if (
          index > -1 &&
          rsRooms[index].ListRooms &&
          rsRooms[index].ListRooms.length > 0
        ) {
          Rooms = rsRooms[index].ListRooms.map((x) => ({
            label: x.label,
            groupid: x.ID,
            options:
              x.Children && x.Children.length > 0
                ? x.Children.map((o) => {
                    let obj = {
                      ID: o.ID,
                      label: o.label,
                      value: o.ID,
                      Books: [],
                      Book: null,
                      NextBooks: [],
                    };
                    obj.Books = currentBooks
                      .filter((book) => book.RoomID && book.RoomID === o.ID)
                      .sort(
                        (a, b) => new Date(a.BookDate) - new Date(b.BookDate),
                      );
                    obj.Book = obj.Books[0] || null;

                    let RoomNextBooks = [...(dataBooks || [])]
                      .filter(
                        (x) =>
                          x.RoomID &&
                          x.RoomID === o.ID &&
                          (moment(
                            moment(CrDate).format("YYYY-MM-DD HH:mm"),
                            "YYYY-MM-DD HH:mm",
                          ).isBetween(
                            moment(moment(x.start, "YYYY-MM-DD HH:mm")),
                            moment(moment(x.end, "YYYY-MM-DD HH:mm")),
                            null,
                            "[]",
                          ) ||
                            moment(
                              moment(CrDate).format("YYYY-MM-DD HH:mm"),
                              "YYYY-MM-DD HH:mm",
                            ).diff(
                              moment(moment(x.start, "YYYY-MM-DD HH:mm")),
                              "minutes",
                            ) <= 0),
                      )
                      .filter((x) => x.ID !== obj.Book?.ID);

                    if (obj.Book && obj.Book?.os) {
                      RoomNextBooks = RoomNextBooks.filter(
                        (x) =>
                          !moment(
                            moment(x.start).format("YYYY-MM-DD HH:mm"),
                            "YYYY-MM-DD HH:mm",
                          ).isBetween(
                            moment(
                              moment(obj.Book?.BookDate, "YYYY-MM-DD HH:mm"),
                            ),
                            moment(
                              moment(
                                obj.Book?.BookDate,
                                "YYYY-MM-DD HH:mm",
                              ).add(obj.Book?.os.RootMinutes || 90, "minutes"),
                            ),
                            null,
                            "()",
                          ),
                      );
                    }

                    obj.NextBooks = RoomNextBooks.sort(
                      (a, b) => new Date(a.BookDate) - new Date(b.BookDate),
                    );
                    return obj;
                  })
                : [],
          }));
        }
      }

      return {
        Rooms,
        unassignedBookings,
      };
    },
  });

  const { data, isFetching, isLoading, isError, refetch } = roomBookings;
  const unassignedBookings = data?.unassignedBookings || [];
  const roomGroups = data?.Rooms || [];
  const groups = unassignedBookings.length
    ? [
        {
          groupid: "unassigned",
          label: "Chưa chọn phòng",
          isUnassigned: true,
          options: unassignedBookings.map((booking) => ({
            ID: `${booking.os ? "os" : "book"}-${booking.ID}`,
            Book: booking,
          })),
        },
        ...roomGroups,
      ]
    : roomGroups;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("calendar-karaoke-open");
    return () => root.classList.remove("calendar-karaoke-open");
  }, []);

  useEffect(() => {
    const host = window.top;
    const newBook = (booking) => onOpenModal(booking);
    const calendarRefetch = () => refetch();
    host.NewBook = newBook;
    host.calendarRefetch = calendarRefetch;
    return () => {
      if (host.NewBook === newBook) delete host.NewBook;
      if (host.calendarRefetch === calendarRefetch) delete host.calendarRefetch;
    };
  }, [onOpenModal, refetch]);

  const {
    onSubmitBooking,
    onFinish,
    onDeleteBooking,
  } = createKaraokeBookingHandlers({
    AuthCrStockID,
    GlobalConfig,
    ListCalendars: roomBookings,
    checkStar,
    filters,
    getStatusClss,
    getTextToast,
    initialValue,
    isMultipleMembers: GlobalConfig?.Admin?.isMultipleMembersBook,
    onHideModal,
    pickerConfirmRef,
    queryClient,
    setBtnLoading,
  });

  return (
    <main className="!flex !h-screen supports-[height:100dvh]:!h-[100dvh] !w-full !flex-col !bg-white">
      <header className="!flex !shrink-0 !flex-wrap !items-center !justify-between !gap-3 !border-b !border-gray-200 !bg-white !px-5 !py-4">
        <div className="!flex !min-w-0 !items-center !gap-3">
          <div className="!flex !h-11 !w-11 !shrink-0 !items-center !justify-center !rounded-xl !bg-primary-light !text-primary">
            <Building2 size={22} aria-hidden="true" />
          </div>
          <h1 className="!m-0 !text-[18px] !font-bold !text-gray-800">
            Sơ đồ phòng
          </h1>
        </div>
        <div className="!flex !flex-wrap !items-center !gap-2">
          {!isTelesales && isQLDL && stockOptions.length > 1 && (
            <Select
              aria-label="Chọn cơ sở"
              placeholder="Chọn cơ sở"
              options={stockOptions}
              value={stockOptions.find(
                (stock) => Number(stock.ID) === Number(AuthCrStockID),
              )}
              onChange={(stock) =>
                dispatch(setCrStockID({ CrStockID: stock.value }))
              }
              menuPosition="fixed"
              menuPortalTarget={document.body}
              styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
              className="select-control select-control-solid w-[165px] md:w-[230px] font-medium"
              classNamePrefix="select"
            />
          )}
          <button
            type="button"
            aria-label="Làm mới sơ đồ phòng"
            className="!flex !h-11 !w-11 !items-center !justify-center !rounded-[4px] !text-primary disabled:!opacity-50"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              size={20}
              className={clsx(isFetching && "motion-safe:!animate-spin")}
              aria-hidden="true"
            />
          </button>

          <div className="!flex !flex-wrap !items-center !gap-2">
            <button
              onClick={() => onOpenModal()}
              type="button"
              className="!h-11 !rounded-[4px] !bg-primary !px-4 !text-white text-[14px]"
            >
              Tạo đặt lịch
            </button>
            {!isTelesales && (
              <>
                {canViewDebt && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    className="text-[14px] !h-11 !whitespace-nowrap !rounded-[4px] !bg-danger-light !px-4 !text-danger hover:!bg-danger hover:!text-white focus-visible:!ring-2 focus-visible:!ring-danger focus-visible:!ring-offset-2"
                    onClick={() => setIsDebtOpen(true)}
                  >
                    Công nợ
                  </button>
                )}
                <PickerReportKaraoke>
                  {({ open }) => (
                    <button
                      type="button"
                      className="text-[14px] !h-11 !whitespace-nowrap !rounded-[4px] !bg-primary-light !px-4 !text-primary hover:!bg-primary hover:!text-white focus-visible:!ring-2 focus-visible:!ring-primary focus-visible:!ring-offset-2"
                      onClick={open}
                    >
                      Thống kê
                    </button>
                  )}
                </PickerReportKaraoke>

                <button
                  type="button"
                  aria-label="Cài đặt phòng"
                  aria-haspopup="dialog"
                  title="Cài đặt phòng"
                  className="!flex !h-11 !w-11 !items-center !justify-center !rounded-[4px] !bg-primary-light !text-primary"
                  onClick={() => setIsRoomSettingsOpen(true)}
                >
                  <Settings size={20} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="!sr-only" role="status">
        {isLoading ? "Đang tải sơ đồ phòng" : ""}
      </div>
      <div
        className="!min-h-0 !flex-1 !space-y-6 !overflow-y-auto !overscroll-contain !bg-[#F5F7FB] !p-4 lg:!p-6"
        aria-busy={isLoading}
      >
        {isError && (
          <p role="alert" className="!m-0 !text-danger">
            Không tải được sơ đồ phòng. Vui lòng thử làm mới.
          </p>
        )}
        {isLoading && <RoomMapSkeleton />}
        {!isLoading && (
          <>
            {groups.map(
              (gr, index) => (
                <section
                  aria-label={gr.isUnassigned ? gr.label : undefined}
                  className={floorPanelClass}
                  key={gr.groupid || index}
                >
                  <div className={floorHeaderClass}>
                    <div className="!flex !h-8 !w-8 !shrink-0 !items-center !justify-center !rounded-lg !bg-primary-light !text-primary">
                      <Building2 size={16} aria-hidden="true" />
                    </div>
                    <h2 className="!m-0 !min-w-0 !flex-1 !break-words !text-[15px] !font-semibold !leading-5 !text-gray-800">
                      {gr.label}
                    </h2>
                    {!gr.isUnassigned && (
                      <span className="!shrink-0 !rounded-full !bg-gray-100 !px-3 !py-1 !text-[12px] !font-medium !text-gray-600">
                        {gr.options?.length || 0} phòng
                      </span>
                    )}
                  </div>
                  <div className={roomGridClass}>
                    {gr.options &&
                      gr.options.map((room, i) => (
                        <div
                          className={clsx(
                            gr.isUnassigned
                              ? "!min-w-0 !rounded-xl"
                              : roomCardClass,
                            roomGradientClass,
                            "!relative !isolate !flex !flex-col !overflow-hidden !border-0 !shadow-sm !transition-shadow hover:!shadow-md focus-within:!ring-2 focus-within:!ring-primary/30",
                            room.label?.toLowerCase().includes("bảo trì")
                              ? "!bg-danger !text-white"
                              : (room.Book && getClassWrap({ Book: room.Book })) ||
                                "!bg-secondary !text-[#3F4254]",
                          )}
                          key={room.ID || i}
                        >
                          <button
                            type="button"
                            disabled={Boolean(
                              gr.isUnassigned &&
                                room.Book?.os &&
                                (isTelesales || !room.Book.os.MemberID),
                            )}
                            className={clsx(
                              "!relative !z-10 !flex !w-full !flex-1 !flex-col !items-stretch !border-0 !bg-transparent !text-left !text-inherit !transition-colors hover:!bg-white/5 focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-primary",
                              gr.isUnassigned
                                ? "!min-h-[145px] !gap-2 !p-2.5"
                                : "!min-h-[90px] !justify-between !gap-3 !p-3",
                            )}
                            onClick={() => {
                              if (!room?.Book) {
                                onOpenModal({
                                  TreatmentJson: {
                                    label: room.label,
                                    value: room.value,
                                  },
                                });
                              } else {
                                if (room?.Book?.os) {
                                  if (isTelesales) return;
                                  if (isTelesales) {
                                    setTelesalesService(room.Book);
                                  } else {
                                    window.top.location.href = `/admin/?mdl=store&act=sell#mp:${room?.Book?.os?.MemberID}`;
                                  }
                                } else {
                                  onOpenModal(room.Book);
                                }
                              }
                            }}
                          >
                            <div className="!flex !items-center !gap-2">
                              <span className="!inline-flex !h-7 !w-7 !shrink-0 !items-center !justify-center !rounded-lg !bg-white/15 !ring-1 !ring-inset !ring-white/20">
                                {room.Book?.Status === "doing" ? (
                                  <DoorClosed
                                    size={17}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <DoorOpen
                                    size={17}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                              <span className="!min-w-0 !text-[10px] !font-medium !uppercase !leading-tight !tracking-wider !opacity-80">
                                Phòng karaoke
                              </span>
                              {room.Book?.Status === "doing" &&
                                room.Book.start && (
                                  <RoomUsageTimer start={room.Book.start} />
                                )}
                            </div>
                            {gr.isUnassigned && room.Book && (
                              <UnassignedBookingDetails
                                booking={room.Book}
                                showPhone={
                                  !GlobalConfig?.Admin?.PosHidePhoneCalendar
                                }
                              />
                            )}
                            <div
                              className={clsx(
                                "!flex !flex-wrap !items-end !justify-between !gap-2",
                                gr.isUnassigned && "!mt-auto",
                              )}
                            >
                              <div className="!min-w-0 !flex-1">
                                {room.label && (
                                  <div className="!break-words !text-[15px] !font-semibold !leading-5 !tracking-wide">
                                    {room.label}
                                  </div>
                                )}
                                <div className="!mt-0.5 !text-[10px] !font-medium !leading-4 !opacity-80">
                                  {room.Book
                                    ? room.Book.Status === "doing"
                                      ? "Đang sử dụng"
                                      : "Có lịch"
                                    : "Phòng trống"}
                                </div>
                              </div>
                              {room.Book?.start && (
                                <div className="!shrink-0 !text-right">
                                  <div className="!text-[9px] !font-medium !uppercase !leading-4 !tracking-wider !opacity-70">
                                    Giờ vào
                                  </div>
                                  <div
                                    className={clsx(
                                      "!font-semibold !tracking-wide !tabular-nums",
                                      gr.isUnassigned
                                        ? "!text-[13px] !leading-4"
                                        : "!text-[16px] !leading-5",
                                    )}
                                  >
                                    {moment(room.Book.start).format("HH:mm")}
                                  </div>
                                </div>
                              )}
                            </div>
                          </button>
                          {room.NextBooks?.length > 0 && (
                            <div className="!relative !z-10 !mx-3 !border-t !border-white/20 !py-2">
                              <div className="!flex !flex-wrap !items-center !gap-1.5">
                                {room.NextBooks.map((booking) => (
                                  <button
                                    type="button"
                                    className={clsx(
                                      "!inline-flex !items-center !gap-1 !rounded-md !border-0 !px-2 !py-0.5 !text-[11px] !font-semibold !leading-5 !tabular-nums !ring-1 !ring-inset !ring-white/20 focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-primary",
                                      room.Book
                                        ? "!bg-white/20 !text-inherit !transition-colors hover:!bg-white/30"
                                        : [bookedRoomClass, roomGradientClass, "hover:!brightness-110"],
                                    )}
                                    key={booking.ID}
                                    onClick={() => onOpenModal(booking)}
                                  >
                                    <ArrowRight
                                      size={11}
                                      className="!opacity-70"
                                      aria-hidden="true"
                                    />
                                    {moment(booking.start).format("HH:mm")}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </section>
              ),
            )}
            {!isError && !roomGroups.length && (
              <p className="!m-0 !text-gray-600">Cơ sở này chưa có phòng.</p>
            )}
          </>
        )}
      </div>

      <Modal
        show={isDebtOpen && canViewDebt}
        onHide={() => setIsDebtOpen(false)}
        aria-labelledby="karaoke-debt-title"
        dialogClassName="!m-0 !h-full !w-full !max-w-none"
        contentClassName="!h-full !rounded-none !border-0"
        animation={false}
      >
        <Modal.Header className="!items-center !justify-between !px-4 !py-2">
          <Modal.Title id="karaoke-debt-title">Công nợ</Modal.Title>
          <button
            type="button"
            aria-label="Đóng công nợ"
            className="!flex !h-11 !w-11 !items-center !justify-center !rounded-[4px] !text-primary hover:!bg-primary-light focus-visible:!ring-2 focus-visible:!ring-primary"
            onClick={() => setIsDebtOpen(false)}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </Modal.Header>
        {isDebtOpen && canViewDebt && (
          <PickerKaraokeDebt
            key={AuthCrStockID}
            stockID={AuthCrStockID}
            stockOptions={stockOptions}
          />
        )}
      </Modal>
      <ModalTelesalesService
        os={telesalesService?.os}
        staffs={telesalesService?.staffs}
        onHide={() => setTelesalesService(null)}
      />
      <ModalCalendarKaraoke
        TimeOpen={GlobalConfig?.APP?.Working?.TimeOpen || "00:00:00"}
        TimeClose={GlobalConfig?.APP?.Working?.TimeClose || "23:59:00"}
        show={isModal}
        onHide={onHideModal}
        onSubmit={onSubmitBooking}
        onFinish={onFinish}
        onDelete={onDeleteBooking}
        btnLoading={btnLoading}
        initialValue={initialValue}
        isTelesales={isTelesales}
      />
      <ModalRoom
        show={isRoomSettingsOpen && !isTelesales}
        onHide={() => setIsRoomSettingsOpen(false)}
        AuthCrStockID={AuthCrStockID}
        StocksList={stocks?.filter((stock) => stock.ParentID !== 0) || []}
      />
      <PickerConfirmCheckin
        ref={pickerConfirmRef}
        getStatusClss={getStatusClss}
        getTextToast={getTextToast}
        onHideModal={onHideModal}
        filters={filters}
        checkStar={checkStar}
        initialValue={initialValue}
      />
    </main>
  );
}

export default CalendarKaraokePage;
