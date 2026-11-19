import { useContext, useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import listPlugin from "@fullcalendar/list";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import ModalCalendar from "../../../components/ModalCalendar/ModalCalendar";
import ModalCalendarKaraoke from "../../../components/ModalCalendar/ModalCalendarKaraoke";
import ModalCalendarNola from "../../../components/ModalCalendar/ModalCalendarNola";
import SidebarCalendar from "../../../components/SidebarCalendar/SidebarCalendar";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { validateBooking } from "../../../helpers/validateBooking";
import { getCalendarRoomOption } from "../../../helpers/getCalendarRoomOption";
import { getDayCalendarMinWidth } from "../../../helpers/getDayCalendarMinWidth";
import { getOvernightCalendarHours } from "../../../helpers/getOvernightCalendarHours";
import "../../../_assets/sass/pages/_calendar.scss";
import CalendarCrud from "./_redux/CalendarCrud";
import { useWindowSize } from "../../../hooks/useWindowSize";
import { AppContext } from "../../App";
import ModalCalendarLock from "../../../components/ModalCalendarLock/ModalCalendarLock";
import scrollGridPlugin from "@fullcalendar/scrollgrid";
import { useQuery, useQueryClient } from "react-query";
import Swal from "sweetalert2";
import Select from "react-select";

import moment from "moment";
import { getCalendarRootMinutes } from "../../../helpers/getCalendarRootMinutes";
import "moment/locale/vi";
import ModalRoom from "../../../components/ModalRoom/ModalRoom";
import clsx from "clsx";
import DateTimePicker from "../../../shared/DateTimePicker/DateTimePicker";
import { Dropdown } from "react-bootstrap";
import PickerSettingCalendar from "../../../components/PickerSettingCalendar/PickerSettingCalendar";
import {
  PickerCalendarClass,
  PickerBookingStatus,
  PickerCalendarRooms,
  PickerCalendarOnlyRooms,
  PickerCalendarStaffsSort,
  PickerCareSchedule,
  PickerClass,
  PickerConfirmCheckin,
  PickerControlBookOnline,
  PickerRatingService,
  PickerSettingBookOnline,
} from "./components";
import { useRoles } from "../../../hooks/useRoles";
import { setCrStockID } from "../Auth/_redux/authSlice";
import ArrayHelpers from "../../../helpers/ArrayHelpers";
import { isEqual, omit } from "lodash";
import ModalRoomAdv from "../../../components/ModalRoom/ModalRoomAdv";
import ModalTelesalesService from "./components/ModalTelesalesService";

moment.locale("vi");

const viLocales = {
  code: "vi",
  week: {
    dow: 0, // Sunday is the first day of the week.
    doy: 6, // The week that contains Jan 1st is the first week of the year.
  },
  buttonText: {
    prev: "Tháng trước",
    next: "Tháng sau",
    today: "Hôm nay",
    month: "Tháng",
    week: "Tuần",
    day: "Ngày",
    list: "Danh sách",
    timeGridWeek: "Tuần",
  },
  weekText: "Sm",
  allDayText: "Cả ngày",
  moreLinkText: "Xem thêm",
  noEventsText: "Không có dịch vụ",
};

const formatTimeOpenClose = ({ Text, InitialTime, Date }) => {
  let Times = {
    ...InitialTime,
    TimeAdd: 0,
  };

  let CommonTime = Array.from(Text.matchAll(/\[([^\][]*)]/g), (x) => x[1]);

  if (CommonTime && CommonTime.length > 0) {
    let CommonTimeJs = CommonTime[0].split(";");
    Times.TimeOpen = CommonTimeJs[0];
    Times.TimeClose = CommonTimeJs[1];
    if (CommonTimeJs.length > 1) {
      Times.TimeAdd = Number(CommonTimeJs[2]);
    }
  }

  let PrivateTime = Array.from(Text.matchAll(/{+([^}]+)}+/g), (x) => x[1]);
  PrivateTime = PrivateTime.filter((x) => x.split(";").length > 2).map((x) => ({
    DayName: x.split(";")[0],
    TimeOpen: x.split(";")[1],
    TimeClose: x.split(";")[2],
    TimeAdd: x.split(";").length > 2 ? Number(x.split(";")[3]) : 0,
  }));
  if (Date) {
    let index = PrivateTime.findIndex(
      (x) => x.DayName === moment(Date, "DD/MM/YYYY").format("ddd"),
    );

    if (index > -1) {
      Times.TimeOpen = PrivateTime[index].TimeOpen;
      Times.TimeClose = PrivateTime[index].TimeClose;
      Times.TimeAdd = PrivateTime[index].TimeAdd;
    }
  }

  return Times;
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
  if (Status === "TU_CHOI") {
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

function CalendarPage(props) {
  const isCalendarKaraoke = Boolean(
    window?.top?.GlobalConfig?.Admin?.isCalendarKaraoke,
  );
  const BookingModal = isCalendarKaraoke
    ? ModalCalendarKaraoke
    : window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet
    ? ModalCalendarNola
    : ModalCalendar;
  const queryClient = useQueryClient();
  const dispatch = useDispatch();

  const {
    AuthCrStockID,
    GTimeOpen,
    GTimeClose,
    StocksList,
    isRooms,
    isRooms_nang_cao,
    Stocks,
    SettingBookOnline,
    lop_hoc_pt,
    GlobalConfig,
    isQLDL,
  } = useSelector(({ Auth, JsonConfig }) => ({
    isQLDL: Auth?.Groups?.some(
      (x) => x.Title.toUpperCase() === "QUẢN LÝ ĐẶT LỊCH",
    ),
    AuthCrStockID: Auth.CrStockID,
    StocksList: Auth?.Stocks.filter((x) => x.ParentID !== 0),
    GTimeOpen: JsonConfig?.APP?.Working?.TimeOpen || "00:00:00",
    GTimeClose: JsonConfig?.APP?.Working?.TimeClose || "23:59:00",
    isRooms: JsonConfig?.Admin?.isRooms,
    isRooms_nang_cao: JsonConfig?.Admin?.isRooms_nang_cao,
    SettingBookOnline: JsonConfig?.Admin?.SettingBookOnline,
    lop_hoc_pt: JsonConfig?.Admin?.lop_hoc_pt,
    GlobalConfig: JsonConfig,
    StockRights: Auth?.StockRights || [],
    Stocks: Auth?.Stocks
      ? Auth?.Stocks.filter((x) => x.ParentID !== 0).map((o) => ({
          ...o,
          value: o.ID,
          label: o.Title,
        }))
      : [],
  }));

  let isMultipleMembers = GlobalConfig?.Admin?.isMultipleMembersBook;

  let { pos_mng_pos_mng } = useRoles(["pos_mng_pos_mng"], AuthCrStockID);

  let optionsCalendar = [
    {
      value: "dayGridMonth",
      icon: "fa-calendar-alt !text-[#2196f3]",
      label: "Theo Tháng",
      hidden: false,
    },
    {
      value: "timeGridWeek",
      icon: "fa-calendar-week !text-[#3699ff]",
      label: "Theo Tuần",
      hidden: false,
    },
    {
      value: "timeGridDay",
      icon: "fa-calendar-day !text-[#8950fc]",
      label: "Theo Ngày",
      hidden: false,
    },
    {
      value: "listWeek",
      icon: "fa-list !text-[#1bc5bd]",
      label: "Danh sách",
      hidden: false,
    },
    {
      value: "resourceTimeGridDay",
      icon: "fa-users !text-[#3699ff]",
      label: "Nhân viên",
      hidden: false,
    },
    {
      value: "resourceTimelineDay",
      icon: "fa-door-open !text-[#8950fc]",
      label: "Buồng / Phòng",
      hidden: !isRooms,
    },
  ];

  const [TimeOpen, setTimeOpen] = useState(GTimeOpen);
  const [TimeClose, setTimeClose] = useState(GTimeClose);
  const [closedOvernightRanges, setClosedOvernightRanges] = useState([]);

  const [isModal, setIsModal] = useState(false);
  const [btnLoading, setBtnLoading] = useState({
    isBtnBooking: false,
    isBtnDelete: false,
  });
  const [isFilter, setIsFilter] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("calendarSidebarCollapsed") === "true";
    } catch {
      return false;
    }
  });

  const [filters, setFilters] = useState({
    Status: [
      "XAC_NHAN",
      "XAC_NHAN_TU_DONG",
      "CHUA_XAC_NHAN",
      ...(!GlobalConfig?.Admin?.isAdminBooks && !isQLDL
        ? ["DANG_THUC_HIEN"]
        : []),
      ...(GlobalConfig?.Admin?.PosStatus
        ? [...GlobalConfig?.Admin?.PosStatus].filter((x) =>
            isQLDL ? x !== "DANG_THUC_HIEN" && x !== "THUC_HIEN_XONG" : true,
          )
        : []),
      // "THUC_HIEN_XONG",
    ].filter((x) =>
      GlobalConfig?.Admin?.PosStatusHidden &&
      GlobalConfig?.Admin?.PosStatusHidden.length > 0
        ? !GlobalConfig?.Admin?.PosStatusHidden?.includes(x)
        : true,
    ),
    StockID: AuthCrStockID,
    Tags: "",
  });

  const [topCalendar, setTopCalendar] = useState({
    type:
      GlobalConfig?.Admin?.PosActiveCalendar &&
      optionsCalendar.filter(
        (x) => x.value === GlobalConfig?.Admin?.PosActiveCalendar,
      ).length > 0
        ? optionsCalendar.filter(
            (x) => x.value === GlobalConfig?.Admin?.PosActiveCalendar,
          )[0]
        : {
            value: "resourceTimeGridDay",
            label: "Nhân viên",
          },
    day: moment().toDate(),
  });

  const [initialValue, setInitialValue] = useState({});
  const [telesalesService, setTelesalesService] = useState(null);

  const [headerTitle, setHeaderTitle] = useState("");
  const [isModalLock, setIsModalLock] = useState(false);
  const [isModalRoom, setIsModalRoom] = useState(false);
  const { width } = useWindowSize();

  const [ListLock, setListLock] = useState({
    ListLocks: [],
  });

  const [btnLoadingLock, setBtnLoadingLock] = useState(false);

  const calendarRef = useRef("");
  const CalendarRoomsRef = useRef(null);
  const CalendarOnlyRoomsRef = useRef(null);
  const CalendarClassRef = useRef(null);
  const pickerConfirmRef = useRef(null);

  const { isTelesales } = useContext(AppContext);

  useEffect(() => {
    calendarRef.current?.getApi()?.updateSize();
    try {
      localStorage.setItem(
        "calendarSidebarCollapsed",
        String(isSidebarCollapsed),
      );
    } catch {
      // Keep the toggle usable when browser storage is unavailable.
    }
  }, [isSidebarCollapsed]);

  useEffect(() => {
    if (GlobalConfig?.Admin?.PosActiveCalendar) {
      if (GlobalConfig?.Admin?.PosActiveCalendar === "PickerCalendarRooms") {
        CalendarRoomsRef?.current?.open();
      }
      if (
        isCalendarKaraoke &&
        GlobalConfig?.Admin?.PosActiveCalendar === "PickerCalendarOnlyRooms"
      ) {
        CalendarOnlyRoomsRef?.current?.open();
      }
      if (GlobalConfig?.Admin?.PosActiveCalendar === "PickerCalendarClass") {
        CalendarClassRef?.current?.open();
      }
    }
  }, [
    CalendarRoomsRef,
    CalendarOnlyRoomsRef,
    CalendarClassRef,
    isCalendarKaraoke,
    GlobalConfig?.Admin?.PosActiveCalendar,
  ]);

  useEffect(() => {
    if (topCalendar?.type?.value === "resourceTimeGridDay") {
      setFilters((prevState) => ({
        ...prevState,
        Status: prevState.Status
          ? [
              ...new Set([
                ...prevState.Status,
                "XAC_NHAN",
                "XAC_NHAN_TU_DONG",
                "CHUA_XAC_NHAN",
                ...(!GlobalConfig?.Admin?.isAdminBooks && !isQLDL
                  ? ["DANG_THUC_HIEN"]
                  : []),
                ...(GlobalConfig?.Admin?.PosStatus
                  ? [...GlobalConfig?.Admin?.PosStatus].filter((x) =>
                      isQLDL
                        ? x !== "DANG_THUC_HIEN" && x !== "THUC_HIEN_XONG"
                        : true,
                    )
                  : []),
              ]),
            ].filter((x) =>
              GlobalConfig?.Admin?.PosStatusHidden &&
              GlobalConfig?.Admin?.PosStatusHidden.length > 0
                ? !GlobalConfig?.Admin?.PosStatusHidden?.includes(x)
                : true,
            )
          : prevState.Status,
      }));
    } else {
      setFilters((prevState) => ({
        ...prevState,
        Status: prevState.Status
          ? prevState.Status.filter((x) => x !== "THUC_HIEN_XONG")
          : prevState.Status,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topCalendar?.type]);

  useEffect(() => {
    if (calendarRef?.current?.getApi()) {
      let calendarApi = calendarRef.current.getApi();
      calendarApi.changeView(topCalendar?.type?.value);
    }
  }, [topCalendar?.type, calendarRef]);

  useEffect(() => {
    if (calendarRef.current) {
      const calendarApi = calendarRef.current.getApi();
      calendarApi.gotoDate(topCalendar?.day);
    }
  }, [topCalendar?.day, calendarRef]);

  useEffect(() => {
    const params = new URLSearchParams(window.top.location.search);
    const action = params.get("action");

    if (action === "cai-dat-khoa-lich") {
      setIsModalLock(true);
    }
  }, []);

  useEffect(() => {
    let params = {
      From: moment(moment(topCalendar?.day, "YYYY-MM-DD")),
      To: moment(moment(topCalendar?.day, "YYYY-MM-DD")),
    };

    switch (topCalendar?.type?.value) {
      case "dayGridMonth":
        params.From = params.From.startOf("month").format("YYYY-MM-DD");
        params.To = params.To.endOf("month").format("YYYY-MM-DD");
        break;

      case "timeGridWeek":
        params.From = params.From.format("YYYY-MM-DD");
        params.To = params.To.add(6, "day").format("YYYY-MM-DD");
        break;
      case "listWeek":
        params.From = params.From.format("YYYY-MM-DD");
        params.To = params.To.add(6, "day").format("YYYY-MM-DD");
        break;
      default:
        params.From = params.From.format("YYYY-MM-DD");
        params.To = params.To.format("YYYY-MM-DD");
    }
    setFilters((prevState) => ({ ...prevState, ...params }));
  }, [topCalendar]);

  const Staffs = useQuery({
    queryKey: ["CalendarsStaffs", { AuthCrStockID, Type: topCalendar?.type }],
    queryFn: async () => {
      const { data } = await CalendarCrud.getStaffs({
        StockID: AuthCrStockID,
        All: true,
        byStockID:
          window?.top?.GlobalConfig?.Admin?.calendar_staff_filter_bystock || "",
      });

      const newData =
        Array.isArray(data) && data.length > 0
          ? data.map((item) => ({
              ...item,
              id: item.id,
              title: item.text,
              order: item?.source?.Order || 0,
            }))
          : [];

      return [{ id: 0, title: "Chưa chọn nhân viên", order: 0 }, ...newData];
    },
    enabled: Boolean(topCalendar?.day),
  });

  const addStaffs = (newStaffs) => {
    queryClient.setQueryData(
      ["CalendarsStaffs", { AuthCrStockID, Type: topCalendar?.type }],
      (oldData) => {
        if (!oldData) return newStaffs;
        return [...oldData, ...newStaffs];
      },
    );
  };

  useEffect(() => {
    if (calendarRef?.current?.getApi()) {
      let calendarApi = calendarRef.current.getApi();
      setHeaderTitle(calendarApi.currentDataManager.data?.viewTitle);
    }
  }, [calendarRef]);

  // Dùng chuỗi KeySEO làm dependency: Stocks là mảng mới mỗi render, dễ gây lặp setState.
  const stockWorkingHours = Stocks.find(
    (stock) => stock.ID === Number(AuthCrStockID),
  )?.KeySEO;

  useEffect(() => {
    setClosedOvernightRanges([]);
    if (stockWorkingHours) {
      const StockI = stockWorkingHours;
      const getHours = (date) =>
        formatTimeOpenClose({
          Text: StockI,
          InitialTime: { TimeOpen: GTimeOpen, TimeClose: GTimeClose },
          Date: moment(date).format("DD/MM/YYYY"),
        });
      const days = [];
      // Tính từng ngày đang xem, kèm ca của hôm trước để lấy phần gối sau 00:00.
      for (
        const day = moment(filters.From || topCalendar.day).startOf("day");
        day.isSameOrBefore(moment(filters.To || topCalendar.day), "day");
        day.add(1, "day")
      ) {
        const today = getHours(day);
        const overnight = getOvernightCalendarHours(
          day,
          today,
          getHours(day.clone().subtract(1, "day")),
        );
        days.push({ today, overnight });
      }
      // Chỉ dùng luồng mới khi ngày hiện tại hoặc ngày trước có ca qua đêm.
      if (days.some((day) => day.overnight)) {
        const hours = days.map(
          ({ today, overnight }) =>
            overnight || {
              TimeOpen: moment(today.TimeOpen, "HH:mm:ss")
                .subtract(today.TimeAdd || 0, "minutes")
                .format("HH:mm:ss"),
              TimeClose: moment(today.TimeClose, "HH:mm:ss")
                .add(today.TimeAdd || 0, "minutes")
                .format("HH:mm:ss"),
            },
        );
        // Lịch tuần dùng chung trục giờ nên lấy khoảng bao phủ các ngày đang xem.
        setTimeOpen(hours.map((day) => day.TimeOpen).sort()[0]);
        setTimeClose(
          hours
            .map((day) => day.TimeClose)
            .sort()
            .pop(),
        );
        setClosedOvernightRanges(
          hours.flatMap((day) => day.closedRanges || []),
        );
        return;
      }
      let TimesObj = formatTimeOpenClose({
        Text: StockI,
        InitialTime: {
          TimeOpen: GTimeOpen,
          TimeClose: GTimeClose,
        },
        Date: moment(topCalendar.day).format("DD/MM/YYYY"),
      });

      let newTimeOpen = moment(TimesObj.TimeOpen, "HH:mm:ss");

      setTimeOpen(
        moment()
          .set({
            hour: newTimeOpen.get("hour"),
            minute: newTimeOpen.get("minute"),
            second: newTimeOpen.get("second"),
          })
          .subtract(TimesObj?.TimeAdd || 0, "minutes")
          .format("HH:mm:ss"),
      );
      let newTimeClose = moment(TimesObj.TimeClose, "HH:mm:ss");
      setTimeClose(
        moment()
          .set({
            hour: newTimeClose.get("hour"),
            minute: newTimeClose.get("minute"),
            second: newTimeClose.get("second"),
          })
          .add(TimesObj?.TimeAdd || 0, "minutes")
          .format("HH:mm:ss"),
      );
    }
  }, [
    stockWorkingHours,
    GTimeOpen,
    GTimeClose,
    topCalendar.day,
    filters.From,
    filters.To,
  ]);

  // Khoảng nghỉ không cho đặt lịch; đúng giờ mở cửa thì được phép click.
  const isClosedOvernight = (date) =>
    closedOvernightRanges.some(({ start, end }) => date >= start && date < end);

  useEffect(() => {
    if (isQLDL) {
      setFilters((prevState) => ({
        ...prevState,
        StockID: AuthCrStockID,
      }));
    }
  }, [AuthCrStockID, isQLDL]);

  const ListRooms = useQuery({
    queryKey: ["ListRooms", AuthCrStockID],
    queryFn: async () => {
      let { data } = await CalendarCrud.getConfigName(`room`);
      let rs = [
        {
          RoomTitle: "Room Trống",
          id: 0,
          title: "Chưa chọn Room",
        },
      ];
      if (data && data.length > 0) {
        const result = JSON.parse(data[0].Value);
        let indexStock = result.findIndex((x) => x.StockID === AuthCrStockID);
        if (indexStock > -1 && result[indexStock]) {
          if (
            result[indexStock].ListRooms &&
            result[indexStock].ListRooms.length > 0
          ) {
            for (let Room of result[indexStock].ListRooms) {
              if (Room.Children && Room.Children.length > 0) {
                for (let cls of Room.Children) {
                  rs.push({
                    ...cls,
                    RoomTitle: Room.label,
                    title: cls.label,
                    id: cls.ID,
                  });
                }
              }
            }
          }
        }
      }
      return rs || [];
    },
  });

  window.top.OsRooms = ListRooms?.data || [];

  const SettingCalendar = useQuery({
    queryKey: ["SettingCalendar", AuthCrStockID],
    queryFn: async () => {
      let { data } = await CalendarCrud.getConfigName(`ArticleRel`);
      let rs = {
        Tags: "",
        OriginalServices: [],
      };
      if (data && data.length > 0) {
        const result = JSON.parse(data[0].Value);
        if (result) {
          rs = result;
        }
      }
      return rs;
    },
    initialData: {
      Tags: "",
      OriginalServices: [],
    },
  });

  const bufferAfterMinutes =
    Number(SettingCalendar?.data?.bufferAfterMinutes) || 0;

  const BanTimeCalendar = useQuery({
    queryKey: ["BanTimeCalendar", AuthCrStockID],
    queryFn: async () => {
      let { data } = await CalendarCrud.getConfigName(`giocam`);
      let newValues = [];
      if (data && data.length > 0) {
        const result = data[0].Value ? JSON.parse(data[0].Value) : "";

        if (result && result.length > 0) {
          let StocksNews = StocksList;

          for (let stock of StocksNews) {
            let index = result.findIndex((x) => stock.ID === x.StockID);
            if (index > -1) {
              newValues.push(result[index]);
            } else {
              newValues.push({
                StockID: stock.ID,
                ListDisable: [],
              });
            }
          }
        } else {
          newValues = StocksList.map((o) => ({
            StockID: o.ID,
            ListDisable: [],
          }));
        }
        newValues = newValues.map((lock) => ({
          ...lock,
          ListDisable:
            lock.ListDisable && lock.ListDisable.length > 0
              ? lock.ListDisable.filter((item) =>
                  moment().isSameOrBefore(
                    moment(item.Date, "DD/MM/YYYY"),
                    "day",
                  ),
                )
                  .map((item) => ({
                    ...item,
                    Date: moment(item.Date, "DD/MM/YYYY").toDate(),
                    TimeClose:
                      item.TimeClose && item.TimeClose.length > 0
                        ? item.TimeClose
                        : [{ Start: "", End: "" }],
                  }))
                  .sort(
                    (a, b) =>
                      moment(a.Date).valueOf() - moment(b.Date).valueOf(),
                  )
              : [],
        }));
      }
      return newValues;
    },
    onSuccess: (data) => {
      setListLock({
        ListLocks: data,
      });
    },
  });

  const onSubmitLock = ({ ListLocks }) => {
    setBtnLoadingLock(true);
    let newListLock =
      ListLocks && ListLocks.length > 0
        ? ListLocks.map((lock) => ({
            ...lock,
            ListDisable:
              lock.ListDisable && lock.ListDisable.length > 0
                ? lock.ListDisable.filter((item) => item.Date).map((item) => ({
                    ...item,
                    Date: moment(item.Date).format("DD/MM/YYYY"),
                    TimeClose:
                      item.TimeClose && item.TimeClose.length > 0
                        ? item.TimeClose.map((time) => ({
                            Start: time.Start
                              ? time.Start
                              : item.TimeClose.length === 1
                              ? "00:00"
                              : null,
                            End: time.End
                              ? time.End
                              : item.TimeClose.length === 1
                              ? "23:59"
                              : null,
                          })).filter((time) => time.Start && time.End)
                        : [{ Start: "00:00", End: "23:59" }],
                  }))
                : [],
          }))
        : [];

    newListLock = newListLock.map((stock) => {
      let map = {};

      // Gom theo Date
      for (let item of stock.ListDisable) {
        let date = item.Date;

        if (!map[date]) {
          map[date] = [];
        }

        // Gộp TimeClose
        for (let t of item.TimeClose) {
          map[date].push(t);
        }
      }

      // Loại bỏ trùng + sort time
      let result = Object.entries(map).map(([date, times]) => {
        // Loại bỏ trùng (dạng Start-End giống nhau)
        let unique = [];
        let seen = new Set();

        for (let t of times) {
          let key = t.Start + "-" + t.End;
          if (!seen.has(key)) {
            seen.add(key);
            unique.push(t);
          }
        }

        // Sort theo Start time
        unique.sort((a, b) => {
          return a.Start.localeCompare(b.Start);
        });

        return {
          Date: date,
          TimeClose: unique,
        };
      });

      // Sort theo Date tăng dần (dd/mm/yyyy)
      result.sort((a, b) => {
        let [d1, m1, y1] = a.Date.split("/").map(Number);
        let [d2, m2, y2] = b.Date.split("/").map(Number);
        return new Date(y1, m1 - 1, d1) - new Date(y2, m2 - 1, d2);
      });

      return {
        StockID: stock.StockID,
        ListDisable: result,
      };
    });

    CalendarCrud.saveConfigName("giocam", newListLock)
      .then(async (response) => {
        await ListCalendars.refetch();
        await BanTimeCalendar.refetch();
        onHideModalLock();
      })
      .catch((error) => {
        console.log(error);
      });
  };

  useEffect(() => {
    try {
      const url = new URL(window.parent.location.href);

      if (url.searchParams.get("event") === "book") {
        url.searchParams.delete("event");

        onOpenModal();

        window.parent.history.replaceState(
          {},
          "",
          url.pathname +
            (url.searchParams.toString()
              ? `?${url.searchParams.toString()}`
              : ""),
        );
      }
    } catch (error) {
      console.log(error);
    }
  }, []);

  useEffect(() => {
    let timer;

    const handleResize = () => {
      clearTimeout(timer);

      timer = setTimeout(() => {
        calendarRef.current?.getApi()?.updateSize();
      }, 450);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  //Open Modal Booking
  const onOpenModal = () => {
    setIsModal(true);
  };

  window.top.NewBook = (e) => {
    if (e) {
      setInitialValue({ ...e, StockID: e?.StockID || AuthCrStockID });
    }

    onOpenModal();
  };

  window.top.resizeCalendar = () => {
    calendarRef.current?.getApi()?.updateSize();
  };

  //Edit Modal Booking
  const onHideModal = () => {
    setInitialValue({});
    setIsModal(false);
  };

  //
  const onOpenFilter = () => {
    setIsFilter(true);
  };
  //
  const onHideFilter = () => {
    setIsFilter(false);
  };

  //Get Text Toast
  const getTextToast = (Status) => {
    if (!Status) {
      return "Thêm mới lịch thành công !";
    }
    return "Cập nhật lịch thành công !";
  };

  const onSubmitBooking = async (v, formikHelpers) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnBooking: true,
    }));
    if (isRooms_nang_cao) {
      const { valid, message } = await validateBooking({
        Booking: v,
      });

      if (!valid) {
        // const staffError = errors?.find((error) => error.type === "STAFF");

        // const bedErrors = errors?.filter((error) => error.type === "BED");

        const otherStocks = StocksList.filter(
          (stock) => String(stock.ID) !== String(v.StockID),
        );

        let selectedStock = null;
        let dropdownContainer = null;
        let validationRequest = 0;
        let canContinue = true;
        const result = await Swal.fire({
          title: "Cảnh báo đặt lịch",
          html: message,
          icon: "warning",
          showCancelButton: true,
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#d33",
          confirmButtonText: "Tiếp tục đặt lịch",
          cancelButtonText: "Huỷ",
          preConfirm: () => canContinue,
          didOpen: () => {
            if (!otherStocks.length) return;

            dropdownContainer = document.createElement("div");
            dropdownContainer.className = "mx-1 d-inline-block";
            Swal.getActions().insertBefore(
              dropdownContainer,
              Swal.getConfirmButton(),
            );

            const renderStockDropdown = () => {
              ReactDOM.render(
                <Dropdown>
                  <Dropdown.Toggle
                    id="booking-warning-stock-dropdown"
                    variant="warning"
                    type="button"
                    className="!h-[40px] !py-0"
                  >
                    {selectedStock?.Title ||
                      StocksList.find(
                        (stock) => String(stock.ID) === String(v.StockID),
                      )?.Title ||
                      "Đổi cơ sở"}
                  </Dropdown.Toggle>
                  <Dropdown.Menu style={{ maxHeight: 240, overflowY: "auto" }}>
                    {StocksList.map((stock) => (
                      <Dropdown.Item
                        as="button"
                        type="button"
                        key={stock.ID}
                        active={
                          String(selectedStock?.ID ?? v.StockID) ===
                          String(stock.ID)
                        }
                        onClick={async () => {
                          selectedStock = stock;
                          const request = ++validationRequest;
                          canContinue = false;
                          renderStockDropdown();
                          Swal.update({
                            title: "Kiểm tra đặt lịch",
                            html: "",
                            text: `Đang kiểm tra lịch tại cơ sở ${stock.Title}...`,
                            icon: "info",
                          });
                          Swal.getConfirmButton().disabled = true;

                          try {
                            const check = await validateBooking({
                              Booking: { ...v, StockID: stock.ID },
                            });
                            if (
                              request !== validationRequest ||
                              !dropdownContainer
                            )
                              return;

                            Swal.update({
                              title: check.valid
                                ? "Lịch đặt hợp lệ"
                                : "Cảnh báo đặt lịch",
                              html: check.valid
                                ? ""
                                : check.message ||
                                  "Lịch đặt chưa hợp lệ tại cơ sở đã chọn.",
                              text: check.valid
                                ? `Cơ sở ${stock.Title} có thể tiếp nhận khách theo dịch vụ và khung giờ đã chọn.`
                                : "",
                              icon: check.valid ? "success" : "warning",
                            });
                            canContinue = Boolean(
                              pos_mng_pos_mng?.StockRoles?.some(
                                (role) => String(role.ID) === String(stock.ID),
                              ),
                            );
                            Swal.getConfirmButton().disabled = !canContinue;
                          } catch (error) {
                            if (
                              request !== validationRequest ||
                              !dropdownContainer
                            )
                              return;
                            Swal.update({
                              title: "Không thể kiểm tra lịch",
                              html: "Vui lòng chọn lại cơ sở để thử lại.",
                              icon: "error",
                            });
                            Swal.getConfirmButton().disabled = true;
                          }
                        }}
                      >
                        {stock.Title}
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown>,
                dropdownContainer,
              );
            };

            renderStockDropdown();
          },
          willClose: () => {
            validationRequest += 1;
            if (dropdownContainer) {
              ReactDOM.unmountComponentAtNode(dropdownContainer);
              dropdownContainer.remove();
              dropdownContainer = null;
            }
          },
        });

        if (result.isConfirmed && selectedStock) {
          v = { ...v, StockID: selectedStock.ID };
          await formikHelpers.setFieldValue("StockID", selectedStock.ID);
        }

        if (!result.isConfirmed) {
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          return;
        }
      }
    }

    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    let Desc = "";
    if (GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
      Desc =
        (Desc ? Desc + "\n" : "") +
        `Số lượng khách: ${values.AmountPeople.value}`;
    }
    if (values.TagSetting && values.TagSetting.length > 0) {
      Desc =
        (Desc ? Desc + "\n" : "") +
        `Tags: ${values.TagSetting.map((x) => x.value).toString()}`;
    }
    Desc =
      (Desc ? Desc + "\n" : "") +
      `Ghi chú: ${values.Desc ? values.Desc.replace(/\n\r?/g, "</br>") : ""}`;

    let Members = {
      ...values.MemberID,
    };

    const objBooking = {
      ...values,
      MemberID: values.MemberID.value,
      RootIdS: values.RootIdS
        ? values.RootIdS.map((item) => item.value).toString()
        : "",
      Roots: values.RootIdS,
      UserServiceIDs:
        values.UserServiceIDs && values.UserServiceIDs.length > 0
          ? values.UserServiceIDs.map((item) => item.value).toString()
          : "",
      BookDate: moment(values.BookDate).format("YYYY-MM-DD HH:mm"),
      Status: values.Status ? values.Status : "XAC_NHAN",
      Desc,
      IsAnonymous: values.MemberID?.PassersBy || false,
      TreatmentJson: values?.TreatmentJson
        ? JSON.stringify(values?.TreatmentJson)
        : "",
    };

    if (isMultipleMembers) {
      let { RootIdS, UserServiceIDs } = ArrayHelpers.convertMultipleMembers(
        values.MultipleMembers,
      );

      values.RootIdS = RootIdS;
      values.UserServiceIDs = UserServiceIDs;
      objBooking.Roots = RootIdS;
      objBooking.RootIdS = RootIdS
        ? RootIdS.map((item) => item.value).toString()
        : "";
      objBooking.UserServiceIDs =
        UserServiceIDs && UserServiceIDs.length > 0
          ? UserServiceIDs.map((item) => item.value).toString()
          : "";
    }

    if (values?.MemberID?.isCreate) {
      objBooking.FullName = values.MemberID?.text;
      objBooking.Phone = values.MemberID?.suffix;
    }

    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    try {
      if (values?.MemberID?.isCreate && !values.MemberID?.PassersBy) {
        const objCreate = {
          member: {
            MobilePhone: values.MemberID?.suffix,
            FullName: values.MemberID?.text,
            EmptyPhone: true,
            IsAff: 1,
            IsNoValidPhone: !GlobalConfig?.Admin?.valid_phone,
          },
        };

        if (GlobalConfig?.Admin?.BookAddMore) {
          objCreate.member["Source"] = values?.MemberID?.Source?.value || "";
          objCreate.member["Gender"] = values?.MemberID?.gender?.value || "";
          objCreate.member["HomeAddress"] = values?.MemberID?.Address || "";
          objCreate.member["BirthDate"] = values?.MemberID?.Birth
            ? moment(values?.MemberID?.Birth).format("YYYY-MM-DD")
            : null;
        }

        const newMember = await CalendarCrud.createMember(
          objCreate,
          AuthCrStockID,
        );
        if (newMember?.error) {
          toast.error(newMember?.error || JSON.stringify(newMember), {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          return;
        }
        objBooking.MemberID = newMember?.member?.ID || 0;
        if (newMember?.member) Members = { ...newMember?.member };
      }

      let newItemHistory = ArrayHelpers.transformHistory({
        CreateDate: moment().format("HH:mm DD-MM-YYYY"),
        Staff: {
          ID: window?.top?.Info?.User?.ID,
          FullName: window?.top?.Info?.User?.FullName,
        },
        Booking: {
          ...objBooking,
          Members,
          UserServices: values.UserServiceIDs,
          Clients: values.MultipleMembers
            ? values.MultipleMembers.map((x) => ({
                Index: x.Index,
                RootIdS: x.RootIdS
                  ? {
                      label: x?.RootIdS?.label,
                      value: x?.RootIdS?.value,
                    }
                  : null,
                UserServiceIDs: x.UserServiceIDs
                  ? x.UserServiceIDs.map((k) => ({
                      label: k.label,
                      value: k.value,
                    }))
                  : [],
                Room: x.Room,
              }))
            : null,
        },
      });

      let History = {
        ...(values?.History || {}),
        Edit: [...(values?.History?.Edit || [])],
      };

      if (
        !History.Edit ||
        History.Edit.length === 0 ||
        !isEqual(
          omit(History.Edit?.at(-1)?.Booking, ["ID"]),
          omit(newItemHistory?.Booking, ["ID"]),
        )
      ) {
        History.Edit.push(newItemHistory);
      }

      objBooking.History = History;

      objBooking["InfoMore"] = {
        Member: {
          ID: Members?.ID || Members?.value || "",
          FullName:
            Members?.suffix === "0000000000"
              ? values?.FullName || ""
              : Members?.FullName || Members?.label || "",
          MobilePhone:
            Members?.suffix === "0000000000"
              ? values?.Phone || ""
              : Members?.MobilePhone || Members?.suffix || "",
        },
        Roots: values.RootIdS
          ? values.RootIdS.map((item) => ({
              ID: item.value,
              Title: item.label,
            }))
          : null,
      };

      if (objBooking.MultipleMembers) {
        let Clients = objBooking.MultipleMembers
          ? objBooking.MultipleMembers.map((x) => ({
              Index: x.Index,
              RootIdS: x.RootIdS
                ? {
                    label: x?.RootIdS?.label,
                    value: x?.RootIdS?.value,
                  }
                : null,
              UserServiceIDs: x.UserServiceIDs
                ? x.UserServiceIDs.map((k) => ({
                    label: k.label,
                    value: k.value,
                  }))
                : [],
              Room: x.Room,
            }))
          : null;
        objBooking["InfoMore"]["Clients"] = Clients;

        delete objBooking.MultipleMembers;
      }

      const dataPost = {
        booking: [objBooking],
      };

      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });

      if (
        rs?.data?.items &&
        rs?.data?.items.length > 0 &&
        rs?.data?.items[0].ID
      ) {
        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        await queryClient.invalidateQueries({
          queryKey: ["ListCalendarRooms"],
        });

        if (values.Status === "KHACH_KHONG_DEN") {
          if (GlobalConfig?.Admin?.kpiCancelFinish && values?.CreateBy) {
            let newData = {
              update: [
                {
                  BookId: values?.ID,
                  Status: GlobalConfig?.Admin?.kpiCancelFinish,
                },
              ],
            };
            await CalendarCrud.editTagsMember(newData);
          }
        }

        window?.top?.OnMemberBook &&
          window?.top?.OnMemberBook({
            Member: Members,
            booking: objBooking,
            action: "ADD_EDIT",
          });
        if (isMultipleMembers) {
          const newItem = { ...rs.data.items[0] };

          if (GlobalConfig?.debug) {
            let { books } = await CalendarCrud.getBookID(newItem?.ID);

            if (!books || books.length === 0) {
              let ErrorBooks = localStorage.getItem("ErrorBooks");
              ErrorBooks = ErrorBooks ? JSON.parse(ErrorBooks) : [];

              localStorage.setItem(
                "ErrorBooks",
                JSON.stringify([
                  ...ErrorBooks,
                  {
                    ID: newItem?.ID,
                    ClickDate: moment().format("HH:mm DD/MM/YYYY"),
                    JSON: objBooking,
                  },
                ]),
              );

              toast.error(
                `Lưu lịch không thành công. Bạn cần liên hệ hỗ trợ kiểm tra ngay. `,
                {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 3500,
                },
              );

              setBtnLoading((prevState) => ({
                ...prevState,
                isBtnBooking: false,
              }));

              return;
            }
          }

          ListCalendars.refetch().then(() => {
            toast.success(`${getTextToast(values.Status)}`, {
              position: toast.POSITION.TOP_RIGHT,
              autoClose: 1500,
            });
            setBtnLoading((prevState) => ({
              ...prevState,
              isBtnBooking: false,
            }));
            onHideModal();
          });
        } else {
          const newItem = { ...rs.data.items[0] };

          if (GlobalConfig?.debug) {
            let { books } = await CalendarCrud.getBookID(newItem?.ID);

            if (!books || books.length === 0) {
              let ErrorBooks = localStorage.getItem("ErrorBooks");
              ErrorBooks = ErrorBooks ? JSON.parse(ErrorBooks) : [];

              localStorage.setItem(
                "ErrorBooks",
                JSON.stringify([
                  ...ErrorBooks,
                  {
                    ID: newItem?.ID,
                    ClickDate: moment().format("HH:mm DD/MM/YYYY"),
                    JSON: objBooking,
                  },
                ]),
              );

              toast.error(
                `Lưu lịch không thành công. Bạn cần liên hệ hỗ trợ kiểm tra ngay. `,
                {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 3500,
                },
              );

              setBtnLoading((prevState) => ({
                ...prevState,
                isBtnBooking: false,
              }));

              return;
            }
          }

          toast.success(getTextToast(values.Status), {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });

          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          onHideModal();

          queryClient.setQueryData(
            ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
            (oldData) => {
              if (!Array.isArray(oldData)) return oldData;

              const isValidItem =
                Number(filters?.StockID) === Number(newItem.StockID) &&
                filters?.From === moment(newItem.BookDate).format("YYYY-MM-DD");

              // Lịch đã chuyển sang cơ sở khác hoặc ngày khác:
              // nếu đang có trong danh sách hiện tại thì loại bỏ
              if (!isValidItem) {
                return oldData.filter((item) => item.ID !== newItem.ID);
              }

              const allUsers =
                window?.top?.Info?.AllGroups?.flatMap((group) =>
                  Array.isArray(group.Users) ? group.Users : [],
                ) || [];

              if (newItem.UserServiceIDs) {
                const userServiceIDs = newItem.UserServiceIDs.split(",").map(
                  Number,
                );

                newItem.UserServices = allUsers.filter(
                  (user, index, users) =>
                    userServiceIDs.includes(user.ID) &&
                    users.findIndex((item) => item.ID === user.ID) === index,
                );
              }

              if (newItem.UserID) {
                newItem.UserName = allUsers
                  .filter(
                    (user, index, users) =>
                      user.ID === newItem.UserID &&
                      users.findIndex((item) => item.ID === user.ID) === index,
                  )
                  .map((user) => user.FullName)
                  .join(",");
              }

              newItem.RootMinutes = 0;

              if (RootsMinutes?.length > 0 && values.RootIdS?.length > 0) {
                const selectedRootIDs = values.RootIdS.map(
                  (item) => item.value,
                );

                newItem.RootMinutes = RootsMinutes.filter((item) =>
                  selectedRootIDs.includes(item.ID),
                ).reduce(
                  (total, item) => total + (Number(item.ServiceMinutes) || 0),
                  0,
                );
              }

              const TreatmentJson = newItem?.TreatmentJson
                ? JSON.parse(newItem.TreatmentJson)
                : {};

              const rootTitles = values?.RootIdS
                ? values?.RootIdS?.map((item) => item.label).join(",")
                : "";

              const formattedItem = {
                ...newItem,
                start: newItem.BookDate,
                end: moment(newItem.BookDate)
                  .add(getCalendarRootMinutes(newItem.RootMinutes), "minutes")
                  .add(bufferAfterMinutes, "minutes")
                  .toDate(),
                title: rootTitles,
                RootTitles: rootTitles,
                className: `fc-event-solid-${getStatusClss(
                  newItem.Status,
                  newItem,
                )}`,
                resourceIds:
                  topCalendar?.type?.value === "resourceTimelineDay"
                    ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                    : newItem.UserServices?.length > 0
                    ? newItem.UserServices.map((item) => item.ID)
                    : [0],
                MemberCurrent: {
                  FullName:
                    newItem?.IsAnonymous ||
                    newItem.Member?.MobilePhone === "0000000000"
                      ? newItem?.FullName
                      : newItem?.Member?.FullName,
                  MobilePhone:
                    newItem?.IsAnonymous ||
                    newItem.Member?.MobilePhone === "0000000000"
                      ? newItem?.Phone
                      : newItem?.Member?.MobilePhone,
                },
                Star: checkStar(newItem),
                isBook: true,
                CreateDate: initialValue?.ID
                  ? initialValue.CreateDate
                  : newItem.CreateDate,
              };

              const exists = oldData.some((item) => item.ID === newItem.ID);

              let updatedData = exists
                ? oldData.map((item) =>
                    item.ID === newItem.ID ? formattedItem : item,
                  )
                : [...oldData, formattedItem];

              if (filters?.Status?.length > 0) {
                updatedData = updatedData.filter((item) =>
                  filters.Status.includes(item.Status),
                );
              }

              return updatedData;
            },
          );
        }
      } else {
        toast.error(
          `Lưu lịch không thành công! (${JSON.stringify(
            rs?.error || rs?.data?.error || "Unknown error",
          )})`,
          {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 3500,
          },
        );
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnBooking: false,
        }));
      }
    } catch (error) {
      console.error("Lưu lịch thất bại:", error);

      toast.error(
        `Lưu lịch không thành công! (${error?.message || String(error)})`,
        {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 3500,
        },
      );
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onFinish = async (v) => {
    if (isMultipleMembers) {
      pickerConfirmRef?.current?.open({
        ...v,
        MultipleMembers: v?.MultipleMembers || [],
      });
      return;
    }

    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnGuestsArrive: true,
    }));
    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    let Desc = "";
    if (GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
      Desc =
        (Desc ? Desc + "\n" : "") +
        `Số lượng khách: ${values.AmountPeople.value}`;
    }
    if (values.TagSetting && values.TagSetting.length > 0) {
      Desc =
        (Desc ? Desc + "\n" : "") +
        `Tags: ${values.TagSetting.map((x) => x.value).toString()}`;
    }
    Desc =
      (Desc ? Desc + "\n" : "") +
      `Ghi chú: ${values.Desc ? values.Desc.replace(/\n\r?/g, "</br>") : ""}`;

    const objBooking = {
      ...values,
      MemberID: values.MemberID.value,
      RootIdS:
        values.RootIdS && values.RootIdS.length > 0
          ? values.RootIdS.map((item) => item.value).toString()
          : null,
      Roots: values.RootIdS,
      UserServiceIDs:
        values.UserServiceIDs && values.UserServiceIDs.length > 0
          ? values.UserServiceIDs.map((item) => item.value).toString()
          : "",
      BookDate: moment(values.BookDate).format("YYYY-MM-DD HH:mm"),
      Status: "KHACH_DEN",
      Desc,
      TreatmentJson: values?.TreatmentJson
        ? JSON.stringify(values?.TreatmentJson)
        : "",
    };

    if (isMultipleMembers) {
      let { RootIdS, UserServiceIDs } = ArrayHelpers.convertMultipleMembers(
        values.MultipleMembers,
      );

      values.RootIdS = RootIdS;
      values.UserServiceIDs = UserServiceIDs;
      objBooking.Roots = RootIdS;
      objBooking.RootIdS = RootIdS
        ? RootIdS.map((item) => item.value).toString()
        : "";
      objBooking.UserServiceIDs =
        UserServiceIDs && UserServiceIDs.length > 0
          ? UserServiceIDs.map((item) => item.value).toString()
          : "";
    }

    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    let Members = {
      ...values.MemberID,
    };

    try {
      if (values.IsMemberCurrent.IsAnonymous) {
        if (!values?.IsMemberCurrent?.MemberPhone) {
          const objCreate = {
            member: {
              MobilePhone: values?.IsMemberCurrent?.MemberCreate?.Phone,
              FullName: values?.IsMemberCurrent?.MemberCreate?.FullName,
              EmptyPhone: true,
              IsNoValidPhone: !GlobalConfig?.Admin?.valid_phone,
              IsAff: 1,
            },
          };
          if (GlobalConfig?.Admin?.BookAddMore) {
            objCreate.member["Source"] = values?.MemberID?.Source?.value || "";
            objCreate.member["Gender"] = values?.MemberID?.gender?.value || "";
            objCreate.member["HomeAddress"] = values?.MemberID?.Address || "";
            objCreate.member["BirthDate"] = values?.MemberID?.Birth
              ? moment(values?.MemberID?.Birth).format("YYYY-MM-DD")
              : null;
          }

          const newMember = await CalendarCrud.createMember(objCreate);
          if (newMember.error) {
            toast.error(newMember.error, {
              position: toast.POSITION.TOP_RIGHT,
              autoClose: 1500,
            });
            setBtnLoading((prevState) => ({
              ...prevState,
              isBtnGuestsArrive: false,
            }));
            return;
          }
          objBooking.MemberID = newMember?.member?.ID;
          Members = { ...newMember?.member };
        } else {
          objBooking.MemberID = values?.IsMemberCurrent?.MemberPhone.ID;
          Members = { ...values?.IsMemberCurrent?.MemberPhone };
        }

        objBooking.FullName = "";
        objBooking.Phone = "";
      }

      var bodyFormCheckIn = new FormData();
      bodyFormCheckIn.append("cmd", "checkin");
      bodyFormCheckIn.append("mid", objBooking.MemberID);
      bodyFormCheckIn.append("desc", "");
      let rsCheckIn = await CalendarCrud.checkinMember(bodyFormCheckIn);

      if (
        GlobalConfig?.Admin?.khachdenmuahangluon &&
        rsCheckIn?.mc?.ID &&
        values.RootIdS &&
        values.RootIdS.length > 0
      ) {
        var bodyFormOrder = new FormData();
        bodyFormOrder.append("CheckInID", rsCheckIn?.mc?.ID);
        bodyFormOrder.append(
          "arr",
          JSON.stringify(values.RootIdS.map((x) => ({ id: x.value, qty: 1 }))),
        );

        await CalendarCrud.addOrderCheckIn(bodyFormOrder);
      }

      let newItemHistory = ArrayHelpers.transformHistory({
        CreateDate: moment().format("HH:mm DD-MM-YYYY"),
        Staff: {
          ID: window?.top?.Info?.User?.ID,
          FullName: window?.top?.Info?.User?.FullName,
        },
        Booking: {
          ...objBooking,
          Members,
          UserServices: values.UserServiceIDs,
          Clients: values.MultipleMembers
            ? values.MultipleMembers.map((x) => ({
                Index: x.Index,
                RootIdS: x.RootIdS
                  ? {
                      label: x?.RootIdS?.label,
                      value: x?.RootIdS?.value,
                    }
                  : null,
                UserServiceIDs: x.UserServiceIDs
                  ? x.UserServiceIDs.map((k) => ({
                      label: k.label,
                      value: k.value,
                    }))
                  : [],
                Room: x.Room,
              }))
            : null,
        },
      });

      let History = {
        ...(values?.History || {}),
        Edit: [...(values?.History?.Edit || [])],
      };

      if (
        !History.Edit ||
        History.Edit.length === 0 ||
        !isEqual(
          omit(History.Edit?.at(-1)?.Booking, ["ID"]),
          omit(newItemHistory?.Booking, ["ID"]),
        )
      ) {
        History.Edit.push(newItemHistory);
      }

      objBooking["InfoMore"] = {
        Member: {
          ID: Members?.ID || Members?.value || "",
          FullName:
            Members?.suffix === "0000000000"
              ? values?.FullName || ""
              : Members?.FullName || Members?.label || "",
          MobilePhone:
            Members?.suffix === "0000000000"
              ? values?.Phone || ""
              : Members?.MobilePhone || Members?.suffix || "",
        },
        Roots:
          values.RootIdS && values.RootIdS.length > 0
            ? values.RootIdS.map((item) => ({
                ID: item.value,
                Title: item.label,
              }))
            : null,
      };

      if (objBooking.MultipleMembers) {
        let Clients = objBooking.MultipleMembers
          ? objBooking.MultipleMembers.map((x) => ({
              Index: x.Index,
              RootIdS: x.RootIdS
                ? {
                    label: x?.RootIdS?.label,
                    value: x?.RootIdS?.value,
                  }
                : null,
              UserServiceIDs: x.UserServiceIDs
                ? x.UserServiceIDs.map((k) => ({
                    label: k.label,
                    value: k.value,
                  }))
                : [],
              Room: x.Room,
            }))
          : null;
        objBooking["InfoMore"]["Clients"] = Clients;

        delete objBooking.MultipleMembers;
      }

      objBooking.History = History;

      const dataPost = {
        booking: [objBooking],
      };

      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });

      if (
        rs?.data?.items &&
        rs?.data?.items.length > 0 &&
        rs?.data?.items[0].ID
      ) {
        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        await queryClient.invalidateQueries({
          queryKey: ["ListCalendarRooms"],
        });

        if (GlobalConfig?.Admin?.kpiFinish && values?.CreateBy) {
          let newData = {
            update: [
              {
                BookId: values?.ID,
                Status: GlobalConfig?.Admin?.kpiFinish,
                Insert: true,
              },
            ],
          };
          await CalendarCrud.editTagsMember(newData);
        }

        window?.top?.OnMemberBook &&
          window?.top?.OnMemberBook({
            Member: Members,
            booking: objBooking,
            action: "ADD_EDIT",
          });

        window.top.location.href = `/admin/?mdl=store&act=sell#mp:${objBooking.MemberID}`;
        toast.success(getTextToast(values.Status), {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 1500,
        });
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnGuestsArrive: false,
        }));
        onHideModal();

        queryClient.setQueryData(
          ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
          (oldData) => {
            if (!Array.isArray(oldData)) return oldData;

            if (rs?.data?.items?.length > 0) {
              let newItem = { ...rs.data.items[0] };

              if (newItem.UserServiceIDs) {
                let UserServiceIDsSplit = newItem.UserServiceIDs.split(
                  ",",
                ).map((x) => Number(x));

                if (
                  window?.top?.Info?.AllGroups &&
                  window?.top?.Info?.AllGroups.length > 0
                ) {
                  newItem.UserServices = window?.top?.Info?.AllGroups.flatMap(
                    (g) => (Array.isArray(g.Users) ? g.Users : []),
                  ) // gom tất cả user
                    .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
                    .reduce((acc, user) => {
                      // loại trừ trùng ID
                      if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                      return acc;
                    }, []);
                }
              }

              if (
                newItem.UserID &&
                window?.top?.Info?.AllGroups &&
                window?.top?.Info?.AllGroups.length > 0
              ) {
                newItem.UserName = window?.top?.Info?.AllGroups.flatMap((g) =>
                  Array.isArray(g.Users) ? g.Users : [],
                ) // gom tất cả user
                  .filter((u) => u.ID === newItem.UserID)
                  .reduce((acc, user) => {
                    // loại trừ trùng ID
                    if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                    return acc;
                  }, [])
                  .map((u) => u.FullName)
                  .toString();
              }

              newItem.RootMinutes = 0;

              if (
                RootsMinutes &&
                RootsMinutes.length > 0 &&
                values.RootIdS &&
                values.RootIdS.length > 0
              ) {
                let newRootMinutes = RootsMinutes.filter((x) =>
                  values.RootIdS.map((i) => i.value).includes(x.ID),
                );
                if (newRootMinutes && newRootMinutes.length > 0) {
                  newItem.RootMinutes = newRootMinutes.reduce(
                    (sum, item) => sum + (Number(item.ServiceMinutes) || 0),
                    0,
                  );
                }
              }

              return oldData
                .map((item) => {
                  let TreatmentJson = newItem?.TreatmentJson
                    ? JSON.parse(newItem?.TreatmentJson)
                    : "";

                  return item.ID === newItem.ID
                    ? {
                        ...item,
                        ...newItem,
                        Status: newItem.Status,
                        start: newItem.BookDate,
                        end: moment(newItem.BookDate)
                          .add(
                            getCalendarRootMinutes(newItem.RootMinutes),
                            "minutes",
                          )
                          .add(bufferAfterMinutes, "minutes")
                          .toDate(),
                        title:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        RootTitles:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        className: `fc-event-solid-${getStatusClss(
                          newItem.Status,
                          newItem,
                        )}`,
                        resourceIds:
                          topCalendar?.type?.value === "resourceTimelineDay"
                            ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                            : newItem.UserServices &&
                              Array.isArray(newItem.UserServices) &&
                              newItem.UserServices.length > 0
                            ? newItem.UserServices.map((x) => x.ID)
                            : [0],
                        MemberCurrent: {
                          FullName:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.FullName
                              : newItem?.Member?.FullName,
                          MobilePhone:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.Phone
                              : newItem?.Member?.MobilePhone,
                        },
                        Star: checkStar(newItem),
                        isBook: true,
                        CreateDate: initialValue?.ID
                          ? initialValue.CreateDate
                          : newItem.CreateDate,
                      }
                    : item;
                })
                .filter((x) =>
                  filters.Status && filters.Status.length > 0
                    ? filters.Status.includes(x.Status)
                    : x,
                );
            }
            return oldData;
          },
        );
      } else {
        toast.error(
          `Lưu lịch không thành công! (${JSON.stringify(
            rs?.error || rs?.data?.error || "Unknown error",
          )})`,
          {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 3500,
          },
        );
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnBooking: false,
        }));
      }
    } catch (error) {
      toast.error(`Lưu lịch không thành công! (${JSON.stringify(error)})`, {
        position: toast.POSITION.TOP_RIGHT,
        autoClose: 3500,
      });
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onDeleteBooking = async (v) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnDelete: true,
    }));
    let values = { ...v };
    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    const dataPost = {
      booking: [
        {
          ...values,
          InfoMore: {
            Member: {
              ID: values?.MemberID?.value || "",
              FullName: values?.MemberID?.label || "",
              MobilePhone: values?.MemberID?.suffix,
            },
            Roots: values.RootIdS
              ? values.RootIdS.map((item) => ({
                  ID: item.value,
                  Title: item.label,
                }))
              : null,
          },
          MemberID: values.MemberID.value,
          RootIdS:
            values.RootIdS && values.RootIdS.length > 0
              ? values.RootIdS.map((item) => item.value).toString()
              : "",
          Roots: values.RootIdS,
          UserServiceIDs:
            values.UserServiceIDs && values.UserServiceIDs.length > 0
              ? values.UserServiceIDs.map((item) => item.value).toString()
              : "",
          BookDate: moment(values.BookDate).format("YYYY-MM-DD HH:mm"),
          Status: "TU_CHOI",
          TreatmentJson: values?.TreatmentJson
            ? JSON.stringify(values?.TreatmentJson)
            : "",
          History: {
            ...(values?.History || {}),
            Edit: values?.History?.Edit
              ? [
                  ...values?.History?.Edit,
                  ArrayHelpers.transformHistory({
                    CreateDate: moment().format("HH:mm DD-MM-YYYY"),
                    Staff: {
                      ID: window?.top?.Info?.User?.ID,
                      FullName: window?.top?.Info?.User?.FullName,
                    },
                    Booking: {
                      ...values,
                      Clients: values.MultipleMembers
                        ? values.MultipleMembers.map((x) => ({
                            Index: x.Index,
                            RootIdS: x.RootIdS
                              ? {
                                  label: x?.RootIdS?.label,
                                  value: x?.RootIdS?.value,
                                }
                              : null,
                            UserServiceIDs: x.UserServiceIDs
                              ? x.UserServiceIDs.map((k) => ({
                                  label: k.label,
                                  value: k.value,
                                }))
                              : [],
                            Room: x.Room,
                          }))
                        : null,
                    },
                  }),
                ]
              : [
                  ArrayHelpers.transformHistory({
                    CreateDate: moment().format("HH:mm DD-MM-YYYY"),
                    Staff: {
                      ID: window?.top?.Info?.User?.ID,
                      FullName: window?.top?.Info?.User?.FullName,
                    },
                    Booking: {
                      ...values,
                      Clients: values.MultipleMembers
                        ? values.MultipleMembers.map((x) => ({
                            Index: x.Index,
                            RootIdS: x.RootIdS
                              ? {
                                  label: x?.RootIdS?.label,
                                  value: x?.RootIdS?.value,
                                }
                              : null,
                            UserServiceIDs: x.UserServiceIDs
                              ? x.UserServiceIDs.map((k) => ({
                                  label: k.label,
                                  value: k.value,
                                }))
                              : [],
                            Room: x.Room,
                          }))
                        : null,
                    },
                  }),
                ],
          },
        },
      ],
    };

    if (dataPost.booking[0].MultipleMembers) {
      let Clients = dataPost.booking[0].MultipleMembers
        ? dataPost.booking[0].MultipleMembers.map((x) => ({
            Index: x.Index,
            RootIdS: x.RootIdS
              ? {
                  label: x?.RootIdS?.label,
                  value: x?.RootIdS?.value,
                }
              : null,
            UserServiceIDs: x.UserServiceIDs
              ? x.UserServiceIDs.map((k) => ({
                  label: k.label,
                  value: k.value,
                }))
              : [],
            Room: x.Room,
          }))
        : null;
      dataPost.booking[0]["InfoMore"]["Clients"] = Clients;

      delete dataPost.booking[0].MultipleMembers;
    }

    try {
      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });
      await queryClient.invalidateQueries({ queryKey: ["ListCalendarRooms"] });

      let RootsMinutes = await CalendarCrud.getRootsMinutes();

      if (GlobalConfig?.Admin?.kpiCancel && values?.CreateBy) {
        let newData = {
          update: [
            {
              BookId: values?.ID,
              Status: GlobalConfig?.Admin?.kpiCancel,
            },
          ],
        };
        await CalendarCrud.editTagsMember(newData);
      }

      window?.top?.OnMemberBook &&
        window?.top?.OnMemberBook({
          Member: values.MemberID,
          booking: {
            ...values,
            MemberID: values.MemberID.value,
            RootIdS:
              values.RootIdS && values.RootIdS.length > 0
                ? values.RootIdS.map((item) => item.value).toString()
                : "",
            Roots: values.RootIdS,
            UserServiceIDs:
              values.UserServiceIDs && values.UserServiceIDs.length > 0
                ? values.UserServiceIDs.map((item) => item.value).toString()
                : "",
            BookDate: moment(values.BookDate).format("YYYY-MM-DD HH:mm"),
            Status: "TU_CHOI",
          },
          action: "DELETE",
        });

      if (isMultipleMembers) {
        ListCalendars.refetch().then(() => {
          toast.success("Hủy lịch thành công !", {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnDelete: false,
          }));
          onHideModal();
        });
      } else {
        toast.success("Hủy lịch thành công !", {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 1500,
        });
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnDelete: false,
        }));
        onHideModal();

        queryClient.setQueryData(
          ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
          (oldData) => {
            if (!Array.isArray(oldData)) return oldData;

            if (rs?.data?.items?.length > 0) {
              let newItem = { ...rs.data.items[0] };

              if (newItem.UserServiceIDs) {
                let UserServiceIDsSplit = newItem.UserServiceIDs.split(
                  ",",
                ).map((x) => Number(x));

                if (
                  window?.top?.Info?.AllGroups &&
                  window?.top?.Info?.AllGroups.length > 0
                ) {
                  newItem.UserServices = window?.top?.Info?.AllGroups.flatMap(
                    (g) => (Array.isArray(g.Users) ? g.Users : []),
                  ) // gom tất cả user
                    .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
                    .reduce((acc, user) => {
                      // loại trừ trùng ID
                      if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                      return acc;
                    }, []);
                }
              }

              if (
                newItem.UserID &&
                window?.top?.Info?.AllGroups &&
                window?.top?.Info?.AllGroups.length > 0
              ) {
                newItem.UserName = window?.top?.Info?.AllGroups.flatMap((g) =>
                  Array.isArray(g.Users) ? g.Users : [],
                ) // gom tất cả user
                  .filter((u) => u.ID === newItem.UserID)
                  .reduce((acc, user) => {
                    // loại trừ trùng ID
                    if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                    return acc;
                  }, [])
                  .map((u) => u.FullName)
                  .toString();
              }

              newItem.RootMinutes = 0;

              if (
                RootsMinutes &&
                RootsMinutes.length > 0 &&
                values.RootIdS &&
                values.RootIdS.length > 0
              ) {
                let newRootMinutes = RootsMinutes.filter((x) =>
                  values.RootIdS.map((i) => i.value).includes(x.ID),
                );
                if (newRootMinutes && newRootMinutes.length > 0) {
                  newItem.RootMinutes = newRootMinutes.reduce(
                    (sum, item) => sum + (Number(item.ServiceMinutes) || 0),
                    0,
                  );
                }
              }

              return oldData
                .map((item) => {
                  let TreatmentJson = newItem?.TreatmentJson
                    ? JSON.parse(newItem?.TreatmentJson)
                    : "";

                  return item.ID === newItem.ID
                    ? {
                        ...item,
                        ...newItem,
                        Status: newItem.Status,
                        start: newItem.BookDate,
                        end: moment(newItem.BookDate)
                          .add(
                            getCalendarRootMinutes(newItem.RootMinutes),
                            "minutes",
                          )
                          .add(bufferAfterMinutes, "minutes")
                          .toDate(),
                        title:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        RootTitles:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        className: `fc-event-solid-${getStatusClss(
                          newItem.Status,
                          newItem,
                        )}`,
                        resourceIds:
                          topCalendar?.type?.value === "resourceTimelineDay"
                            ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                            : newItem.UserServices &&
                              Array.isArray(newItem.UserServices) &&
                              newItem.UserServices.length > 0
                            ? newItem.UserServices.map((x) => x.ID)
                            : [0],
                        MemberCurrent: {
                          FullName:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.FullName
                              : newItem?.Member?.FullName,
                          MobilePhone:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.Phone
                              : newItem?.Member?.MobilePhone,
                        },
                        Star: checkStar(newItem),
                        isBook: true,
                      }
                    : item;
                })
                .filter((x) =>
                  filters.Status && filters.Status.length > 0
                    ? filters.Status.includes(x.Status)
                    : x,
                );
            }
            return oldData;
          },
        );
      }
    } catch (error) {
      console.log(error);
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnDelete: false,
      }));
    }
  };

  const getFiltersBooking = (values) => {
    setFilters(values);
  };

  const checkStar = (item) => {
    if (item?.Member?.MobilePhone !== "0000000000") return "";
    if (item?.Member?.MobilePhone === "0000000000" && item?.IsNew) return "**";
    else {
      return "*";
    }
  };

  const ListCalendars = useQuery({
    queryKey: [
      "ListCalendars",
      { ListLock, filters, bufferAfterMinutes }, //View: topCalendar?.type?.value
    ],
    queryFn: async () => {
      const newFilters = {
        ...filters,
        MemberID:
          filters.MemberID && Array.isArray(filters.MemberID)
            ? filters.MemberID.map((item) => item.value).toString()
            : "",
        From: filters.From,
        To: filters.To,
        Status:
          filters.Status && filters.Status.length > 0
            ? filters.Status.join(",")
            : "",
        UserServiceIDs:
          filters.UserServiceIDs && Array.isArray(filters.UserServiceIDs)
            ? filters.UserServiceIDs.map((item) => item.value).toString()
            : "",
        StatusMember: filters?.StatusMember ? filters?.StatusMember.value : "",
        StatusBook: filters?.StatusBook ? filters?.StatusBook.value : "",
        StatusAtHome: filters?.StatusAtHome ? filters?.StatusAtHome.value : "",
        Tags: filters?.Tags ? filters?.Tags.map((x) => x.value).toString() : "",
        isMultipleMembersBook: [
          "dayGridMonth",
          "timeGridWeek",
          "timeGridDay",
          "listWeek",
        ].includes(topCalendar?.type?.value)
          ? "0"
          : "",
      };
      let data = await CalendarCrud.getBooking(newFilters);
      let dataOffline = [];

      if (topCalendar?.type?.value === "resourceTimeGridDay") {
        dataOffline =
          data?.dayOffs && data?.dayOffs.length > 0
            ? data?.dayOffs.map((item) => ({
                start: item.From,
                end: item.To,
                resourceIds: [item.UserID],
                display: "background",
                extendedProps: {
                  noEvent: true,
                },
                className: ["fc-no-event"],
              }))
            : [];
        if (data?.userOffs && data?.userOffs.length > 0) {
          for (let useroff of data?.userOffs) {
            if (useroff.dayList && useroff.dayList.length > 0) {
              let i = useroff.dayList.findIndex(
                (x) =>
                  moment(x.Day).format("DD-MM-YYYY") ===
                  moment(filters.From).format("DD-MM-YYYY"),
              );
              if (i > -1) {
                let { off } = useroff.dayList[i];
                if (off) {
                  if (off.isOff) {
                    dataOffline.push({
                      start: moment(filters.From)
                        .set({
                          hour: moment(TimeOpen, "HH:mm").get("hour"),
                          minute: moment(TimeOpen, "HH:mm").get("minute"),
                          second: 0,
                        })
                        .toDate(),
                      end: moment(filters.To)
                        .startOf("day")
                        .add(moment.duration(TimeClose))
                        .seconds(0)
                        .toDate(),
                      resourceIds: [useroff.user.ID],
                      display: "background",
                      extendedProps: {
                        noEvent: true,
                      },
                      className: ["fc-no-event"],
                    });
                  } else {
                    dataOffline.push({
                      start: moment(filters.From)
                        .set({
                          hour: moment(TimeOpen, "HH:mm").get("hour"),
                          minute: moment(TimeOpen, "HH:mm").get("minute"),
                          second: 0,
                        })
                        .toDate(),
                      end: moment(filters.To)
                        .set({
                          hour: moment(off.TimeFrom, "HH:mm").get("hour"),
                          minute: moment(off.TimeFrom, "HH:mm").get("minute"),
                          second: 0,
                        })
                        .toDate(),
                      resourceIds: [useroff.user.ID],
                      display: "background",
                      extendedProps: {
                        noEvent: true,
                      },
                      className: ["fc-no-event"],
                    });
                    dataOffline.push({
                      start: moment(filters.From)
                        .set({
                          hour: moment(off.TimeTo, "HH:mm").get("hour"),
                          minute: moment(off.TimeTo, "HH:mm").get("minute"),
                          second: 0,
                        })
                        .toDate(),
                      end: moment(filters.To)
                        .startOf("day")
                        .add(moment.duration(TimeClose))
                        .seconds(0)
                        .toDate(),
                      resourceIds: [useroff.user.ID],
                      display: "background",
                      extendedProps: {
                        noEvent: true,
                      },
                      className: ["fc-no-event"],
                    });
                  }
                }
              }
            }
          }
        }
      }

      if (ListLock && ListLock?.ListLocks.length > 0) {
        let LockCrIndex = ListLock?.ListLocks.findIndex(
          (x) => x.StockID === filters.StockID,
        );
        if (LockCrIndex > -1 && ListLock?.ListLocks[LockCrIndex].ListDisable) {
          for (let DateDisable of ListLock?.ListLocks[LockCrIndex]
            .ListDisable) {
            if (
              moment(DateDisable.Date).format("YYYY-MM-DD") === filters.From
            ) {
              for (let TimeClose of DateDisable.TimeClose) {
                let timeStart = moment(TimeClose.Start, "HH:mm");
                let timeEnd = moment(TimeClose.End, "HH:mm");

                dataOffline.push({
                  start: moment(DateDisable.Date)
                    .set({
                      hour: timeStart.get("hour"),
                      minute: timeStart.get("minute"),
                      second: "00",
                    })
                    .toDate(),
                  end: moment(DateDisable.Date)
                    .set({
                      hour: timeEnd.get("hour"),
                      minute: timeEnd.get("minute"),
                      second: "00",
                    })
                    .toDate(),
                  display: "background",
                  className: ["fc-no-event fc-no-event-lock"],
                });
              }
            }
          }
        }
      }

      let StaffsAdd = [];
      const allUsers =
        window?.top?.Info?.AllGroups?.flatMap((group) =>
          Array.isArray(group.Users) ? group.Users : [],
        ) || [];
      const getUserServices = (ids) => {
        if (!ids) return [];
        const userIDs = new Set(
          String(ids)
            .split(",")
            .map(Number),
        );
        return allUsers.filter((user) => userIDs.delete(user.ID));
      };

      let dataBooks =
        data.books && Array.isArray(data.books)
          ? data.books
              .map((item) => {
                let newItem = { ...item };

                newItem.UserServices = getUserServices(item.UserServiceIDs);
                if (
                  window?.top?.Info?.AllGroups &&
                  window?.top?.Info?.AllGroups.length > 0
                ) {
                  if (newItem.UserID) {
                    newItem.UserName = window?.top?.Info?.AllGroups.flatMap(
                      (g) => (Array.isArray(g.Users) ? g.Users : []),
                    ) // gom tất cả user
                      .filter((u) => u.ID === newItem.UserID)
                      .reduce((acc, user) => {
                        // loại trừ trùng ID
                        if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                        return acc;
                      }, [])
                      .map((u) => u.FullName)
                      .toString();
                  }
                }
                return newItem;
              })
              .map((item) => {
                let TreatmentJson = item?.TreatmentJson
                  ? JSON.parse(item?.TreatmentJson)
                  : "";

                if (item.UserServices && item.UserServices.length > 0) {
                  for (let u of item.UserServices) {
                    let index = Staffs?.data?.findIndex((x) => x.id === u.ID);
                    if (index === -1) {
                      StaffsAdd.push({
                        ...u,
                        id: u.ID,
                        title: u.FullName,
                        order: 99999,
                        isPush: true,
                      });
                    }
                  }
                }
                return {
                  ...item,
                  start: item.BookDate,
                  end: moment(item.BookDate)
                    .add(getCalendarRootMinutes(item.RootMinutes), "minutes")
                    .add(bufferAfterMinutes, "minutes")
                    .toDate(),
                  title: item.RootTitles,
                  className: `fc-event-solid-${getStatusClss(
                    item.Status,
                    item,
                  )}`,
                  resourceIds:
                    topCalendar?.type?.value === "resourceTimelineDay"
                      ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                      : item.UserServices &&
                        Array.isArray(item.UserServices) &&
                        item.UserServices.length > 0
                      ? item.UserServices.map((item) => item.ID)
                      : [0],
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
                  Star: checkStar(item),
                  isBook: true,
                };
              })
          : [];

      let dataBooksAuto =
        data.osList && Array.isArray(data.osList)
          ? data.osList.map((item) => {
              const matchedUsers = getUserServices(item.UserServiceIDs);
              const userServices = matchedUsers.length
                ? matchedUsers
                : Array.isArray(item.staffs)
                ? item.staffs
                : [];

              for (const user of userServices) {
                if (
                  Staffs?.data?.findIndex((staff) => staff.id === user.ID) ===
                  -1
                ) {
                  StaffsAdd.push({
                    ...user,
                    id: user.ID,
                    title: user.FullName,
                    order: 99999,
                    isPush: true,
                  });
                }
              }
              return {
                ...item,
                UserServices: userServices,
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
                  item?.os?.RoomStatus === "done" ? "bg-stripes" : ""
                }`,
                resourceIds:
                  topCalendar?.type?.value === "resourceTimelineDay"
                    ? [item?.os?.RoomID || 0]
                    : userServices.length > 0
                    ? userServices.map((user) => user.ID)
                    : [0],
              };
            })
          : [];

      if (StaffsAdd && StaffsAdd.length > 0) {
        addStaffs(StaffsAdd);
      }

      if (topCalendar?.type?.value === "resourceTimelineDay") {
        dataBooks = dataBooks.filter(
          (x) =>
            dataBooksAuto.findIndex((o) => o?.Member?.ID === x?.Member?.ID) ===
            -1,
        );
      }

      return [...dataBooks, ...dataBooksAuto, ...dataOffline];
    },
    enabled: Boolean(
      filters &&
        filters.From &&
        !BanTimeCalendar?.isLoading &&
        Staffs?.data?.length > 0 &&
        SettingCalendar.isFetched &&
        SettingCalendar.isSuccess,
    ),
  });

  window.top.calendarRefetch = () => {
    return ListCalendars.refetch();
  };

  const onRefresh = (callback) =>
    ListCalendars.refetch().then(() => callback && callback());

  const onOpenModalLock = () => {
    setIsModalLock(true);
  };

  const onHideModalLock = () => {
    setIsModalLock(false);
    setBtnLoadingLock(false);
  };

  const onOpenModalRoom = () => {
    setIsModalRoom(true);
  };

  const onHideModalRoom = () => {
    setIsModalRoom(false);
  };

  const renderColor = (book) => {
    let rs = [];
    if (book.Roots && book.Roots.length > 0) {
      let { OriginalServices } = SettingCalendar.data;
      for (let i of OriginalServices) {
        if (book.Roots.findIndex((x) => x.ID === i.value) > -1) {
          rs.push(i);
        }
      }
    }
    if (book?.os) {
      let { OriginalServices } = SettingCalendar.data;
      for (let i of OriginalServices) {
        if (
          i.value === book?.os?.ProdServiceID ||
          i.value === book?.os?.ProdServiceID2
        ) {
          rs.push(i);
        }
      }
    }
    return rs
      .map(
        (x) =>
          `<div class="w-5px" style="background: ${x.color}; flex-grow: 1;"></div>`,
      )
      .join("");
  };

  return (
    <div
      className={clsx(
        "ezs-calendar",
        isSidebarCollapsed && "sidebar-collapsed",
      )}
      style={{
        "--fc-timegrid-slot-height":
          GlobalConfig?.Admin?.PosCalendarSlotHeight || "40px",
        "--fc-timegrid-event-slot-height": GlobalConfig?.Admin
          ?.isMultipleMembersBook
          ? "auto"
          : "56px",
      }}
    >
      <div className="px-0 container-fluid h-100">
        <div className="d-flex flex-column flex-xl-row h-100">
          <SidebarCalendar
            filters={filters}
            onOpenModal={onOpenModal}
            onSubmit={getFiltersBooking}
            //initialView={initialView}
            //initialView={topCalendar.view}
            loading={ListCalendars.isLoading}
            onOpenFilter={onOpenFilter}
            onHideFilter={onHideFilter}
            isFilter={isFilter}
            headerTitle={headerTitle}
            onOpenModalLock={onOpenModalLock}
            onOpenModalRoom={onOpenModalRoom}
            isRooms={isRooms}
            TagsList={
              SettingCalendar?.data?.Tags
                ? SettingCalendar?.data?.Tags.split(",").map((x) => ({
                    label: x,
                    value: x,
                  }))
                : []
            }
          />
          <div className="flex flex-col ezs-calendar__content">
            <div className="flex justify-between mb-4">
              <div className="flex flex-1 gap-2 mr-2 md:mr-0">
                <button
                  type="button"
                  className="calendar-sidebar-toggle transition h-[40px] w-[40px] shrink-0 d-none d-xl-flex items-center justify-center rounded-sm bg-gray-100 text-gray-800 hover:bg-gray-200 hover:text-gray-900"
                  aria-label="Ẩn/hiện thanh bên"
                  aria-expanded={!isSidebarCollapsed}
                  title="Ẩn/hiện thanh bên"
                  onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M4 6h16" />
                    <path d="M4 12h16" />
                    <path d="M4 18h16" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={clsx(
                    "transition h-[40px] px-3 hidden md:flex items-center rounded-sm font-medium bg-[#ede7fe] text-[#8561f9] hover:text-white hover:bg-[#8561f9]",
                    moment(topCalendar.day).format("DD-MM-YYYY") ===
                      moment().format("DD-MM-YYYY") && "opacity-60",
                  )}
                  onClick={() => {
                    setTopCalendar((prevState) => ({
                      ...prevState,
                      day: moment().toDate(),
                    }));
                    if (Staffs?.data?.some((x) => x.isPush)) {
                      Staffs.refetch();
                    }
                  }}
                  disabled={
                    moment(topCalendar.day).format("DD-MM-YYYY") ===
                    moment().format("DD-MM-YYYY")
                  }
                >
                  Hôm nay
                </button>
                <div className="md:w-[250px] relative">
                  <DateTimePicker
                    selected={topCalendar.day}
                    dateFormat="EEE ,dd/MM/yyyy"
                    onChange={(val) => {
                      setTopCalendar((prevState) => ({
                        ...prevState,
                        day: val,
                      }));
                      if (Staffs?.data?.some((x) => x.isPush)) {
                        Staffs.refetch();
                      }
                    }}
                    showMonthYearPicker={
                      topCalendar?.type?.value === "dayGridMonth"
                    }
                  />
                  <div className="absolute top-0 right-0 hidden h-full md:block">
                    <button
                      type="button"
                      className="bg-transparent w-[25px] h-full group"
                      onClick={() => {
                        if (topCalendar?.type?.value === "dayGridMonth") {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .subtract(1, "months")
                              .toDate(),
                          }));
                        } else if (
                          topCalendar?.type?.value === "timeGridWeek"
                        ) {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .subtract(1, "weeks")
                              .toDate(),
                          }));
                        } else {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .subtract(1, "days")
                              .toDate(),
                          }));
                        }
                        if (Staffs?.data?.some((x) => x.isPush)) {
                          Staffs.refetch();
                        }
                      }}
                    >
                      <i className="fa-regular fa-chevron-left text-[15px] group-hover:!text-primary"></i>
                    </button>
                    <button
                      type="button"
                      className="bg-transparent w-[25px] h-full group"
                      onClick={() => {
                        if (topCalendar?.type?.value === "dayGridMonth") {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .add(1, "months")
                              .toDate(),
                          }));
                        } else if (
                          topCalendar?.type?.value === "timeGridWeek"
                        ) {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .add(1, "weeks")
                              .toDate(),
                          }));
                        } else {
                          setTopCalendar((prevState) => ({
                            ...prevState,
                            day: moment(prevState.day)
                              .add(1, "days")
                              .toDate(),
                          }));
                        }

                        if (Staffs?.data?.some((x) => x.isPush)) {
                          Staffs.refetch();
                        }
                      }}
                    >
                      <i className="fa-regular fa-chevron-right text-[15px] group-hover:!text-primary"></i>
                    </button>
                  </div>
                </div>
                <button
                  className="rounded-[4px] bg-primary-light text-primary px-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  type="button"
                  onClick={() => ListCalendars?.refetch()}
                  disabled={ListCalendars?.isFetching}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className={clsx(
                      "w-5 h-5",
                      ListCalendars?.isFetching && "animate-spin",
                    )}
                  >
                    <path
                      fillRule="evenodd"
                      d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>

              <div className="flex gap-[8px]">
                {isQLDL && (
                  <Select
                    placeholder="Chọn cơ sở"
                    options={pos_mng_pos_mng?.StockRoles || []}
                    value={pos_mng_pos_mng?.StockRoles?.filter(
                      (x) => x.ID === Number(AuthCrStockID),
                    )}
                    onChange={(val) => {
                      dispatch(
                        setCrStockID({
                          CrStockID: val?.value,
                        }),
                      );
                    }}
                    menuPosition="fixed"
                    styles={{
                      menuPortal: (base) => ({
                        ...base,
                        zIndex: 9999,
                      }),
                    }}
                    menuPortalTarget={document.body}
                    isClearable={false}
                    className="select-control w-[165px] md:w-[230px] select-control-solid font-medium hidden md:block"
                    classNamePrefix="select"
                  />
                )}

                {isCalendarKaraoke && (
                  <PickerCalendarOnlyRooms
                    onOpenModal={onOpenModal}
                    setInitialValue={setInitialValue}
                    ref={CalendarOnlyRoomsRef}
                    isTelesales={isTelesales}
                    setTelesalesService={setTelesalesService}
                  >
                    {() => null}
                  </PickerCalendarOnlyRooms>
                )}
                <PickerCareSchedule>
                  {(CareSchedule) => (
                    <PickerCalendarClass
                      TimeOpen={TimeOpen}
                      TimeClose={TimeClose}
                      ref={CalendarClassRef}
                    >
                      {(CalendarClass) => (
                        <PickerControlBookOnline>
                          {(ControlBookOnline) => (
                            <PickerCalendarRooms
                              onOpenModal={onOpenModal}
                              setInitialValue={setInitialValue}
                              ref={CalendarRoomsRef}
                              isTelesales={isTelesales}
                              setTelesalesService={setTelesalesService}
                            >
                              {(CalendarRooms) => (
                                <Select
                                  options={[
                                    ...optionsCalendar,
                                    {
                                      value: "PickerCalendarOnlyRooms",
                                      icon: "fa-door-open !text-[#1bc5bd]",
                                      label: "Phòng",
                                      hidden: !isCalendarKaraoke,
                                    },
                                    {
                                      value: "PickerCalendarRooms",
                                      icon: "fa-users-cog !text-[#1bc5bd]",
                                      label: "Nhân viên / Phòng",
                                      hidden: false,
                                    },

                                    {
                                      value: "PickerCalendarClass",
                                      icon: "fa-graduation-cap !text-[#ffa800]",
                                      label: "Bảng lịch lớp học",
                                      hidden: !lop_hoc_pt,
                                    },
                                    {
                                      value: "PickerControlBookOnline",
                                      icon: "fa-globe !text-[#1bc5bd]",
                                      label: "Kiểm soát đặt lịch Online",
                                      hidden: !SettingBookOnline,
                                    },
                                    {
                                      value: "PickerCareSchedule",
                                      icon: "fa-heart !text-[#f64e60]",
                                      label: "Lịch chăm sóc",
                                      hidden: true,
                                    },
                                  ].filter((x) => !x.hidden)}
                                  formatOptionLabel={(option, { context }) =>
                                    context === "menu" ? (
                                      <span className="flex items-center">
                                        <i
                                          className={`fas ${option.icon} fa-fw !w-[20px] !p-0 mr-3 !text-[14px] shrink-0`}
                                          aria-hidden="true"
                                        />
                                        <span>{option.label}</span>
                                      </span>
                                    ) : (
                                      option.label
                                    )
                                  }
                                  value={topCalendar.type}
                                  onChange={(val) => {
                                    if (val?.value === "PickerCalendarClass") {
                                      CalendarClass.open();
                                    } else if (
                                      val?.value === "PickerControlBookOnline"
                                    ) {
                                      ControlBookOnline.open();
                                    } else if (
                                      val?.value === "PickerCalendarRooms"
                                    ) {
                                      CalendarRooms.open();
                                    } else if (
                                      val?.value === "PickerCalendarOnlyRooms"
                                    ) {
                                      CalendarOnlyRoomsRef?.current?.open();
                                    } else if (
                                      val?.value === "PickerCareSchedule"
                                    ) {
                                      CareSchedule.open();
                                    } else {
                                      setTopCalendar((prevState) => ({
                                        ...prevState,
                                        type: val,
                                      }));
                                    }
                                  }}
                                  menuPosition="fixed"
                                  styles={{
                                    menuPortal: (base) => ({
                                      ...base,
                                      zIndex: 9999,
                                    }),
                                  }}
                                  menuPortalTarget={document.body}
                                  isClearable={false}
                                  className="select-control w-[155px] md:w-[230px] select-control-solid font-medium"
                                  classNamePrefix="select"
                                />
                              )}
                            </PickerCalendarRooms>
                          )}
                        </PickerControlBookOnline>
                      )}
                    </PickerCalendarClass>
                  )}
                </PickerCareSchedule>
                {window.top?.GlobalConfig?.Admin
                  ?.Nola_chinhsachluongchitiet && (
                  <PickerBookingStatus
                    onBook={(booking) => {
                      setInitialValue(booking);
                      onOpenModal();
                    }}
                  >
                    {({ open }) => (
                      <button
                        type="button"
                        onClick={open}
                        className="group flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[4px] bg-primary-light px-3 font-medium text-primary transition hover:bg-primary hover:!text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          className="h-5 w-5 shrink-0 group-hover:!text-white"
                          aria-hidden="true"
                        >
                          <circle cx="10.5" cy="10.5" r="6.75" />
                          <path strokeLinecap="round" d="m16 16 4.25 4.25" />
                        </svg>
                        Tra cứu lịch
                      </button>
                    )}
                  </PickerBookingStatus>
                )}
                {!isTelesales && (
                  <Dropdown className="w-auto">
                    <Dropdown.Toggle className="!bg-[#ede7fe] hover:!bg-[#8561f9] !border-0 h-[40px] px-10px w-100 hide-icon-after no-after group">
                      <i className="fa-light fa-gear pr-0 text-[15px] !text-[#8561f9] group-hover:!text-white"></i>
                    </Dropdown.Toggle>

                    <Dropdown.Menu className="w-[260px]" variant="dark">
                      {pos_mng_pos_mng?.hasRight && (
                        <PickerSettingCalendar
                          SettingCalendar={SettingCalendar}
                        >
                          {({ open }) => (
                            <Dropdown.Item href="#" onClick={open}>
                              <i
                                className="fas fa-table fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#2196f3]"
                                aria-hidden="true"
                              />
                              Cài đặt bảng lịch
                            </Dropdown.Item>
                          )}
                        </PickerSettingCalendar>
                      )}

                      {!isTelesales && (
                        <Dropdown.Item href="#" onClick={onOpenModalLock}>
                          <i
                            className="fas fa-calendar-times fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#f64e60]"
                            aria-hidden="true"
                          />
                          Cài đặt khóa lịch
                        </Dropdown.Item>
                      )}
                      {!isTelesales && isRooms && (
                        <Dropdown.Item href="#" onClick={onOpenModalRoom}>
                          <i
                            className="fas fa-door-open fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#8950fc]"
                            aria-hidden="true"
                          />
                          Cài đặt phòng
                        </Dropdown.Item>
                      )}
                      {!isTelesales && isRooms_nang_cao && (
                        <ModalRoomAdv>
                          {({ open }) => (
                            <Dropdown.Item href="#" onClick={open}>
                              <i
                                className="fas fa-tags fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#8950fc]"
                                aria-hidden="true"
                              />
                              Cài đặt tags giường
                            </Dropdown.Item>
                          )}
                        </ModalRoomAdv>
                      )}
                      {SettingBookOnline && (
                        <PickerSettingBookOnline
                          TimeOpen={TimeOpen}
                          TimeClose={TimeClose}
                        >
                          {({ open }) => (
                            <Dropdown.Item href="#" onClick={open}>
                              <i
                                className="fas fa-globe fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#1bc5bd]"
                                aria-hidden="true"
                              />
                              Cài đặt đặt lịch Online
                            </Dropdown.Item>
                          )}
                        </PickerSettingBookOnline>
                      )}
                      {lop_hoc_pt && (
                        <PickerClass TimeOpen={TimeOpen} TimeClose={TimeClose}>
                          {({ open }) => (
                            <Dropdown.Item href="#" onClick={open}>
                              <i
                                className="fas fa-graduation-cap fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#ffa800]"
                                aria-hidden="true"
                              />
                              Cài đặt lớp học
                            </Dropdown.Item>
                          )}
                        </PickerClass>
                      )}
                      {GlobalConfig?.Admin?.roster && (
                        <Dropdown.Item
                          href="#"
                          onClick={() => {
                            window?.top?.RosterSettingsModal &&
                              window?.top?.RosterSettingsModal();
                          }}
                        >
                          <i
                            className="fas fa-user-clock fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#3699ff]"
                            aria-hidden="true"
                          />
                          Cài đặt ca Roster
                        </Dropdown.Item>
                      )}
                      {GlobalConfig?.Admin?.chinhsachluongchitiet && (
                        <Dropdown.Item
                          href="#"
                          onClick={() => {
                            window?.top?.ExtraSalarySettingsModal &&
                              window?.top?.ExtraSalarySettingsModal();
                          }}
                        >
                          <i
                            className="fas fa-parking fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#ffa800]"
                            aria-hidden="true"
                          />
                          Cài đặt phụ cấp gửi xe
                        </Dropdown.Item>
                      )}
                      <PickerCalendarStaffsSort>
                        {({ open }) => (
                          <Dropdown.Item
                            href="#"
                            onClick={() => {
                              open();
                            }}
                          >
                            <i
                              className="fas fa-sort-amount-down fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#1bc5bd]"
                              aria-hidden="true"
                            />
                            Sắp xếp nhân viên
                          </Dropdown.Item>
                        )}
                      </PickerCalendarStaffsSort>
                      {GlobalConfig?.Admin?.Feedbackpro && (
                        <PickerRatingService>
                          {({ open }) => (
                            <Dropdown.Item
                              href="#"
                              onClick={() => {
                                open();
                              }}
                            >
                              <i
                                className="fas fa-star fa-fw !w-[20px] !p-0 mr-3 !text-[14px] !text-[#ffa800]"
                                aria-hidden="true"
                              />
                              Quản lý đánh giá
                            </Dropdown.Item>
                          )}
                        </PickerRatingService>
                      )}
                    </Dropdown.Menu>
                  </Dropdown>
                )}
              </div>
            </div>
            <div className={clsx("grow position-relative")}>
              {(ListCalendars.isLoading || ListCalendars.isRefetching) && (
                <div className="absolute top-0 left-0 z-50 flex items-center justify-center w-full h-full">
                  <div role="status">
                    <svg
                      aria-hidden="true"
                      className="w-8 h-8 text-gray-500 animate-spin fill-blue-600"
                      viewBox="0 0 100 101"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z"
                        fill="currentColor"
                      />
                      <path
                        d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z"
                        fill="currentFill"
                      />
                    </svg>
                    <span className="sr-only">Loading...</span>
                  </div>
                </div>
              )}

              <FullCalendar
                firstDay={1}
                handleWindowResize={true}
                ref={calendarRef}
                themeSystem="unthemed"
                locale={viLocales}
                initialDate={topCalendar.day}
                initialView={topCalendar?.type?.value} //timeGridDay
                schedulerLicenseKey="GPL-My-Project-Is-Open-Source"
                aspectRatio="3"
                editable={false}
                navLinks={true}
                allDaySlot={false}
                views={{
                  dayGridMonth: {
                    dayMaxEvents: 2,
                    dateClick: ({ date }) => {
                      //if (isTelesales) return;
                      setInitialValue({ ...initialValue, BookDate: date });
                      onOpenModal();
                    },
                    slotMinTime: TimeOpen,
                    slotMaxTime: TimeClose,
                  },
                  timeGridWeek: {
                    eventMaxStack: 2,
                    duration: { days: width > 991 ? 7 : 3 },
                    slotLabelContent: ({ date, text }) => {
                      return (
                        <>
                          <span className="font-size-min gird-time font-number">
                            {text}
                            {/* {moment(date).format("A")} */}
                          </span>
                          <span className="font-size-min font-number w-55px d-block"></span>
                        </>
                      );
                    },
                    dayHeaderContent: ({ date, isToday, ...arg }) => {
                      return (
                        <div className="font-number">
                          <div
                            className={`date-mm ${isToday && "text-primary"}`}
                          >
                            {moment(date).format("ddd")}
                          </div>
                          <div
                            className={`w-40px h-40px d-flex align-items-center justify-content-center rounded-circle date-dd ${isToday &&
                              "bg-primary text-white"}`}
                          >
                            {moment(date).format("DD")}
                          </div>
                        </div>
                      );
                    },
                    nowIndicator: true,
                    now: moment(new Date()).format("YYYY-MM-DD HH:mm"),
                    scrollTime: moment(new Date()).format("HH:mm"),
                    dateClick: ({ date, allDay }) => {
                      if (!allDay && isClosedOvernight(date)) return;
                      //if (isTelesales) return;
                      setInitialValue({ ...initialValue, BookDate: date });
                      onOpenModal();
                    },
                    slotMinTime: TimeOpen,
                    slotMaxTime: TimeClose,
                  },
                  timeGridDay: {
                    slotEventOverlap: false,
                    dayMinWidth: getDayCalendarMinWidth(ListCalendars?.data),
                    slotLabelContent: ({ date, text }) => {
                      return (
                        <>
                          <span className="font-size-min gird-time font-number">
                            {text}
                            {/* {moment(date).format("A")} */}
                          </span>
                          <span className="font-size-min font-number w-55px d-block"></span>
                        </>
                      );
                    },
                    dayHeaderContent: ({ date, isToday, ...arg }) => {
                      return (
                        <div className="font-number">
                          <div className={`date-mm text-center`}>
                            {moment(date).format("ddd")}
                          </div>
                          <div
                            className={`w-40px h-40px d-flex align-items-center justify-content-center rounded-circle date-dd`}
                          >
                            {moment(date).format("DD")}
                          </div>
                        </div>
                      );
                    },
                    nowIndicator: true,
                    now: moment(new Date()).format("YYYY-MM-DD HH:mm"),
                    scrollTime: moment(new Date()).format("HH:mm"),
                    dateClick: ({ date, allDay }) => {
                      if (!allDay && isClosedOvernight(date)) return;
                      //if (isTelesales) return;
                      setInitialValue({ ...initialValue, BookDate: date });
                      onOpenModal();
                    },
                    slotMinTime: TimeOpen,
                    slotMaxTime: TimeClose,
                  },
                  resourceTimeGridDay: {
                    dayMinWidth: width > 768 ? 300 : 200,
                    allDaySlot: false,
                    type: "resourceTimeline",
                    nowIndicator: true,
                    now: moment(new Date()).format("YYYY-MM-DD HH:mm"),
                    scrollTime: moment(new Date()).format("HH:mm"),
                    resourceAreaWidth: width > 768 ? "300px" : "200px",
                    stickyHeaderDates: true,
                    slotMinTime: TimeOpen,
                    slotMaxTime: TimeClose,
                    buttonText: "Nhân viên",
                    resourceAreaHeaderContent: () => "Nhân viên",
                    resourceLabelContent: ({ resource }) => {
                      return (
                        <div className="d-flex align-items-center flex-column">
                          <button
                            type="button"
                            className="p-0 text-left capitalize btn btn-link text-dark title-staff"
                            onClick={() => {
                              setInitialValue({
                                UserServiceIDs:
                                  Number(resource.id) > 0
                                    ? [
                                        {
                                          value: resource.id,
                                          label: resource.title,
                                        },
                                      ]
                                    : [],
                              });
                              onOpenModal();
                            }}
                          >
                            {resource._resource.title}
                            {resource.extendedProps?.isPush && (
                              <span className="pl-1 text-sm text-danger">
                                (*)
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    },
                    slotLabelContent: ({ date, text }) => {
                      return (
                        <>
                          <span className="font-size-min gird-time font-number">
                            {text}
                            {/* {moment(date).format("A")} */}
                          </span>
                          <span className="font-size-min font-number w-55px d-block"></span>
                        </>
                      );
                    },
                    dateClick: ({ resource, jsEvent, date }) => {
                      if (isClosedOvernight(date)) return;
                      if (
                        //isTelesales ||
                        jsEvent.target.classList.contains("fc-no-event")
                      )
                        return;
                      setInitialValue({
                        ...initialValue,
                        BookDate: date,
                        UserServiceIDs:
                          Number(resource._resource?.id) > 0
                            ? [
                                {
                                  value: resource._resource.id,
                                  label: resource._resource.title,
                                },
                              ]
                            : [],
                      });
                      onOpenModal();
                    },
                  },
                  resourceTimelineDay: {
                    type: "resourceTimelineDay",
                    eventMaxStack: 2,
                    nowIndicator: true,
                    now: moment(new Date()).format("YYYY-MM-DD HH:mm"),
                    scrollTime: moment(new Date()).format("HH:mm"),
                    resourceAreaWidth: width > 768 ? "220px" : "150px",
                    slotMinWidth: 90,
                    stickyHeaderDates: true,
                    slotMinTime: TimeOpen,
                    slotMaxTime: TimeClose,
                    buttonText: "Phòng",
                    resourceAreaHeaderContent: () => "Phòng",
                    resourceLabelContent: ({ resource }) => (
                      <button
                        type="button"
                        className="p-0 text-left btn btn-link text-dark"
                        onClick={() => {
                          setInitialValue({
                            TreatmentJson: getCalendarRoomOption(resource),
                          });
                          onOpenModal();
                        }}
                      >
                        {resource.title}
                      </button>
                    ),
                    dateClick: ({ resource, date }) => {
                      if (isClosedOvernight(date)) return;
                      if (!resource) return;
                      setInitialValue({
                        BookDate: date,
                        TreatmentJson: getCalendarRoomOption(resource),
                      });
                      onOpenModal();
                    },
                    slotLabelContent: ({ date, text }) => {
                      return (
                        <>
                          <span className="gird-time font-number text-primary">
                            {moment(date).format("HH:mm")}
                          </span>
                          <span className="font-size-min font-number w-55px d-block"></span>
                        </>
                      );
                    },
                  },
                  listWeek: {
                    type: "listWeek",
                    scrollTime: moment(new Date()).format("HH:mm"),
                    now: moment(new Date()).format("YYYY-MM-DD HH:mm"),
                  },
                }}
                plugins={[
                  dayGridPlugin,
                  interactionPlugin,
                  timeGridPlugin,
                  listPlugin,
                  resourceTimeGridPlugin,
                  resourceTimelinePlugin,
                  scrollGridPlugin,
                ]}
                resourceGroupField="RoomTitle"
                resources={
                  topCalendar?.type?.value === "resourceTimelineDay"
                    ? ListRooms.data
                    : Staffs?.data || []
                }
                resourceOrder={
                  topCalendar?.type?.value === "resourceTimelineDay"
                    ? "title"
                    : "order,id"
                }
                // Ghép khoảng nghỉ thành background event để dùng nền gạch chéo có sẵn.
                events={[
                  ...(ListCalendars?.data || []),
                  ...(["dayGridMonth", "listWeek"].includes(
                    topCalendar?.type?.value,
                  )
                    ? []
                    : closedOvernightRanges.map((range) => ({
                        ...range,
                        display: "background",
                        className: "fc-no-event",
                        extendedProps: { noEvent: true },
                        resourceIds: (topCalendar?.type?.value ===
                        "resourceTimelineDay"
                          ? ListRooms.data || []
                          : Staffs.data || []
                        ).map((resource) => String(resource.id)),
                      }))),
                ]}
                // headerToolbar={{
                //   left: "prev,next today",
                //   center: "title",
                //   right: isRooms
                //     ? "dayGridMonth,timeGridWeek,timeGridDay,listWeek,resourceTimeGridDay,resourceTimelineDay"
                //     : "dayGridMonth,timeGridWeek,timeGridDay,listWeek,resourceTimeGridDay", //resourceTimeGridDay
                // }}
                headerToolbar={false}
                //selectable={true}
                selectMirror={true}
                moreLinkContent={({ num, view }) => {
                  if (
                    view.type === "timeGridWeek" ||
                    view.type === "timeGridDay"
                  ) {
                    return <>+ {num}</>;
                  }
                  return <>Xem thêm + {num}</>;
                }}
                eventClick={({ event, el }) => {
                  const { _def, extendedProps } = event;
                  //if (_def.extendedProps.os && isTelesales) return;
                  if (extendedProps?.noEvent) return;

                  if (_def.extendedProps.os) {
                    if (isTelesales) {
                      setTelesalesService(extendedProps);
                      return;
                    }
                    if (
                      topCalendar?.type?.value === "resourceTimelineDay" &&
                      _def.extendedProps.os?.Status === "done" &&
                      _def.extendedProps.os?.RoomStatus !== "done"
                    ) {
                      let { ID, RoomID } = _def.extendedProps.os;
                      Swal.fire({
                        title: "Bàn đã dọn dẹp xong ?",
                        text:
                          "Xác nhận bàn đã dọn dẹp. Có thể tiếp nhận khách hàng !",
                        icon: "warning",
                        showCancelButton: true,
                        confirmButtonColor: "#3085d6",
                        cancelButtonColor: "#d33",
                        confirmButtonText: "Xác nhận",
                        cancelButtonText: "Huỷ",
                        showLoaderOnConfirm: true,
                        preConfirm: () =>
                          new Promise((resolve, reject) => {
                            CalendarCrud.updateRoom({
                              rooms: [
                                {
                                  ID: ID,
                                  RoomID: RoomID,
                                  RoomStatus: "done",
                                },
                              ],
                            }).then(() => onRefresh(() => resolve()));
                          }),
                        allowOutsideClick: () => !Swal.isLoading(),
                      }).then((result) => {
                        if (result.isConfirmed)
                          toast.success("Xác nhận thành công.");
                      });
                    } else {
                      window?.top?.BANGLICH_BUOI &&
                        window?.top?.BANGLICH_BUOI(
                          _def.extendedProps,
                          onRefresh,
                        );
                    }
                    return;
                  }
                  setInitialValue(_def.extendedProps);
                  onOpenModal();
                }}
                eventContent={(arg) => {
                  const { event, view } = arg;
                  const { extendedProps } = event._def;
                  let italicEl = document.createElement("div");
                  italicEl.classList.add("fc-content");
                  const staffNames =
                    window?.top?.GlobalConfig?.Admin?.calendar_book_show_staff &&
                    Array.isArray(extendedProps?.UserServices)
                      ? extendedProps.UserServices.map((user) => user?.FullName)
                          .filter(Boolean)
                          .join(", ")
                      : "";
                  const staffLine = staffNames
                    ? '<div class="line-clamp-2 whitespace-normal break-words" data-calendar-book-staff></div>'
                    : "";

                  let AmountPeople = 1;
                  let newDesc = "";
                  if (extendedProps.Desc) {
                    let descSplit = extendedProps.Desc.split("\n");
                    for (let i of descSplit) {
                      if (i.includes("Số lượng khách:")) {
                        let SL = Number(i.match(/\d+/)[0]);
                        AmountPeople = Number(SL);
                      }
                      if (i.includes("Ghi chú:")) {
                        newDesc = i.replaceAll("Ghi chú: ", "");
                      }
                    }
                  }
                  if (
                    typeof extendedProps !== "object" ||
                    Object.keys(extendedProps).length > 0
                  ) {
                    if (view.type !== "listWeek") {
                      italicEl.innerHTML = `<div class="fc-title">
                      <div class="position-absolute h-100 top-0 left-0 d-flex flex-column">
                        ${renderColor(extendedProps)}
                      </div>
                    <div class="d-flex justify-content-between"><div><span class="fullname">${
                      AmountPeople > 1 ? `[${AmountPeople}]` : ``
                    } ${
                        extendedProps?.AtHome
                          ? `<i class="fas fa-home text-white font-size-xs"></i>`
                          : ""
                      } ${
                        newDesc
                          ? `<span class="text-[#ffeb3b]"><i class="fas fa-exclamation-triangle text-[#ffeb3b] font-size-xs"></i></span>`
                          : ""
                      } ${
                        extendedProps?.Star ? `(${extendedProps.Star})` : ""
                      } ${extendedProps?.MemberCurrent?.FullName ||
                        "Chưa xác định"}</span>${
                        !GlobalConfig?.Admin?.PosHidePhoneCalendar
                          ? `<span class="d-none d-md-inline"> - ${extendedProps
                              ?.MemberCurrent?.MobilePhone ||
                              "Chưa xác định"}</span>`
                          : ``
                      }</div><span class="${(GlobalConfig?.Admin
                        ?.toi_uu_bang_lich ||
                        !extendedProps?.isBook) &&
                        "d-none"}">${extendedProps?.BookCount?.Done ||
                        0}/${extendedProps?.BookCount?.Total || 0}</span></div>
                    <div class="${
                      !GlobalConfig?.Admin?.PosCalendarHideTruncate
                        ? "d-flex"
                        : ""
                    }">
                      <span class="${
                        !GlobalConfig?.Admin?.hideEndBookCalendar
                          ? "w-[90px]"
                          : "w-[38px]"
                      }">${moment(extendedProps?.BookDate).format("HH:mm")} ${
                        !GlobalConfig?.Admin?.hideEndBookCalendar
                          ? `- ${moment(extendedProps?.BookDate)
                              .add(
                                extendedProps?.RootMinutes ||
                                  extendedProps?.os?.RootMinutes ||
                                  60,
                                "minutes",
                              )
                              .format("HH:mm")}`
                          : ``
                      } </span>
                      <span class="${
                        !GlobalConfig?.Admin?.PosCalendarHideTruncate
                          ? "flex-1 text-truncate pl-5px"
                          : ""
                      }">(${extendedProps?.RootMinutes ||
                        extendedProps?.os?.RootMinutes ||
                        60}p) ${
                        extendedProps?.RootTitles
                          ? `- ${extendedProps?.RootTitles}`
                          : ""
                      }</span>
                    </div>
                    ${staffLine}
                    ${
                      GlobalConfig?.Admin?.PosCalendarSlotHeight
                        ? `<div class="line-clamp-2 mt-1.5"><i class="fas fa-comment-alt-edit text-white text-[14px] mr-[4px]"></i>${newDesc}</div>`
                        : ``
                    }
                  </div>`;
                    } else {
                      italicEl.innerHTML = `<div class="fc-title">
                    <div><span class="fullname">${
                      extendedProps?.AtHome
                        ? `<i class="fas fa-home font-size-xs"></i>`
                        : ""
                    } ${
                        newDesc
                          ? `<span class="text-[#ffeb3b]"><i class="fas fa-exclamation-triangle text-[#ffeb3b] font-size-xs"></i></span>`
                          : ""
                      } ${
                        extendedProps?.Star ? `(${extendedProps.Star})` : ""
                      } ${extendedProps?.MemberCurrent.FullName ||
                        "Chưa xác định"}</span><span class="d-none d-md-inline"> - ${extendedProps
                        ?.MemberCurrent?.MobilePhone ||
                        "Chưa xác định"}</span><span> - ${extendedProps?.RootMinutes ||
                        extendedProps?.os?.RootMinutes ||
                        60}p - ${extendedProps?.RootTitles ||
                        "Không xác định"}</span> <span class="${(GlobalConfig
                        ?.Admin?.toi_uu_bang_lich ||
                        !extendedProps?.isBook) &&
                        "d-none"}">- ${extendedProps?.BookCount?.Done ||
                        0}/${extendedProps?.BookCount?.Total || 0}</span></div>
                        ${staffLine}
                        ${
                          GlobalConfig?.Admin?.PosCalendarSlotHeight
                            ? `<div class="line-clamp-2 mt-1.5"><i class="fas fa-comment-alt-edit text-white text-[14px] mr-[4px]"></i>${newDesc}</div>`
                            : ``
                        }
                  </div>`;
                    }
                  } else {
                    italicEl.innerHTML = `<div class="fc-title">
                    Không có lịch
                  </div>`;
                  }
                  if (staffNames) {
                    const staffElement = italicEl.querySelector("[data-calendar-book-staff]");
                    if (staffElement) {
                      staffElement.textContent = `(NV) ${staffNames}`;
                    }
                  }
                  let arrayOfDomNodes = [italicEl];
                  return {
                    domNodes: arrayOfDomNodes,
                  };
                }}
                dayHeaderDidMount={(arg) => {
                  const { view, el, isToday, date } = arg;
                  if (view.type === "listWeek") {
                    el.querySelector(".fc-list-day-text").innerHTML = `
                    <div class="d-flex align-items-center">
                      <span class="font-number text-date ${isToday &&
                        "bg-primary text-white"}">${moment(date).format(
                      "DD",
                    )}</span>
                      <span class="font-number text-date-full pl-2">THG ${moment(
                        date,
                      ).format("MM")}, ${moment(date).format("ddd")}</span>
                    </div>
                  `;
                    el.querySelector(".fc-list-day-side-text").innerHTML = "";
                  }
                }}
                eventDidMount={(arg) => {
                  const { view } = arg;

                  if (view.type === "listWeek") {
                    let today = document.querySelector(".fc-day-today");
                    let elScroll =
                      today?.parentElement?.parentElement?.parentElement;
                    if (elScroll) elScroll.scroll(0, today.offsetTop);
                  }
                }}
                datesSet={({ view, start, end, ...arg }) => {
                  //let calendarElm = document.querySelectorAll(".fc-view-harness");
                  // const newFilters = {
                  //   ...filters,
                  //   StockID: AuthCrStockID,
                  // };

                  // if (view.type === "dayGridMonth") {
                  //   const monthCurrent = moment(end).subtract(1, "month");
                  //   const startOfMonth = moment(monthCurrent)
                  //     .startOf("month")
                  //     .format("YYYY-MM-DD");
                  //   const endOfMonth = moment(monthCurrent)
                  //     .endOf("month")
                  //     .format("YYYY-MM-DD");
                  //   newFilters.From = startOfMonth;
                  //   newFilters.To = endOfMonth;
                  // }
                  // if (
                  //   view.type === "timeGridWeek" ||
                  //   view.type === "listWeek"
                  // ) {
                  //   newFilters.From = moment(start).format("YYYY-MM-DD");
                  //   newFilters.To = moment(end)
                  //     .subtract(1, "days")
                  //     .format("YYYY-MM-DD");
                  // }
                  // if (view.type === "timeGridDay") {
                  //   newFilters.From = moment(start).format("YYYY-MM-DD");
                  //   newFilters.To = moment(start).format("YYYY-MM-DD");
                  // }
                  // if (view.type === "resourceTimeGridDay") {
                  //   newFilters.From = moment(start).format("YYYY-MM-DD");
                  //   newFilters.To = moment(start).format("YYYY-MM-DD");
                  // }
                  // setFilters(newFilters);
                  if (calendarRef?.current) {
                    let calendarApi = calendarRef.current.getApi();
                    setHeaderTitle(
                      calendarApi.currentDataManager.data?.viewTitle,
                    );
                  }
                }}
                noEventsContent={() =>
                  ListCalendars.isLoading ? <></> : "Không có dữ liệu"
                }
              />
            </div>
          </div>
        </div>
      </div>

      <ModalTelesalesService
        os={telesalesService?.os}
        staffs={telesalesService?.staffs}
        onHide={() => setTelesalesService(null)}
      />
      <BookingModal
        show={isModal}
        onHide={onHideModal}
        onSubmit={onSubmitBooking}
        onFinish={onFinish}
        onDelete={onDeleteBooking}
        btnLoading={btnLoading}
        initialValue={initialValue}
        TagsList={
          SettingCalendar?.data?.Tags
            ? SettingCalendar?.data?.Tags.split(",").map((x) => ({
                label: x,
                value: x,
              }))
            : []
        }
        isTelesales={isTelesales}
      />
      <ModalCalendarLock
        show={isModalLock}
        onHide={onHideModalLock}
        ListLock={ListLock}
        onSubmit={onSubmitLock}
        btnLoadingLock={btnLoadingLock}
        AuthCrStockID={AuthCrStockID}
        refetch={BanTimeCalendar.refetch}
        isLoading={BanTimeCalendar.isLoading}
      />
      <ModalRoom
        show={isModalRoom}
        onHide={onHideModalRoom}
        AuthCrStockID={AuthCrStockID}
        StocksList={StocksList}
      />

      <PickerConfirmCheckin
        ref={pickerConfirmRef}
        bufferAfterMinutes={bufferAfterMinutes}
        getStatusClss={getStatusClss}
        getTextToast={getTextToast}
        onHideModal={onHideModal}
        filters={filters}
        ListLock={ListLock}
        topCalendar={topCalendar}
        checkStar={checkStar}
        initialValue={initialValue}
      />
    </div>
  );
}

export default CalendarPage;
