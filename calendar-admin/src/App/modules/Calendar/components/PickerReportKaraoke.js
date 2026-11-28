import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import DatePicker from "react-datepicker";
import { useSelector } from "react-redux";
import { useInfiniteQuery, useQuery } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";
import moment from "moment";
import vi from "date-fns/locale/vi";
import { PriceHelper } from "../../../../helpers/PriceHelper";
import Table, { AutoResizer } from "react-base-table";
import ExcelHepers from "../../../../helpers/ExcelHepers";
import { Form, Formik } from "formik";
import { Clock3, Phone, UserRound } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

const orderRowHeight = 96;
const orderSkeletonLineCounts = { Id: 3, MemberName: 2 };
const orderSkeletonRows = Array.from({ length: 8 }, (_, index) => ({
  id: index,
}));

function ReportDetailsSkeleton() {
  return (
    <div aria-hidden="true">
      {["55%", "45%", "50%"].map((width) => (
        <div
          key={width}
          className="flex items-center justify-between gap-3 border-b border-dashed last:!border-0 px-6 py-3"
        >
          <Skeleton width={width} height={14} containerClassName="flex-1" />
          <Skeleton width={64} height={14} />
        </div>
      ))}
    </div>
  );
}

var loading = (text, callback) => {
  callback && callback();
};

const getOrderRoomTitles = (services) => [
  ...new Set(
    (services || [])
      .map((service) => service?.RoomTitle?.trim())
      .filter(Boolean),
  ),
];

const isSoldProduct = ({ Format, ProdTitle }) =>
  Format === 1 &&
  ProdTitle !== "TIP" &&
  ProdTitle !== "Phí quẹt thẻ" &&
  ProdTitle !== "Phí dịch vụ";

const sumStaffCommission = (items) => {
  const staffById = new Map();

  for (const item of items) {
    const staffKey = item.nv_id ?? item;
    const amount = item.tra_lai_don_hang ? item.khau_tru : item.gia_tri;
    const staff = staffById.get(staffKey) ?? { ...item, gia_tri_hoa_hong: 0 };
    staff.gia_tri_hoa_hong += Number(amount) || 0;
    staffById.set(staffKey, staff);
  }

  return [...staffById.values()];
};

const loadOrderCommissions = async ({ stockId, dateStart, dateEnd }) => {
  const commissionsByOrder = new Map();
  const pageSize = 1500;
  let pageCount;

  for (let page = 1; page <= (pageCount ?? 1); page++) {
    const { result } = await CalendarCrud.getListStaffRose({
      StockID: stockId,
      DateStart: moment(dateStart).format("DD/MM/YYYY"),
      DateEnd: moment(dateEnd).format("DD/MM/YYYY"),
      Pi: page,
      Ps: pageSize,
      MemberID: "",
      StaffID: "",
      OrderID: "",
      CategoriesId: "",
      BrandId: "",
      ProductId: "",
      ProdOrService: "",
      ShowsX: "3",
    });
    pageCount ??= result?.PCount ?? Math.ceil((result?.Total || 0) / pageSize);

    for (const item of result?.List || result?.Items || []) {
      const orderKey = String(item.don_hang);
      if (!commissionsByOrder.has(orderKey)) {
        commissionsByOrder.set(orderKey, []);
      }
      commissionsByOrder.get(orderKey).push(item);
    }
  }

  return commissionsByOrder;
};

const loadOrderReportItems = async (items, options) => {
  if (!items?.length) return [];

  const [commissionsByOrder, { data: roomConfig }] = await Promise.all([
    loadOrderCommissions(options),
    CalendarCrud.getConfigName("room"),
  ]);
  const stockRooms = roomConfig?.[0]?.Value
    ? JSON.parse(roomConfig[0].Value)
    : [];
  const rooms = (stockRooms || []).flatMap((stock) =>
    (stock?.ListRooms || []).flatMap((group) => group.Children || []),
  );

  return items.map((order) => ({
    ...order,
    id: uuidv4(),
    Services: order.Services?.map((service) => {
      const room =
        service.RoomID &&
        rooms.find(
          (room) => room.ID === service.RoomID || room.label === service.RoomID,
        );
      return room ? { ...service, RoomTitle: room.label } : service;
    }),
    StaffUse: sumStaffCommission(commissionsByOrder.get(String(order.Id)) || []),
  }));
};

const formatOrderTime = (date) => moment(date).format("HH:mm DD/MM/YYYY");

const getOrderProducts = ({ MetaJSON }) =>
  (MetaJSON ? JSON.parse(MetaJSON)?.oi || [] : []).filter(
    (item) => !["TIP", "Phí dịch vụ", "Phí quẹt thẻ"].includes(item.name),
  );

const getOrderDiscount = (products) =>
  Math.max(
    0,
    products.reduce(
      (total, item) => (item.p > 0 ? total + (item.p * item.qty - item.tp) : total),
      0,
    ),
  );

const getCommissionName = (staff) => staff.nhan_vien || "Không có tên";

const formatCommissionAmount = (staff) =>
  `(${PriceHelper.formatVND(staff.gia_tri_hoa_hong)})`;

let formatArray = {
  useInfiniteQuery: (page, key = "data") => {
    let newPages = [];
    if (!page || !page[0]) return newPages;
    for (let items of page) {
      for (let x of items[key]) {
        newPages.push(x);
      }
    }
    return newPages;
  },
};

const getDateToFromV2 = ({ checkout_time, DateStart, DateEnd }) => {
  let isSkips = false;

  let newDateStart = null;
  let newDateEnd = null;

  if (checkout_time) {
    if (DateStart) {
      if (
        moment().format("DD-MM-YYYY") === moment(DateStart).format("DD-MM-YYYY")
      ) {
        let CrOut = moment().set({
          hours: "00",
          minute: "00",
        });
        let CrOutEnd = moment().set({
          hours: checkout_time.split(";")[1].split(":")[0],
          minute: checkout_time.split(";")[1].split(":")[1],
        });

        let now = moment();

        if (now.isBetween(CrOut, CrOutEnd, null, "[]")) {
          newDateStart = moment(DateStart)
            .subtract(1, "days")
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1],
              second: "00",
            })
            .toDate();
        } else {
          newDateStart = moment(DateStart)
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1],
              second: "00",
            })
            .toDate();
        }
      } else {
        newDateStart = moment(DateStart)
          .set({
            hours: "00",
            minute: "00",
            second: "00",
          })
          .toDate();
      }
    }
    if (DateEnd) {
      if (
        moment().format("DD-MM-YYYY") === moment(DateEnd).format("DD-MM-YYYY")
      ) {
        let CrIn = moment()
          .subtract(1, "days")
          .set({
            hours: checkout_time.split(";")[0].split(":")[0],
            minute: checkout_time.split(";")[0].split(":")[1],
          });
        let CrInEnd = moment()
          .subtract(1, "days")
          .set({
            hours: "23",
            minute: "59",
          });
        let CrOut = moment().set({
          hours: "00",
          minute: "00",
        });
        let CrOutEnd = moment().set({
          hours: checkout_time.split(";")[1].split(":")[0],
          minute: checkout_time.split(";")[1].split(":")[1],
        });

        let now = moment();

        if (now.isBetween(CrIn, CrInEnd, null, "[]")) {
          newDateEnd = moment(DateEnd)
            .add(1, "days")
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1],
              second: "00",
            })
            .toDate();
        } else if (now.isBetween(CrOut, CrOutEnd, null, "[]")) {
          isSkips = true;
          newDateEnd = moment(DateEnd)
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1],
              second: "00",
            })
            .toDate();
        } else {
          newDateEnd = moment(DateEnd)
            .add(1, "days")
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1],
              second: "00",
            })
            .toDate();
        }
      } else {
        newDateEnd = moment(DateEnd)
          .set({
            hours: "23",
            minute: "59",
            second: "59",
          })
          .toDate();
      }
    }
  } else {
    newDateStart = DateStart
      ? moment(DateStart)
          .set({
            hours: "00",
            minute: "00",
            second: "00",
          })
          .toDate()
      : null;
    newDateEnd = DateEnd
      ? moment(DateEnd)
          .set({
            hours: "23",
            minute: "59",
            second: "59",
          })
          .toDate()
      : null;
  }
  return {
    isSkips,
    DateStart: newDateStart,
    DateEnd: newDateEnd,
  };
};

function PickerReportKaraoke({ children }) {
  const { AuthCrStockID, checkout_time, GlobalConfig } = useSelector(
    ({ Auth, JsonConfig }) => ({
      AuthCrStockID: Auth.CrStockID,
      GTimeOpen: JsonConfig?.APP?.Working?.TimeOpen || "00:00:00",
      GTimeClose: JsonConfig?.APP?.Working?.TimeClose || "23:59:00",
      checkout_time: JsonConfig?.Admin?.checkout_time || "",
      GlobalConfig: JsonConfig,
    }),
  );

  const [visible, setVisible] = useState(false);

  const [isExport, setIsExport] = useState(false);

  const [isExport2, setIsExport2] = useState(false);

  const [filters, setFilters] = useState({
    DateStart: null,
    DateEnd: null,
  });

  const columns = useMemo(
    () => [
      {
        key: "Id",
        title: "Đơn hàng",
        dataKey: "Id",
        cellRenderer: ({ rowData }) => (
          <div className="flex w-full min-w-0 flex-col gap-1 whitespace-normal break-words leading-[18px]">
            <div className="self-start rounded-md bg-primary px-2 py-0.5 text-[13px] font-semibold text-white tabular-nums">
              #{rowData.Id}
            </div>
            <div className="flex items-start gap-1.5 text-[13px] text-gray-800 dark:text-gray-200">
              <UserRound
                className="mt-0.5 shrink-0 text-gray-600"
                size={13}
                aria-hidden="true"
              />
              <span className="min-w-0">{rowData.UserFullName || "—"}</span>
            </div>
            <div className="flex items-start gap-1.5 text-[12px] text-gray-700 tabular-nums dark:text-gray-300">
              <Clock3
                className="mt-0.5 shrink-0 text-gray-600"
                size={13}
                aria-hidden="true"
              />
              <span className="min-w-0">
                {formatOrderTime(rowData.CreateDate)}
              </span>
            </div>
          </div>
        ),
        width: 150,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
      },
      {
        key: "MemberName",
        title: "Khách hàng",
        dataKey: "MemberName",
        cellRenderer: ({ rowData }) => (
          <div className="flex w-full min-w-0 items-start gap-2 whitespace-normal break-words leading-[18px]">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200">
              <UserRound size={15} aria-hidden="true" />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="font-semibold text-gray-800 dark:text-gray-200">
                {rowData.MemberName || "Không có tên"}
              </div>
              <div className="flex items-start gap-1.5 text-[13px] text-gray-700 tabular-nums dark:text-gray-300">
                <Phone
                  className="mt-0.5 shrink-0 text-gray-600"
                  size={13}
                  aria-hidden="true"
                />
                <span className="min-w-0">{rowData.MemberPhone || "Không có"}</span>
              </div>
            </div>
          </div>
        ),
        width: 280,
        sortable: false,
      },
      {
        key: "Services",
        title: "Danh sách phòng",
        dataKey: "Services",
        width: 200,
        cellRenderer: ({ rowData }) => (
          <div>
            {getOrderRoomTitles(rowData?.Services).map((title) => (
              <div key={title}>{title}</div>
            ))}
          </div>
        ),
        sortable: false,
        mobileOptions: {
          visible: true,
        },
      },
      {
        key: "AffName",
        title: "Người giới thiệu",
        dataKey: "AffName",
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "IsNewMember",
        title: "Loại Cũ / Mới (ĐG)",
        dataKey: "IsNewMember",
        cellRenderer: ({ rowData }) => getInfoSource(rowData).IsMember,
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "Gioitinh",
        title: "Loại Cũ / Mới (KH)",
        dataKey: "Gioitinh",
        cellRenderer: ({ rowData }) => {
          if (rowData?.Gioitinh) {
            return rowData?.Gioitinh === 1 ? "Khách mới" : "Khách cũ";
          }
          return <></>;
        },
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "GetSource",
        title: "Nguồn KH (ĐG)",
        dataKey: "GetSource",
        cellRenderer: ({ rowData }) => getInfoSource(rowData).Source,
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "Source",
        title: "Nguồn KH (NV)",
        dataKey: "Source",
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "Jobs",
        title: "Quốc gia",
        dataKey: "Jobs",
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
        hidden: !window?.top?.GlobalConfig?.Admin?.TU_DONG_TIP,
      },
      {
        key: "ToPay",
        title: "Giá trị tổng (ĐH)",
        dataKey: "ToPay",
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.ToPay),
        width: 180,
        sortable: false,
      },
      {
        key: "TIP",
        title: "Giá trị TIP (ĐH)",
        dataKey: "TIP",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(getTIP(rowData));
        },
        width: 180,
        sortable: false,
      },
      {
        key: "PHI_DICH_VU",
        title: "Phí dịch vụ",
        dataKey: "PHI_DICH_VU",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(getPHI_DICH_VU(rowData));
        },
        width: 180,
        sortable: false,
      },
      {
        key: "PHI_QUET_THE",
        title: "Phí quẹt thẻ",
        dataKey: "PHI_QUET_THE",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(getPHI_QUET_THE(rowData));
        },
        width: 180,
        sortable: false,
      },
      {
        key: "TOTAL/SP/DV",
        title: "Giá trị SP/DV (ĐH)",
        dataKey: "TOTAL/SP/DV",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(
            rowData.ToPay -
              getTIP(rowData) -
              getPHI_DICH_VU(rowData) -
              getPHI_QUET_THE(rowData),
          );
        },
        width: 180,
        sortable: false,
      },
      {
        key: "gg",
        title: "Giảm giá (ĐH)",
        dataKey: "gg",
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(getOrderDiscount(getOrderProducts(rowData))),
        width: 180,
        sortable: false,
      },
      {
        key: "DaThToan_TM",
        title: "TT Tiền mặt",
        dataKey: "DaThToan_TM",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(rowData.DaThToan_TM);
        },
        width: 180,
        sortable: false,
      },
      {
        key: "DaThToan_CK",
        title: "TT Chuyển khoản",
        dataKey: "DaThToan_CK",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(rowData.DaThToan_CK);
        },
        width: 180,
        sortable: false,
      },
      {
        key: "DaThToan_QT",
        title: "TT Quẹt thẻ",
        dataKey: "DaThToan_QT",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(rowData.DaThToan_QT);
        },
        width: 180,
        sortable: false,
      },
      {
        key: "DaThToan_Vi",
        title: "TT Ví",
        dataKey: "DaThToan_Vi",
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(Math.abs(rowData.DaThToan_Vi));
        },
        width: 180,
        sortable: false,
      },
      {
        key: "ConNo",
        title: "Còn nợ",
        dataKey: "ConNo",
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.ConNo),
        width: 180,
        sortable: false,
      },
      {
        key: "Prod",
        title: "Chi tiết đơn hàng",
        dataKey: "Prod",
        cellRenderer: ({ rowData }) => (
          <div>
            {getOrderProducts(rowData).map((item, index) => (
              <div key={index}>{item.name} (x{item.qty})</div>
            ))}
          </div>
        ),
        width: 300,
        sortable: false,
      },
      {
        key: "StaffUse",
        title: "Hoa hồng nhân viên",
        dataKey: "StaffUse",
        cellRenderer: ({ rowData }) => (
          <div className="w-full min-w-0 whitespace-normal break-words">
            {rowData.StaffUse?.length ? (
              rowData.StaffUse.map((staff, index) => (
                <div key={staff.nv_id ?? `missing-${index}`}>
                  {getCommissionName(staff)}{" "}
                  <span className="whitespace-nowrap tabular-nums">
                    {formatCommissionAmount(staff)}
                  </span>
                </div>
              ))
            ) : (
              "—"
            )}
          </div>
        ),
        width: 300,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
      },
      {
        key: "Desc",
        title: "Ghi chú",
        dataKey: "Desc",
        width: 200,
        sortable: false,
        mobileOptions: {
          visible: true,
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const { data, isFetching, isLoading, refetch } = useQuery({
    queryKey: ["ListCurrentCalendars", { visible, filters }],
    queryFn: async () => {
      let { DateStart, DateEnd, isSkips } = getDateToFromV2({
        ...filters,
        checkout_time,
      });

      let { result: rs1 } = await CalendarCrud.getReportOverallSales({
        DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
        DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
        StockID: AuthCrStockID,
      });
      let { result: rs2 } = await CalendarCrud.getReportSellOut({
        StockID: AuthCrStockID,
        DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
        DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
        BrandIds: "",
        CategoriesIds: "",
        ProductIds: "",
        TimeToReal: 1,
        Voucher: "",
        Payment: "",
        IsMember: "",
      });
      let { result: rs3 } = await CalendarCrud.getReportService({
        StockID: AuthCrStockID,
        DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
        DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
        Pi: 1,
        Ps: 5000,
        MemberID: "",
        Status: "",
        Warranty: "",
        StaffID: "",
        StarRating: "",
        Dich_vu_chuyen_doi_khong_hop_le: 0,
        IsMemberSet: "",
        CardServiceID: "",
        ServiceOriginalID: "",
        TransfUserID: "",
        ShowsX: "2",
      });

      let { list: rs4 } = await CalendarCrud.getAllWorkSheet({
        From: moment()
          .subtract(isSkips ? 1 : 0, "days")
          .format("DD/MM/YYYY"),
        To: moment()
          .subtract(isSkips ? 1 : 0, "days")
          .format("DD/MM/YYYY"),
        StockID: AuthCrStockID,
        key: "",
      });

      let TIP = null;
      let PHI_QUET_THE = null;
      let PHI_DICH_VU = null;

      if (rs2 && rs2.length > 0) {
        let index = rs2.findIndex(
          (x) => x.Format === 1 && x.ProdTitle === "TIP",
        );
        if (index > -1) {
          TIP = rs2[index];
        }
        let indexQT = rs2.findIndex(
          (x) => x.Format === 1 && x.ProdTitle === "Phí quẹt thẻ",
        );
        if (indexQT > -1) {
          PHI_QUET_THE = rs2[indexQT];
        }
        let indexDV = rs2.findIndex(
          (x) => x.Format === 1 && x.ProdTitle === "Phí dịch vụ",
        );
        if (indexDV > -1) {
          PHI_DICH_VU = rs2[indexDV];
        }
      }

      let CheckIns = rs4.map((x) => ({
        UserID: x.UserID,
        CheckIn: x.Dates[0].WorkTrack?.CheckIn || "",
        CheckOut: x.Dates[0].WorkTrack?.CheckOut || "",
        FullName: x.FullName,
      }));

      let STAFFS = [];
      let SERVICES = [];

      if (rs3?.Items && rs3?.Items.length > 0) {
        for (let item of rs3.Items) {
          if (item.StaffSalaries && item.StaffSalaries.length > 0) {
            for (let staff of item.StaffSalaries) {
              let index = STAFFS.findIndex((x) => x.ID === staff?.StaffId);
              if (index > -1) {
                STAFFS[index].Items = [...STAFFS[index].Items, item];
              } else {
                STAFFS.push({
                  FullName: staff?.FullName,
                  ID: staff?.StaffId,
                  Items: [item],
                });
              }
            }
          }
          let indexSv = SERVICES.findIndex(
            (x) => x?.ProServiceId === item?.ProServiceId,
          );
          if (indexSv > -1) {
            SERVICES[indexSv].Items = [...SERVICES[indexSv].Items, item];
          } else {
            SERVICES.push({
              ProServiceId: item?.ProServiceId,
              ProServiceName: item?.ProServiceName,
              Items: [item],
            });
          }
        }
      }

      for (let u of CheckIns) {
        let index = STAFFS.findIndex((x) => x.ID === u.UserID);
        if (index > -1) {
          STAFFS[index].FullName = u?.FullName;
          STAFFS[index].ID = u?.UserID;
          STAFFS[index].CheckIn = u?.CheckIn || null;
          STAFFS[index].CheckOut = u?.CheckOut || null;
        } else {
          if (u?.CheckIn) {
            STAFFS.push({
              FullName: u?.FullName,
              ID: u?.UserID,
              CheckIn: u?.CheckIn || null,
              CheckOut: u?.CheckOut || null,
              Items: [],
            });
          }
        }
      }
      STAFFS = STAFFS.map((x) => ({
        ...x,
        ValueOf: x.CheckIn ? moment(x.CheckIn).valueOf() : -1,
      })).sort((a, b) => a.ValueOf - b.ValueOf);

      return {
        Today: {
          ...rs1,
          TIP,
          PHI_DICH_VU,
          PHI_QUET_THE,
          TIPs:
            rs2 && rs2.length > 0
              ? rs2.filter(
                  (x) => x.Format === 1 && x.ProdTitle.indexOf("TIP") > -1,
                )
              : [],
          DV_CONG_THEM:
            rs2 && rs2.length > 0
              ? rs2.filter(
                  (x) =>
                    x.Format === 1 &&
                    x.IsCourse &&
                    x.ProdTitle.indexOf("TIP") === -1 &&
                    x.ProdTitle !== "Phí dịch vụ" &&
                    x.ProdTitle !== "Phí quẹt thẻ",
                )
              : [],
          SP_BAN_RA: (rs2 || []).filter(isSoldProduct),
          DV_BAN_RA:
            rs2 && rs2.length > 0
              ? rs2.filter(
                  (x) =>
                    x.Format === 2 &&
                    x.ProdTitle.toUpperCase().indexOf("COMBO") === -1,
                )
              : [],
          COMBOS:
            rs2 && rs2.length > 0
              ? rs2.filter(
                  (x) =>
                    x.Format === 2 &&
                    x.ProdTitle.toUpperCase().indexOf("COMBO") > -1,
                )
              : [],
          THE_TIEN:
            rs2 && rs2.length > 0 ? rs2.filter((x) => x.Format === 3) : [],
        },
        STAFFS: [
          ...STAFFS.filter((x) => x.ValueOf > 0),
          ...STAFFS.filter((x) => x.ValueOf < 0),
        ],
        SERVICES,
        filters: {
          DateStart: DateStart || moment().format("DD/MM/YYYY HH:mm"),
          DateEnd: DateEnd || moment().format("DD/MM/YYYY HH:mm"),
        },
      };
    },
    enabled:
      Boolean(filters && filters?.DateStart && filters?.DateEnd) && visible,
    keepPreviousData: true,
  });

  const Orders = useInfiniteQuery({
    queryKey: ["ListCurrentOrdersCalendars", { filters }],
    queryFn: async ({ pageParam = 1 }) => {
      let { DateStart, DateEnd } = getDateToFromV2({
        ...filters,
        checkout_time,
      });
      let rs = await CalendarCrud.getReportOrdersSales({
        _Method_: "Reports.v2.Ban_Hang.GetBCao_DSo_DSach2",
        StockID: AuthCrStockID,
        DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
        DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
        Pi: pageParam,
        Ps: 20,
        Voucher: "",
        Payment: "",
        IsMember: "",
        MemberID: "",
        SourceName: "",
        ShipCode: "",
        ShowsX: "2",
        DebtFrom: null,
        DebtTo: null,
        no: "",
      });

      const newItems = await loadOrderReportItems(rs?.Items, {
        stockId: AuthCrStockID,
        dateStart: filters.DateStart,
        dateEnd: filters.DateEnd,
      });

      return rs ? { ...rs, Items: newItems, Pi: pageParam } : null;
    },
    getNextPageParam: (lastPage, pages) =>
      lastPage?.Pi === lastPage?.PCount ? undefined : lastPage.Pi + 1,
    keepPreviousData: true,
    enabled:
      Boolean(filters && filters?.DateStart && filters?.DateEnd) && visible,
  });

  const Lists = formatArray.useInfiniteQuery(Orders?.data?.pages, "Items");

  const orderSkeletonColumns = useMemo(
    () =>
      columns.map((column) => ({
        ...column,
        cellRenderer: () => (
          <span aria-hidden="true" className="w-3/5 leading-[18px]">
            <Skeleton
              height={12}
              count={orderSkeletonLineCounts[column.key] || 1}
            />
          </span>
        ),
      })),
    [columns],
  );

  const onHide = () => {
    setVisible(false);
    setFilters({ DateStart: null, DateEnd: null });
  };

  const getTIP = (rowData) => {
    let TIP = 0;
    if (rowData.MetaJSON) {
      let PeJson = JSON.parse(rowData.MetaJSON);
      if (PeJson.oi && PeJson.oi.length > 0) {
        let index = PeJson.oi.findIndex((x) => x.name === "TIP");
        if (index > -1) {
          TIP = PeJson.oi[index].tp;
        }
      }
    }
    return TIP;
  };

  const getPHI_DICH_VU = (rowData) => {
    let Value = 0;
    if (rowData.MetaJSON) {
      let PeJson = JSON.parse(rowData.MetaJSON);
      if (PeJson.oi && PeJson.oi.length > 0) {
        let index = PeJson.oi.findIndex((x) => x.name === "Phí dịch vụ");
        if (index > -1) {
          Value = PeJson.oi[index].tp;
        }
      }
    }
    return Value;
  };

  const getPHI_QUET_THE = (rowData) => {
    let Value = 0;
    if (rowData.MetaJSON) {
      let PeJson = JSON.parse(rowData.MetaJSON);
      if (PeJson.oi && PeJson.oi.length > 0) {
        let index = PeJson.oi.findIndex((x) => x.name === "Phí quẹt thẻ");
        if (index > -1) {
          Value = PeJson.oi[index].tp;
        }
      }
    }
    return Value;
  };

  const getServices = (rowData) => {
    let Staffs = "";
    let RateNote = "";
    let RateNotes = "";
    let Rate = "";

    if (rowData.Services && rowData.Services.length > 0) {
      RateNote = rowData.Services[0].RateNote || "";
      RateNotes = RateNote;
      if (RateNote.indexOf("Đã từng trả nghiệm dịch vụ") > -1) {
        RateNote = RateNote.slice(
          0,
          RateNote.indexOf("Đã từng trả nghiệm dịch vụ"),
        );
      } else if (RateNote.indexOf("Biết đến từ") > -1) {
        RateNote = RateNote.slice(0, RateNote.indexOf("Biết đến từ"));
      }

      RateNote = RateNote.split(",")
        .filter((x) => x && x !== " " && x !== ". ")
        .join(", ");

      Staffs = rowData.Services.map((x) => {
        let StaffStr = "";
        let Salary = x.SalaryJSON ? JSON.parse(x.SalaryJSON) : null;
        if (Salary && Salary.salaryList && Salary.salaryList.length > 0) {
          StaffStr = Salary.salaryList.map((o) => o.StaffName).join(", ");
        }

        return (
          `${x.OrderTitle}` +
          (StaffStr ? ` (${StaffStr})` : "") +
          (x.RoomTitle ? ` (${x.RoomTitle})` : "")
        );
      })
        .filter((x) => x)
        .join(",");
      if (rowData.Services.some((x) => x.Rate)) {
        Rate = rowData.Services.map((x) => x.Rate).sort((a, b) => b - a)[0];
      }
    }

    return {
      Staffs,
      RateNote,
      Rate: Rate ? `${Rate} sao` : "",
      RateNotes,
    };
  };

  const getInfoSource = (rowData) => {
    let Source = "";
    let IsMember = "";
    let Desc = getServices(rowData).RateNotes;

    if (Desc) {
      let DescSplit = Desc.split(",");
      let index = DescSplit.findIndex(
        (x) => x.indexOf("Đã từng trả nghiệm dịch vụ") > -1,
      );

      if (index > -1) {
        if (DescSplit[index].indexOf("Chưa từng") > -1) {
          IsMember = "Khách mới";
        } else {
          IsMember = "Khách cũ";
        }
      }
      let index2 = DescSplit.findIndex((x) => x.indexOf("Biết đến từ") > -1);
      if (index2 > -1) {
        Source = DescSplit[index2]
          .match(/\((.*?)\)/g)
          .map((b) => b.replace(/\(|(.*?)\)/g, "$1"))
          .join("");
      }
    }
    return {
      IsMember,
      Source,
    };
  };

  const sumArrayPrice = (arr, key) => {
    if (!arr || arr.length === 0) return 0;
    return arr.reduce(
      (total, item) => total + (Math.abs(Number(item[key])) || 0),
      0,
    );
  };

  const exportExcel = async () => {
    // let { DateStart, DateEnd, isSkips } = getDateToFromV2({
    //   ...filters,
    //   checkout_time,
    // });
    // ExcelHepers.dataToExcel(
    //   `Báo cáo doanh thu ${moment(DateStart).format("DD MM YYYY")} - ${moment(
    //     DateEnd
    //   ).format("DD MM YYYY")}`,
    //   (sheet, workbook) => {
    //     let table = {
    //       title: "BÁO CÁO DOANH THU",
    //       headers: [
    //         [
    //           "STT",
    //           "NGÀY THÁNG",
    //           "DOANH THU",
    //           "PHÂN LOẠI",
    //           "LƯỢT KHÁCH",
    //           "GHI CHÚ",
    //         ],
    //         [
    //           "DOANH THU JSPA",
    //           "QUẸT THẺ",
    //           "TIP",
    //           "TỔNG TIỀN",
    //           "TIỀN MẶT",
    //           "CHUYỂN KHOẢN",
    //           "QUẸT THẺ",
    //           "TỔNG CỘNG",
    //           "DỊCH VỤ",
    //           "COMBO",
    //           "SẢN PHẨM",
    //           "TỔNG CỘNG",
    //         ],
    //       ],
    //       data: [],
    //       formatters: [3, 4, 5], // Cột Số lượng và Thành tiền sẽ được định dạng số
    //     };

    //     // Thiết lập số dòng và cột
    //     sheet.setRowCount(4);
    //     sheet.setColumnCount(15);

    //     // Dòng 1: Tiêu đề lớn, merge toàn bộ cột
    //     sheet.setValue(0, 0, "BÁO CÁO DOANH THU");
    //     sheet.addSpan(0, 0, 1, 6); // colspan 6 cột

    //     // Dòng 2: Header với rowspan và colspan
    //     sheet.setValue(1, 0, "STT");
    //     sheet.addSpan(1, 0, 2, 1); // rowspan 2 dòng cho STT

    //     sheet.setValue(1, 1, "Ngày tháng");
    //     sheet.addSpan(1, 1, 2, 1); // rowspan 2 dòng cho STT

    //     sheet.setValue(1, 2, "Doanh thu");
    //     sheet.addSpan(1, 2, 1, 4); // colspan 4 cột cho Thông tin

    //     sheet.setValue(1, 6, "Phân loại");
    //     sheet.addSpan(1, 6, 1, 4); // colspan 4 cột cho Doanh thu

    //     sheet.setValue(1, 10, "Lượt khách");
    //     sheet.addSpan(1, 10, 1, 4); // colspan 4 cột cho Doanh thu

    //     sheet.setValue(1, 14, "Ghi chú");
    //     sheet.addSpan(1, 14, 2, 1); // colspan 4 cột cho Doanh thu

    //     // Dòng 3: Header con
    //     sheet.setValue(2, 2, "Doanh thu Jspa");
    //     sheet.setValue(2, 3, "Quẹt thẻ");
    //     sheet.setValue(2, 4, "Tip");
    //     sheet.setValue(2, 5, "Tổng tiền");
    //     sheet.setValue(2, 6, "Tiền mặt");
    //     sheet.setValue(2, 7, "Chuyển khoản");
    //     sheet.setValue(2, 8, "Quẹt thẻ");
    //     sheet.setValue(2, 9, "Tổng cộng");
    //     sheet.setValue(2, 10, "Dịch vụ");
    //     sheet.setValue(2, 11, "Combo");
    //     sheet.setValue(2, 12, "Sản phẩm");
    //     sheet.setValue(2, 13, "Tổng cộng");

    //     sheet.autoFitRow(0);
    //   }
    // );

    loading &&
      loading("Đang thực hiện ...", async () => {
        setIsExport2(true);
        let { DateStart, DateEnd, isSkips } = getDateToFromV2({
          ...filters,
          checkout_time,
        });

        let { result: rs1 } = await CalendarCrud.getReportOverallSales({
          DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
          StockID: AuthCrStockID,
        });
        let { result: rs2 } = await CalendarCrud.getReportSellOut({
          StockID: AuthCrStockID,
          DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
          BrandIds: "",
          CategoriesIds: "",
          ProductIds: "",
          TimeToReal: 1,
          Voucher: "",
          Payment: "",
          IsMember: "",
        });
        let { result: rs3 } = await CalendarCrud.getReportService({
          StockID: AuthCrStockID,
          DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
          Pi: 1,
          Ps: 5000,
          MemberID: "",
          Status: "",
          Warranty: "",
          StaffID: "",
          StarRating: "",
          Dich_vu_chuyen_doi_khong_hop_le: 0,
          IsMemberSet: "",
          CardServiceID: "",
          ServiceOriginalID: "",
          TransfUserID: "",
          ShowsX: "2",
        });

        let { list: rs4 } = await CalendarCrud.getAllWorkSheet({
          From: moment()
            .subtract(isSkips ? 1 : 0, "days")
            .format("DD/MM/YYYY"),
          To: moment()
            .subtract(isSkips ? 1 : 0, "days")
            .format("DD/MM/YYYY"),
          StockID: AuthCrStockID,
          key: "",
        });

        let { result: THUs } = await CalendarCrud.getRevenueEndExpenditure({
          StockID: AuthCrStockID,
          DateStart: moment(DateStart).format("DD/MM/YYYY"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY"),
          Pi: 1,
          Ps: 5000,
          PaymentMethods: "",
          TypeTC: 0,
          TagsTC: "THU",
          CustomType: "",
          ShowsX: "2",
        });

        let { result: CHIs } = await CalendarCrud.getRevenueEndExpenditure({
          StockID: AuthCrStockID,
          DateStart: moment(DateStart).format("DD/MM/YYYY"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY"),
          Pi: 1,
          Ps: 5000,
          PaymentMethods: "",
          TypeTC: 1,
          TagsTC: "CHI",
          CustomType: "",
          ShowsX: "2",
        });

        let TIP = null;
        let PHI_QUET_THE = null;
        let PHI_DICH_VU = null;

        if (rs2 && rs2.length > 0) {
          let index = rs2.findIndex(
            (x) => x.Format === 1 && x.ProdTitle === "TIP",
          );
          if (index > -1) {
            TIP = rs2[index];
          }
          let indexQT = rs2.findIndex(
            (x) => x.Format === 1 && x.ProdTitle === "Phí quẹt thẻ",
          );
          if (indexQT > -1) {
            PHI_QUET_THE = rs2[indexQT];
          }
          let indexDV = rs2.findIndex(
            (x) => x.Format === 1 && x.ProdTitle === "Phí dịch vụ",
          );
          if (indexDV > -1) {
            PHI_DICH_VU = rs2[indexDV];
          }
        }

        let CheckIns = rs4.map((x) => ({
          UserID: x.UserID,
          CheckIn: x.Dates[0].WorkTrack?.CheckIn || "",
          CheckOut: x.Dates[0].WorkTrack?.CheckOut || "",
          FullName: x.FullName,
        }));

        let STAFFS = [];
        let SERVICES = [];

        if (rs3?.Items && rs3?.Items.length > 0) {
          for (let item of rs3.Items) {
            if (item.StaffSalaries && item.StaffSalaries.length > 0) {
              for (let staff of item.StaffSalaries) {
                let index = STAFFS.findIndex((x) => x.ID === staff?.StaffId);
                if (index > -1) {
                  STAFFS[index].Items = [...STAFFS[index].Items, item];
                } else {
                  STAFFS.push({
                    FullName: staff?.FullName,
                    ID: staff?.StaffId,
                    Items: [item],
                  });
                }
              }
            }
            let indexSv = SERVICES.findIndex(
              (x) => x?.ProServiceId === item?.ProServiceId,
            );
            if (indexSv > -1) {
              SERVICES[indexSv].Items = [...SERVICES[indexSv].Items, item];
            } else {
              SERVICES.push({
                ProServiceId: item?.ProServiceId,
                ProServiceName: item?.ProServiceName,
                Items: [item],
              });
            }
          }
        }

        for (let u of CheckIns) {
          let index = STAFFS.findIndex((x) => x.ID === u.UserID);
          if (index > -1) {
            STAFFS[index].FullName = u?.FullName;
            STAFFS[index].ID = u?.UserID;
            STAFFS[index].CheckIn = u?.CheckIn || null;
            STAFFS[index].CheckOut = u?.CheckOut || null;
          } else {
            if (u?.CheckIn) {
              STAFFS.push({
                FullName: u?.FullName,
                ID: u?.UserID,
                CheckIn: u?.CheckIn || null,
                CheckOut: u?.CheckOut || null,
                Items: [],
              });
            }
          }
        }
        STAFFS = STAFFS.map((x) => ({
          ...x,
          ValueOf: x.CheckIn ? moment(x.CheckIn).valueOf() : -1,
        })).sort((a, b) => a.ValueOf - b.ValueOf);

        const soldProducts = (rs2 || []).filter(isSoldProduct);
        let result1 = {
          Today: {
            ...rs1,
            TIP,
            PHI_DICH_VU,
            PHI_QUET_THE,
            TIPs:
              rs2 && rs2.length > 0
                ? rs2.filter(
                    (x) => x.Format === 1 && x.ProdTitle.indexOf("TIP") > -1,
                  )
                : [],
            DV_CONG_THEM: soldProducts
              .filter((x) => x.IsCourse)
              .map((x) => ({
                ...x,
                ProdType: "Dịch vụ cộng thêm",
              })),
            SP_BAN_RA: soldProducts
              .filter((x) => !x.IsCourse)
              .map((x) => ({
                ...x,
                ProdType: "Sản phẩm",
              })),
            DV_BAN_RA:
              rs2 && rs2.length > 0
                ? rs2
                    .filter(
                      (x) =>
                        x.Format === 2 &&
                        x.ProdTitle.toUpperCase().indexOf("COMBO") === -1,
                    )
                    .map((x) => ({
                      ...x,
                      ProdType: "Dịch vụ",
                    }))
                : [],
            COMBOS:
              rs2 && rs2.length > 0
                ? rs2
                    .filter(
                      (x) =>
                        x.Format === 2 &&
                        x.ProdTitle.toUpperCase().indexOf("COMBO") > -1,
                    )
                    .map((x) => ({
                      ...x,
                      ProdType: "Combo",
                    }))
                : [],
          },
          STAFFS: [
            ...STAFFS.filter((x) => x.ValueOf > 0),
            ...STAFFS.filter((x) => x.ValueOf < 0),
          ],
          SERVICES,
        };

        ExcelHepers.dataToExcel(
          `Báo cáo doanh thu ${moment(DateStart).format(
            "DD MM YYYY",
          )} - ${moment(DateEnd).format("DD MM YYYY")}`,
          (sheet, workbook) => {
            workbook.suspendPaint();
            workbook.suspendEvent();

            let table1 = {
              title: "BÁN HÀNG",
              headers: [
                "STT",
                "DỊCH VỤ",
                "PHÂN LOẠI",
                "SỐ LƯỢNG",
                "GIẢM GIÁ",
                "THÀNH TIỀN",
              ],
              data: [],
              formatters: [3, 4, 5], // Cột Số lượng và Thành tiền sẽ được định dạng số
            };

            let Sales = [
              ...result1?.Today?.DV_BAN_RA,
              ...result1?.Today?.COMBOS,
              ...result1?.Today?.SP_BAN_RA,
              ...result1?.Today?.DV_CONG_THEM,
            ];

            for (let i = 0; i < Sales.length; i++) {
              let item = Sales[i];
              table1.data.push([
                i + 1,
                item.ProdTitle,
                item.ProdType,
                item.SumQTy,
                item.Giamgia,
                item.SumTopay,
              ]);
            }

            let table2 = {
              title: "THU CHI",
              headers: ["KHOẢN", "TM", "CK", "QT", "SỐ TIỀN", "GHI CHÚ"],
              data: [
                [
                  "THU BÁN HÀNG",
                  result1?.Today?.DSo_TToan_TMat,
                  result1?.Today?.DSo_TToan_CKhoan,
                  result1?.Today?.DSo_TToan_QThe,
                  result1?.Today?.DSo_TToan_TMat +
                    result1?.Today?.DSo_TToan_CKhoan +
                    result1?.Today?.DSo_TToan_QThe,
                  "",
                ],
              ],
              formatters: [1, 2, 3, 4], // Cột Số tiền, TM, CK, QT sẽ được định dạng số
            };

            if (THUs?.Items && THUs?.Items.length > 0) {
              for (let i = 0; i < THUs.Items.length; i++) {
                let item = THUs.Items[i];
                table2.data.push([
                  "Thu khác",
                  item.TM,
                  item.CK,
                  item.QT,
                  item.TM + item.CK + item.QT,
                  item.Content || "",
                ]);
              }
            }

            if (CHIs?.Items && CHIs?.Items.length > 0) {
              for (let i = 0; i < CHIs.Items.length; i++) {
                let item = CHIs.Items[i];
                table2.data.push([
                  "Chi",
                  Math.abs(item.TM),
                  Math.abs(item.CK),
                  Math.abs(item.QT),
                  Math.abs(item.TM) + Math.abs(item.CK) + Math.abs(item.QT),
                  item.Content || "",
                ]);
              }
            }

            let THUs_TONG =
              sumArrayPrice(THUs?.Items, "TM") +
              sumArrayPrice(THUs?.Items, "CK") +
              sumArrayPrice(THUs?.Items, "QT");

            let CHIs_TONG =
              sumArrayPrice(CHIs?.Items, "TM") +
              sumArrayPrice(CHIs?.Items, "CK") +
              sumArrayPrice(CHIs?.Items, "QT");

            table2.data.push([
              "TỔNG THU",
              sumArrayPrice(THUs?.Items, "TM") + result1?.Today?.DSo_TToan_TMat,
              sumArrayPrice(THUs?.Items, "CK") +
                result1?.Today?.DSo_TToan_CKhoan,
              sumArrayPrice(CHIs?.Items, "QT") + result1?.Today?.DSo_TToan_QThe,
              result1?.Today?.DSo_TToan_TMat +
                result1?.Today?.DSo_TToan_CKhoan +
                result1?.Today?.DSo_TToan_QThe +
                THUs_TONG,
              "",
            ]);

            table2.data.push([
              "TỔNG CHI",
              sumArrayPrice(CHIs?.Items, "TM"),
              sumArrayPrice(CHIs?.Items, "CK"),
              sumArrayPrice(CHIs?.Items, "QT"),
              CHIs_TONG,
              "",
            ]);

            table2.data.push([
              "TỒN",
              (result1?.Today?.DSo_TToan_TMat || 0) +
                sumArrayPrice(THUs?.Items, "TM") -
                sumArrayPrice(CHIs?.Items, "TM"),

              (result1?.Today?.DSo_TToan_CKhoan || 0) +
                sumArrayPrice(THUs?.Items, "CK") -
                sumArrayPrice(CHIs?.Items, "CK"),

              (result1?.Today?.DSo_TToan_QThe || 0) +
                sumArrayPrice(THUs?.Items, "QT") -
                sumArrayPrice(CHIs?.Items, "QT"),
              result1?.Today?.DSo_TToan_TMat +
                result1?.Today?.DSo_TToan_CKhoan +
                result1?.Today?.DSo_TToan_QThe +
                THUs_TONG -
                CHIs_TONG,
              "",
            ]);

            // Thêm tiêu đề lớn ở đầu
            sheet.setValue(
              0,
              0,
              `BÁO CÁO TỪ ${moment(DateStart).format(
                "HH:mm DD/MM/YYYY",
              )} - ${moment(DateEnd).format("HH:mm DD/MM/YYYY")}`,
            );
            sheet.getCell(0, 0).font("bold 22pt Arial");
            sheet
              .getCell(0, 0)
              .hAlign(window.GC.Spread.Sheets.HorizontalAlign.center);
            sheet
              .getCell(0, 0)
              .vAlign(window.GC.Spread.Sheets.VerticalAlign.center);
            // Merge tiêu đề qua số cột lớn nhất của các bảng
            sheet.addSpan(
              0,
              0,
              1,
              Math.max(table1.headers.length, table2.headers.length),
            );

            // Auto fit chiều cao tiêu đề lớn
            sheet.autoFitRow(0);

            // Hàm xuất 1 bảng với tiêu đề, header màu nền, border
            function exportTable(
              startRow,
              title,
              headers,
              data,
              formatters = [],
            ) {
              // Tiêu đề
              sheet.setValue(startRow, 0, title);
              sheet.getCell(startRow, 0).font("bold 16pt Arial");
              sheet
                .getCell(startRow, 0)
                .hAlign(window.GC.Spread.Sheets.HorizontalAlign.left);
              sheet
                .getCell(startRow, 0)
                .vAlign(window.GC.Spread.Sheets.VerticalAlign.center);

              // Header
              headers.forEach((h, i) => {
                sheet.setValue(startRow + 1, i, h);
                sheet.getCell(startRow + 1, i).backColor("#FFA800");
                sheet.getCell(startRow + 1, i).font("bold 13pt Arial");
                sheet
                  .getCell(startRow + 1, i)
                  .hAlign(window.GC.Spread.Sheets.HorizontalAlign.center);
                sheet
                  .getCell(startRow + 1, i)
                  .vAlign(window.GC.Spread.Sheets.VerticalAlign.center);
              });

              // Data
              data.forEach((row, r) => {
                row.forEach((cell, c) => {
                  sheet.setValue(startRow + 2 + r, c, cell);
                  if (formatters.includes(c)) {
                    sheet.getCell(startRow + 2 + r, c).formatter("#,#");
                  }
                });
              });

              // Border cho toàn bảng (gồm cả header, KHÔNG gồm tiêu đề)
              const totalRows = data.length + 1; // chỉ header + data
              const totalCols = headers.length;
              const border = new window.GC.Spread.Sheets.LineBorder(
                "#000",
                window.GC.Spread.Sheets.LineStyle.thin,
              );
              sheet
                .getRange(startRow + 1, 0, totalRows, totalCols)
                .setBorder(border, { all: true });

              // Auto fit height cho từng dòng của bảng này
              for (let r = 0; r < totalRows; r++) {
                sheet.autoFitRow(startRow + r);
              }

              // Trả về dòng bắt đầu cho bảng tiếp theo
              return startRow + totalRows + 2;
            }

            // Hàm xuất bảng không header, không border

            function exportTableNoHeaderNoBorder(
              startRow,
              data,
              leftPadding = 0,
              first = false,
            ) {
              data.forEach((row, r) => {
                row.forEach((cell, c) => {
                  sheet.setValue(startRow + r, c + leftPadding, cell);
                  sheet
                    .getCell(startRow + r, c + leftPadding)
                    .font("normal 13pt Arial");
                  if (c === 1 && typeof cell === "number") {
                    sheet
                      .getCell(startRow + r, c + leftPadding)
                      .formatter("#,#");
                    sheet
                      .getCell(startRow + r, c + leftPadding)
                      .font("bold 13pt Arial"); // Số tiền bold
                  }
                });
                sheet.autoFitRow(startRow + r);
              });

              // Thêm border cho toàn bảng giữa
              if (data.length > 0) {
                const lastRow = startRow + data.length - 1;
                for (let c = 0; c < data[0].length; c++) {
                  if (!first) {
                    sheet
                      .getCell(lastRow, c + leftPadding)
                      .backColor("#F64E60");
                    sheet
                      .getCell(lastRow, c + leftPadding)
                      .font("bold 14pt Arial");
                  } else {
                    sheet
                      .getCell(startRow, c + leftPadding)
                      .font("bold 14pt Arial");
                  }
                }

                const border = new window.GC.Spread.Sheets.LineBorder(
                  "#000",
                  window.GC.Spread.Sheets.LineStyle.thin,
                );
                sheet
                  .getRange(startRow, leftPadding, data.length, data[0].length)
                  .setBorder(border, { all: true });
              }
              return startRow + data.length + 2;
            }

            // Xuất bảng 1
            let nextRow = exportTable(
              2,
              table1.title,
              table1.headers,
              table1.data,
              table1.formatters,
            );
            // Xuất bảng giữa không header, không border
            let middleTable = [
              [
                "TIỀN SPA",
                (result1?.Today?.DSo_Ngay || 0) -
                  (result1?.Today?.TIP?.SumTopay || 0) -
                  (result1?.Today?.PHI_QUET_THE?.SumTopay || 0) -
                  (result1?.Today?.PHI_DICH_VU?.SumTopay || 0),
              ],
              ["TIỀN TIP", result1?.Today?.TIP?.SumTopay || 0],
              ["TIỀN QUẸT THẺ", result1?.Today?.PHI_QUET_THE?.SumTopay || 0],
              ["TỔNG TIỀN", result1?.Today?.DSo_Ngay || 0],
            ];
            nextRow = exportTableNoHeaderNoBorder(nextRow - 1, middleTable, 4);

            let middleTable2 = [
              ["TỔNG GIẢM GIÁ", sumArrayPrice(Sales, "Giamgia")],
              [
                "TỔNG DỊCH VỤ",
                sumArrayPrice(result1?.Today?.DV_BAN_RA, "SumQTy"),
              ],
              ["TỔNG COMBO", sumArrayPrice(result1?.Today?.COMBOS, "SumQTy")],
              [
                "TỔNG SẢN PHẨM",
                sumArrayPrice(result1?.Today?.SP_BAN_RA, "SumQTy"),
              ],
              [
                "TỔNG DV CỘNG THÊM",
                sumArrayPrice(result1?.Today?.DV_CONG_THEM, "SumQTy"),
              ],
            ];

            nextRow = exportTableNoHeaderNoBorder(
              nextRow - 1,
              middleTable2,
              4,
              true,
            );

            // Xuất bảng 2
            exportTable(
              nextRow,
              table2.title,
              table2.headers,
              table2.data,
              table2.formatters,
            );

            // Auto fit
            for (
              let i = 0;
              i < Math.max(table1.headers.length, table2.headers.length);
              i++
            ) {
              sheet.autoFitColumn(i);
            }

            workbook.resumePaint();
            workbook.resumeEvent();

            setIsExport2(false);
            window.top?.toastr?.remove();
          },
        );
      });
  };

  const onExport = () => {
    window?.top?.loading &&
      window?.top?.loading("Đang thực hiện ...", () => {
        setIsExport(true);
        let { DateStart, DateEnd } = getDateToFromV2({
          ...filters,
          checkout_time,
        });
        CalendarCrud.getReportOrdersSales({
          _Method_: "Reports.v2.Ban_Hang.GetBCao_DSo_DSach2",
          StockID: AuthCrStockID,
          DateStart: moment(DateStart).format("DD/MM/YYYY HH:mm:ss"),
          DateEnd: moment(DateEnd).format("DD/MM/YYYY HH:mm:ss"),
          Pi: 1,
          Ps: 10000,
          Voucher: "",
          Payment: "",
          IsMember: "",
          MemberID: "",
          SourceName: "",
          ShipCode: "",
          ShowsX: "2",
          DebtFrom: null,
          DebtTo: null,
          no: "",
        }).then(async (rs) => {
          const newItems = await loadOrderReportItems(rs.Items, {
            stockId: AuthCrStockID,
            dateStart: filters.DateStart,
            dateEnd: filters.DateEnd,
          });
          const title = `Danh sách đơn hàng (${rs.Total}) - Từ ${moment(DateStart).format(
            "DD/MM/YYYY",
          )} đến ${moment(DateEnd).format("DD/MM/YYYY")}`;
          ExcelHepers.dataToExcel(
            title,
            (sheet, workbook) => {
              workbook.suspendPaint();
              workbook.suspendEvent();
              const leadingKeys = ["Id", "Services", "AffName", "MemberName"];
              const exportColumns = [
                { title: "ID đơn hàng", dataKey: "Id" },
                { title: "Nhân viên bán", dataKey: "UserFullName" },
                columns.find((column) => column.key === "Services"),
                columns.find((column) => column.key === "AffName"),
                { key: "CreateDate", title: "Thời gian", dataKey: "CreateDate" },
                { title: "Tên khách hàng", dataKey: "MemberName" },
                { title: "Số điện thoại", dataKey: "MemberPhone" },
                ...columns.filter((column) => !leadingKeys.includes(column.key)),
              ].filter((column) => !column.hidden);
              const head = [
                ...exportColumns.map((column) => column.title.toUpperCase()),
                "NỘI DUNG",
              ];
              const response = [head];

              for (const rowData of newItems) {
                const products = getOrderProducts(rowData);
                const tip = getTIP(rowData);
                const serviceFee = getPHI_DICH_VU(rowData);
                const cardFee = getPHI_QUET_THE(rowData);
                const source = getInfoSource(rowData);
                const values = {
                  CreateDate: moment(rowData.CreateDate).format(
                    "HH:mm DD-MM-YYYY",
                  ),
                  Services: getOrderRoomTitles(rowData.Services).join(", "),
                  IsNewMember: source.IsMember,
                  Gioitinh: rowData.Gioitinh
                    ? rowData.Gioitinh === 1
                      ? "Khách mới"
                      : "Khách cũ"
                    : "",
                  GetSource: source.Source,
                  TIP: tip,
                  PHI_DICH_VU: serviceFee,
                  PHI_QUET_THE: cardFee,
                  "TOTAL/SP/DV": rowData.ToPay - tip - serviceFee - cardFee,
                  gg: getOrderDiscount(products),
                  DaThToan_Vi: Math.abs(rowData.DaThToan_Vi),
                  Prod: products
                    .map((item) => `${item.name} (x${item.qty})`)
                    .join("; "),
                  StaffUse:
                    rowData.StaffUse
                      .map(
                        (staff) =>
                          `${getCommissionName(staff)} ${formatCommissionAmount(staff)}`,
                      )
                      .join("\n") || "—",
                  Desc: getServices(rowData).Staffs,
                };
                response.push([
                  ...exportColumns.map(
                    (column) =>
                      values[column.key] ?? rowData[column.dataKey] ?? "",
                  ),
                  rowData.Desc || "",
                ]);
              }
              const TotalRow = response.length;
              const TotalColumn = head.length;
              sheet.setArray(2, 0, response);
              sheet.getCell(0, 0).value(
                data?.FullName + ", T" + moment(filters.Month).format("MM-YYYY"),
              );
              workbook
                .getActiveSheet()
                .getCell(0, 0)
                .font("18pt Arial");
              workbook
                .getActiveSheet()
                .getRange(2, 0, 1, TotalColumn)
                .font("12pt Arial");
              workbook
                .getActiveSheet()
                .getRange(2, 0, 1, TotalColumn)
                .backColor("#E7E9EB");
              //border
              var border = new window.GC.Spread.Sheets.LineBorder();
              border.color = "#000";
              border.style = window.GC.Spread.Sheets.LineStyle.thin;
              workbook
                .getActiveSheet()
                .getRange(2, 0, TotalRow, TotalColumn)
                .borderLeft(border);
              workbook
                .getActiveSheet()
                .getRange(2, 0, TotalRow, TotalColumn)
                .borderRight(border);
              workbook
                .getActiveSheet()
                .getRange(2, 0, TotalRow, TotalColumn)
                .borderBottom(border);
              workbook
                .getActiveSheet()
                .getRange(2, 0, TotalRow, TotalColumn)
                .borderTop(border);
              //filter
              var cellrange = new window.GC.Spread.Sheets.Range(
                3,
                0,
                newItems.length || 1,
                TotalColumn,
              );
              var hideRowFilter = new window.GC.Spread.Sheets.Filter.HideRowFilter(
                cellrange,
              );
              workbook.getActiveSheet().rowFilter(hideRowFilter);
              //format number
              workbook
                .getActiveSheet()
                .getCell(2, 0)
                .hAlign(window.GC.Spread.Sheets.HorizontalAlign.center);
              exportColumns.forEach((column, index) => {
                if (column.key === "StaffUse") {
                  sheet.setColumnWidth(index, column.width);
                } else {
                  sheet.autoFitColumn(index);
                }
              });
              sheet.autoFitColumn(TotalColumn - 1);
              if (newItems.length > 0) {
                const commissionColumn = exportColumns.findIndex(
                  (column) => column.key === "StaffUse",
                );
                sheet
                  .getRange(3, commissionColumn, newItems.length, 1)
                  .wordWrap(true);
              }
              sheet.autoFitRow(0);
              for (let row = 3; row < 2 + TotalRow; row++) {
                sheet.autoFitRow(row);
              }
              window.top?.toastr?.remove();
              //Finish
              workbook.resumePaint();
              workbook.resumeEvent();
            },
          );
        }).catch((error) => {
          console.error("Không thể xuất danh sách đơn hàng", error);
          window.top?.toastr?.error("Không thể xuất danh sách đơn hàng.");
        }).finally(() => setIsExport(false));
      });
  };

  const SumTotal = (arr, key) => {
    if (!arr || arr.length === 0) return 0;
    return arr.reduce((n, item) => n + item[key], 0);
  };

  const renderReportValue = (value) =>
    isLoading ? (
      <span aria-hidden="true">
        <Skeleton width={72} height={14} />
      </span>
    ) : (
      PriceHelper.formatVND(value)
    );

  return (
    <>
      {children({
        open: () => {
          const today = new Date();
          setFilters({ DateStart: today, DateEnd: today });
          setVisible(true);
        },
      })}
      {visible &&
        createPortal(
          <div className="fixed top-0 left-0 z-[1003] bg-white !h-full w-full flex flex-col">
            <div className="flex items-center justify-between px-4 py-3.5 border-b">
              <div className="hidden text-xl font-medium lg:block">
                Thống kê
                {checkout_time && filters && (
                  <span className="pl-1 text-sm">
                    (
                    {moment(
                      getDateToFromV2({
                        ...filters,
                        checkout_time,
                      }).DateStart,
                    ).format("DD/MM/YYYY HH:mm")}
                    <span className="px-1">-</span>
                    {moment(
                      getDateToFromV2({
                        ...filters,
                        checkout_time,
                      }).DateEnd,
                    ).format("DD/MM/YYYY HH:mm")}
                    )
                  </span>
                )}
              </div>
              <Formik
                initialValues={filters}
                onSubmit={(values) => {
                  if (
                    values.DateStart &&
                    values.DateEnd &&
                    moment(values.DateStart).format("DD-MM-YYYY") ===
                      moment(filters.DateStart).format("DD-MM-YYYY") &&
                    moment(values.DateEnd).format("DD-MM-YYYY") ===
                      moment(filters.DateEnd).format("DD-MM-YYYY")
                  ) {
                    Orders.refetch();
                    refetch();
                  } else {
                    setFilters(values);
                  }
                }}
                enableReinitialize
              >
                {(formikProps) => {
                  const { values, setFieldValue } = formikProps;

                  return (
                    <Form className="flex w-full gap-2 lg:w-auto">
                      <div className="lg:w-[160px] flex-1">
                        <DatePicker
                          locale={vi}
                          selected={
                            values.DateStart ? new Date(values.DateStart) : null
                          }
                          onChange={(date) => setFieldValue("DateStart", date)}
                          className="!h-11 form-control !rounded-[4px] !text-[15px] px-2 md:px-4"
                          shouldCloseOnSelect={true}
                          dateFormat="dd/MM/yyyy"
                          placeholderText="Từ thời gian"
                          // showTimeSelect
                          // showTimeSelectOnly
                          // timeIntervals={1}
                        />
                      </div>
                      <div className="items-center hidden md:flex">-</div>
                      <div className="lg:w-[160px] flex-1">
                        <DatePicker
                          locale={vi}
                          selected={
                            values.DateEnd ? new Date(values.DateEnd) : null
                          }
                          onChange={(date) => setFieldValue("DateEnd", date)}
                          className="!h-11 form-control !rounded-[4px] !text-[15px] px-2 md:px-4"
                          shouldCloseOnSelect={true}
                          dateFormat="dd/MM/yyyy"
                          placeholderText="Đến thời gian"
                          // showTimeSelect
                          // showTimeSelectOnly
                          // timeIntervals={1}
                        />
                      </div>
                      <button
                        type="submit"
                        aria-label="Lọc báo cáo"
                        className="rounded-[4px] w-11 bg-primary text-white disabled:opacity-50"
                        disabled={
                          isLoading ||
                          isFetching ||
                          Orders?.isLoading ||
                          Orders?.isFetching ||
                          !filters.DateStart ||
                          !filters.DateEnd
                        }
                      >
                        {!isLoading &&
                          !isFetching &&
                          !Orders?.isLoading &&
                          !Orders?.isFetching && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth="1.5"
                              stroke="currentColor"
                              className="w-6"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                              />
                            </svg>
                          )}

                        {(isLoading ||
                          isFetching ||
                          Orders?.isLoading ||
                          Orders?.isFetching) && (
                          <div aria-hidden="true">
                            <svg
                              aria-hidden="true"
                              className="w-6 text-gray-200 animate-spin dark:text-gray-600 fill-blue-600"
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
                          </div>
                        )}
                      </button>
                      {GlobalConfig?.Admin?.MasExportExcel ? (
                        <button
                          type="button"
                          className="rounded-[4px] w-11 text-primary hidden md:block"
                          aria-label="Xuất báo cáo Excel"
                          onClick={async () => {
                            exportExcel();
                          }}
                        >
                          {!isExport2 &&
                            !isLoading &&
                            !isFetching &&
                            !Orders?.isLoading &&
                            !Orders?.isFetching && (
                              <svg
                                className="w-6"
                                fill="#000000"
                                viewBox="0 0 32 32"
                                version="1.1"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path d="M29.121 8.502v-3.749h-8.435v3.749zM29.121 15.063v-4.686h-8.435v4.686zM29.121 21.623v-4.686h-8.435v4.686zM29.121 27.247v-3.749h-8.435v3.749zM18.812 8.502v-3.749h-8.435v3.749zM18.812 15.063v-4.686h-2.812v4.686zM18.812 21.623v-4.686h-2.812v4.686zM18.812 27.247v-3.749h-8.435v3.749zM8.502 17.6l1.774 3.324h2.674l-2.974-4.836 2.924-4.749h-2.574l-1.625 2.999-0.062 0.1-0.050 0.112-0.8-1.6-0.825-1.612h-2.724l2.837 4.774-3.099 4.811h2.699zM29.746 2.879c0.005-0 0.010-0 0.015-0 0.339 0 0.645 0.144 0.859 0.374l0.001 0.001c0.231 0.215 0.375 0.52 0.375 0.859 0 0.005-0 0.011-0 0.016v-0.001 23.743c-0.017 0.683-0.567 1.232-1.248 1.25l-0.002 0h-19.994c-0.683-0.017-1.232-0.567-1.25-1.248l-0-0.002v-4.374h-6.248c-0.005 0-0.010 0-0.015 0-0.339 0-0.645-0.144-0.859-0.374l-0.001-0.001c-0.231-0.215-0.375-0.52-0.375-0.859 0-0.005 0-0.011 0-0.016v0.001-12.496c-0-0.005-0-0.010-0-0.015 0-0.339 0.144-0.645 0.374-0.859l0.001-0.001c0.211-0.231 0.513-0.375 0.848-0.375 0.009 0 0.019 0 0.028 0l-0.001-0h6.248v-4.374c-0-0.005-0-0.010-0-0.015 0-0.339 0.144-0.645 0.374-0.859l0.001-0.001c0.215-0.231 0.52-0.375 0.859-0.375 0.005 0 0.011 0 0.016 0h-0.001z" />
                              </svg>
                            )}

                          {(isExport2 ||
                            isLoading ||
                            isFetching ||
                            Orders?.isLoading ||
                            Orders?.isFetching) && (
                            <div role="status">
                              <svg
                                aria-hidden="true"
                                className="w-6 text-gray-200 animate-spin dark:text-gray-600 fill-blue-600"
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
                          )}
                        </button>
                      ) : (
                        <></>
                      )}

                      <button
                        type="button"
                        className="rounded-[4px] w-11 text-primary hidden md:block"
                        aria-label="Làm mới báo cáo"
                        onClick={async () => {
                          await refetch();
                          await Orders?.refetch();
                        }}
                      >
                        {!isLoading &&
                          !isFetching &&
                          !Orders?.isLoading &&
                          !Orders?.isFetching && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth="1.5"
                              stroke="currentColor"
                              className="w-6"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                              />
                            </svg>
                          )}

                        {(isLoading ||
                          isFetching ||
                          Orders?.isLoading ||
                          Orders?.isFetching) && (
                          <div aria-hidden="true">
                            <svg
                              aria-hidden="true"
                              className="w-6 text-gray-200 animate-spin dark:text-gray-600 fill-blue-600"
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
                          </div>
                        )}
                      </button>
                      <div className="h-11 w-[1px] bg-gray-300"></div>
                      <div
                        className="flex items-center justify-center cursor-pointer md:w-12 w-11 h-11"
                        onClick={onHide}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth="1.5"
                          stroke="currentColor"
                          className="w-6 md:w-8"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18 18 6M6 6l12 12"
                          />
                        </svg>
                      </div>
                    </Form>
                  );
                }}
              </Formik>
            </div>
            <div className="relative p-4 overflow-auto grow bg-[#ededf1]">
              <span className="sr-only" role="status">
                {isFetching || Orders.isFetching ? "Đang tải báo cáo…" : ""}
              </span>
              <div
                className="grid auto-rows-fr grid-cols-1 gap-4 mb-4 xl:grid-cols-4 md:grid-cols-2"
                aria-busy={isFetching}
              >
                <div>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="bg-white rounded">
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tổng đơn hàng</div>
                        <div className="leading-5 text-[16px] font-semibold text-primary font-title">
                          {renderReportValue(data?.Today?.DSo_Ngay || 0)}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Đã thanh toán</div>
                        <div className="leading-5 text-[16px] font-semibold text-success font-title">
                          {renderReportValue(
                            (data?.Today?.DSo_TToan || 0) +
                              Math.abs(data?.Today?.DSo_TToan_ThTien || 0) +
                              Math.abs(data?.Today?.DSo_TToan_Vi || 0),
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Chờ thanh toán</div>
                        <div className="leading-5 text-[16px] font-semibold text-warning font-title">
                          {renderReportValue(
                            (data?.Today?.DSo_Ngay || 0) -
                              ((data?.Today?.DSo_TToan || 0) +
                                Math.abs(data?.Today?.DSo_TToan_ThTien || 0) +
                                Math.abs(data?.Today?.DSo_TToan_Vi || 0)),
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="bg-white rounded">
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tiền SP/DV/Combos</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(
                            (data?.Today?.DSo_Ngay || 0) -
                              (data?.Today?.TIP?.SumTopay || 0) -
                              (data?.Today?.PHI_QUET_THE?.SumTopay || 0) -
                              (data?.Today?.PHI_DICH_VU?.SumTopay || 0),
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0 text-[13px] text-gray-800">
                        <div className="pl-5">Tiền sản phẩm</div>
                        <div className="leading-5 text-[15px] font-semibold font-title">
                          {renderReportValue(
                            SumTotal(data?.Today?.SP_BAN_RA, "SumTopay"),
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0 text-[13px] text-gray-800">
                        <div className="pl-5">Tiền dịch vụ</div>
                        <div className="leading-5 text-[15px] font-semibold font-title">
                          {renderReportValue(
                            SumTotal(data?.Today?.DV_BAN_RA, "SumTopay"),
                          )}
                        </div>
                      </div>
                      {/* <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0 text-[13px] text-gray-800">
                        <div className="pl-5">Tiền DV cộng thêm</div>
                        <div className="leading-5 text-[15px] font-semibold font-title">
                          {PriceHelper.formatVND(
                            SumTotal(data?.Today?.DV_CONG_THEM, "SumTopay")
                          )}
                        </div>
                      </div> */}
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0 text-[13px] text-gray-800">
                        <div className="pl-5">Tiền combo</div>
                        <div className="leading-5 text-[15px] font-semibold font-title">
                          {renderReportValue(
                            SumTotal(data?.Today?.COMBOS, "SumTopay"),
                          )}
                        </div>
                      </div>

                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tiền phí quẹt thẻ</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(
                            data?.Today?.PHI_QUET_THE?.SumTopay || 0,
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tiền phí dịch vụ</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(
                            data?.Today?.PHI_DICH_VU?.SumTopay || 0,
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tiền TIP</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(data?.Today?.TIP?.SumTopay || 0)}
                        </div>
                      </div>
                    </div>
                    <div className="bg-white rounded">
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Chuyển khoản</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(
                            data?.Today?.DSo_TToan_CKhoan || 0,
                          )}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Quẹt thẻ</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(data?.Today?.DSo_TToan_QThe || 0)}
                        </div>
                      </div>
                      <div className="flex items-end justify-between px-6 py-4 border-b border-dashed last:!border-0">
                        <div>Tiền mặt</div>
                        <div className="leading-5 text-[16px] font-semibold font-title">
                          {renderReportValue(data?.Today?.DSo_TToan_TMat || 0)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid">
                  <div className="flex flex-col bg-white rounded">
                    <div className="px-5 py-4 border-b">
                      <div className="leading-5 text-[16px] font-medium uppercase">
                        Sản phẩm
                      </div>
                    </div>

                    <div className="h-0 grow overflow-auto">
                      {isLoading ? (
                        <ReportDetailsSkeleton />
                      ) : data?.Today?.SP_BAN_RA &&
                        data?.Today?.SP_BAN_RA.length > 0 ? (
                        data?.Today?.SP_BAN_RA.map((item, index) => (
                          <div
                            className="flex border-b border-dashed last:!border-0 px-6 py-3"
                            key={index}
                          >
                            <div className="flex-1 font-light">
                              {item?.ProdTitle} (x{item?.SumQTy})
                            </div>
                            <div className="w-[150px] text-right font-semibold font-title">
                              {PriceHelper.formatVND(item?.SumTopay)}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex border-b border-dashed last:!border-0 px-6 py-3 font-light">
                          Không có dữ liệu.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col bg-white rounded">
                  <div className="px-5 py-4 border-b">
                    <div className="leading-5 text-[16px] font-medium uppercase">
                      Giờ hát
                    </div>
                  </div>
                  <div className="h-0 grow overflow-auto">
                    <div>
                      {isLoading ? (
                        <ReportDetailsSkeleton />
                      ) : data?.Today?.DV_BAN_RA &&
                        data?.Today?.DV_BAN_RA.length > 0 ? (
                        data?.Today?.DV_BAN_RA.map((item, index) => (
                          <div
                            className="flex justify-between border-b border-dashed last:!border-0 px-6 py-3"
                            key={index}
                          >
                            <div className="flex-1 font-light">
                              {item?.ProdTitle} ({item?.SumCount} phòng -{" "}
                              {item?.SumQTy} tiếng)
                            </div>
                            <div className="w-[150px] text-right font-semibold font-title">
                              {PriceHelper.formatVND(item?.SumTopay)}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex border-b border-dashed last:!border-0 px-6 py-3 font-light">
                          Không có dữ liệu.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col bg-white rounded">
                  <div className="px-5 py-4 border-b">
                    <div className="leading-5 text-[16px] font-medium uppercase">
                      Combo
                    </div>
                  </div>
                  <div className="h-0 grow overflow-auto">
                    {isLoading ? (
                      <ReportDetailsSkeleton />
                    ) : data?.Today?.COMBOS &&
                      data?.Today?.COMBOS.length > 0 ? (
                      data?.Today?.COMBOS.map((item, index) => (
                        <div
                          className="flex justify-between border-b border-dashed last:!border-0 px-6 py-3"
                          key={index}
                        >
                          <div className="flex-1 font-light">
                            {item?.ProdTitle} (x{item?.SumQTy})
                          </div>
                          <div className="w-[150px] text-right font-semibold font-title">
                            {PriceHelper.formatVND(item?.SumTopay)}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="flex border-b border-dashed last:!border-0 px-6 py-3 font-light">
                        Không có dữ liệu.
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="bg-white rounded">
                <div className="flex items-center justify-between px-5 py-3 border-b">
                  <div className="leading-5 text-[16px] font-medium uppercase">
                    <span className="hidden lg:block">Danh sách đơn hàng</span>
                    <span className="lg:hidden">Đơn hàng</span>
                  </div>
                  <button
                    disabled={isExport}
                    className="text-white bg-primary rounded-[3px] py-2.5 px-4 flex"
                    type="button"
                    onClick={onExport}
                  >
                    <span className="text-[14px]">Xuất Excel</span>
                    {isExport && (
                      <div className="ml-3" role="status">
                        <svg
                          aria-hidden="true"
                          className="w-6 text-gray-200 animate-spin dark:text-gray-600 fill-blue-600"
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
                    )}
                  </button>
                </div>
                <div
                  className="relative h-[500px] p-4"
                  aria-busy={Orders.isFetching}
                >
                  <AutoResizer>
                    {({ width, height }) => (
                      <Table
                        fixed
                        key={Orders.isLoading ? "loading" : "orders"}
                        rowKey="id"
                        width={width}
                        height={height}
                        columns={
                          Orders.isLoading ? orderSkeletonColumns : columns
                        }
                        data={Orders.isLoading ? orderSkeletonRows : Lists}
                        loadingMore={Orders.hasNextPage}
                        onEndReachedThreshold={300}
                        onEndReached={
                          Orders.isLoading
                            ? undefined
                            : () => {
                                if (!Orders.isFetchingNextPage) {
                                  Orders.fetchNextPage();
                                }
                              }
                        }
                        ignoreFunctionInColumnCompare={false}
                        rowHeight={
                          Orders.isLoading ? orderRowHeight : undefined
                        }
                        estimatedRowHeight={
                          Orders.isLoading ? undefined : orderRowHeight
                        }
                        emptyRenderer={() => (
                          <div className="flex items-center justify-center w-full h-full">
                            Không có dữ liệu
                          </div>
                        )}
                      />
                    )}
                  </AutoResizer>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export default PickerReportKaraoke;
