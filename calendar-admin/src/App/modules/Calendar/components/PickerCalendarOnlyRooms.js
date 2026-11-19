import { forwardRef, useImperativeHandle, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { useQuery } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";

import moment from "moment";
import { getCalendarRootMinutes } from "../../../../helpers/getCalendarRootMinutes";
import { Form, Formik } from "formik";
import clsx from "clsx";
import { Building2, DoorOpen, ArrowRight } from "lucide-react";

const PickerCalendarOnlyRooms = forwardRef(
  (
    {
      children,
      onOpenModal,
      setInitialValue,
      isTelesales,
      setTelesalesService,
    },
    ref,
  ) => {
    const { AuthCrStockID, checkout_time } = useSelector(
      ({ Auth, JsonConfig }) => ({
        AuthCrStockID: Auth.CrStockID,
        checkout_time: Boolean(JsonConfig?.Admin?.checkout_time),
      }),
    );

    const [visible, setVisible] = useState(false);

    const open = () => {
      setVisible(true);
    };

    useImperativeHandle(ref, () => ({
      open,
    }));

    const [filters, setFilters] = useState({
      Status: ["XAC_NHAN", "DANG_THUC_HIEN", "THUC_HIEN_XONG"],
      MemberID: "",
      From: moment().format("YYYY-MM-DD"),
      To: moment().format("YYYY-MM-DD"),
      StockID: AuthCrStockID,
      StatusMember: "",
      StatusBook: "",
      StatusAtHome: "",
      Tags: "",
    });

    const { data, isFetching, isLoading, refetch } = useQuery({
      queryKey: ["ListCalendarRooms", { filters }],
      queryFn: async () => {
        let CrDate = new Date();
        const newFilters = {
          ...filters,
          IsMassage: checkout_time,
        };

        let data = await CalendarCrud.getBooking(newFilters);

        let { data: dataRooms } = await CalendarCrud.getConfigName(`room`);
        const rsRooms =
          dataRooms && dataRooms[0].Value ? JSON.parse(dataRooms[0].Value) : [];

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
                    (x) => x.ID === item?.os?.RoomID,
                  );
                  if (index > -1) obj.RoomTitle = newRooms[index].label;
                }
                return obj;
              })
            : [];

        const currentBooks = [...dataBooks, ...dataBooksAuto].filter(
          (book) =>
            (!book.os || book.Status !== "done") &&
            moment(CrDate).isAfter(book.start),
        );

        let Rooms = [];

        if (AuthCrStockID) {
          let index =
            rsRooms &&
            rsRooms.findIndex(
              (x) => Number(x.StockID) === Number(AuthCrStockID),
            );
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
                                ).add(
                                  obj.Book?.os.RootMinutes || 90,
                                  "minutes",
                                ),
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
        };
      },
      keepPreviousData: true,
      enabled: visible && Boolean(filters.From),
    });

    const getClassWrap = (item) => {
      if (item?.Book) {
        if (item?.Book?.Status === "doing") {
          return "!bg-success !border-success !text-white";
        }
        if (item?.Book?.Status === "XAC_NHAN") {
          return "!bg-primary !border-primary !text-white";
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

    const onHide = () => setVisible(false);

    return (
      <>
        {children({
          open: () => setVisible(true),
        })}
        {visible &&
          createPortal(
            <div className="!fixed !top-0 !left-0 !z-[1003] !bg-white !h-full !w-full !flex !flex-col">
              <div className="!flex !shrink-0 !items-center !justify-between !gap-3 !border-b !border-gray-200 !bg-white !px-5 !py-4">
                <div className="!flex !min-w-0 !items-center !gap-3">
                  <div className="!flex !h-11 !w-11 !shrink-0 !items-center !justify-center !rounded-xl !bg-primary-light !text-primary">
                    <Building2 size={22} aria-hidden="true" />
                  </div>
                  <div className="!min-w-0">
                    <div className="!text-[18px] !font-bold !text-gray-800">Sơ đồ phòng</div>
                    <div className="!hidden !text-[12px] !text-gray-600 sm:!block">Quản lý phòng theo tầng</div>
                  </div>
                </div>
                <Formik
                  initialValues={filters}
                  onSubmit={async (values) => {
                    setFilters((prevState) => ({
                      ...prevState,
                      ...values,
                    }));
                  }}
                  enableReinitialize
                >
                  {(formikProps) => {
                    // const { values, setFieldValue } = formikProps;

                    return (
                      <Form className="!flex !gap-2">
                        <button
                          type="button"
                          className="!rounded-[4px] !w-11 !text-primary"
                          onClick={refetch}
                        >
                          {!isLoading && !isFetching && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth="1.5"
                              stroke="currentColor"
                              className="!w-6"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                              />
                            </svg>
                          )}

                          {(isLoading || isFetching) && (
                            <div role="status">
                              <svg
                                aria-hidden="true"
                                className="!w-6 !text-gray-200 !animate-spin dark:!text-gray-600 !fill-blue-600"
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
                              <span className="!sr-only">Loading...</span>
                            </div>
                          )}
                        </button>

                        <button
                          onClick={onOpenModal}
                          type="button"
                          className="!rounded-[4px] !px-4 !text-white !bg-primary"
                        >
                          Tạo đặt lịch
                        </button>
                        <div className="!h-11 !w-[1px] !bg-gray-300"></div>
                        <div
                          className="!flex !items-center !justify-center !w-12 !cursor-pointer !h-11"
                          onClick={onHide}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="1.5"
                            stroke="currentColor"
                            className="!w-8"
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
              <div className="!relative !min-h-0 !flex-1 !bg-[#F5F7FB] !p-4 lg:!p-6">
                <div className="!h-full !space-y-6 !overflow-y-auto">
                  {isLoading && (
                    <>
                      {Array.from({ length: 2 }, (_, index) => (
                        <div className="group" key={index}>
                          <div className="!relative !flex !items-center">
                            <div className="!relative !z-10 !pr-2 !font-medium !text-white !bg-primary !max-w-[85%] !w-[70px] !h-[25px] !animate-pulse !truncate !rounded-[3px] !px-2 !uppercase !text-[13px] !pt-1 !pb-px"></div>
                            <div className="!flex-1 !h-[1px] !bg-primary !top-3 !left-0 !animate-pulse" />
                          </div>
                          <div className="!grid !auto-rows-fr !grid-cols-5 !items-stretch !gap-4 !py-3">
                            <div className="!min-h-[90px] !rounded-[4px] !bg-primary !animate-pulse" />
                            <div className="!min-h-[90px] !rounded-[4px] !bg-success !animate-pulse" />
                            <div className="!min-h-[90px] !rounded-[4px] !bg-secondary !animate-pulse" />
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  {!isLoading && (
                    <>
                      {data?.Rooms &&
                        data?.Rooms.map((gr, index) => (
                          <section className="!rounded-xl !border !border-gray-200 !bg-white !p-4" key={gr.groupid || index}>
                            <div className="!flex !items-center !gap-2.5 !border-b !border-gray-200 !pb-3">
                              <div className="!flex !h-8 !w-8 !shrink-0 !items-center !justify-center !rounded-lg !bg-primary-light !text-primary">
                                <Building2 size={16} aria-hidden="true" />
                              </div>
                              <h3 className="!m-0 !min-w-0 !flex-1 !break-words !text-[15px] !font-semibold !leading-5 !text-gray-800">
                                {gr.label}
                              </h3>
                              <span className="!shrink-0 !rounded-full !bg-gray-100 !px-3 !py-1 !text-[12px] !font-medium !text-gray-600">
                                {gr.options?.length || 0} phòng
                              </span>
                            </div>
                            <div className="!grid !auto-rows-fr !grid-cols-5 !items-stretch !gap-4 !pt-3">
                              {gr.options &&
                                gr.options.map((room, i) => (
                                  <div
                                    className={clsx(
                                      "!relative !isolate !flex !min-h-[143px] !min-w-0 !flex-col !overflow-hidden !rounded-xl !border-0 !bg-gradient-to-br !from-white/20 !via-transparent !to-black/15 !shadow-sm !transition-shadow hover:!shadow-md focus-within:!ring-2 focus-within:!ring-primary/30",
                                      room.label?.toLowerCase().includes("bảo trì")
                                        ? "!bg-danger !text-white"
                                        : room.Book
                                          ? getClassWrap({ Book: room.Book })
                                          : "!bg-secondary !text-[#3F4254]",
                                    )}
                                    key={i}
                                  >
                                    <button
                                      type="button"
                                      className="!relative !z-10 !flex !min-h-[90px] !w-full !flex-1 !flex-col !items-stretch !justify-between !gap-3 !border-0 !bg-transparent !p-3 !text-left !text-inherit !transition-colors hover:!bg-white/5 focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-primary"
                                      onClick={() => {
                                        if (!room?.Book) {
                                          setInitialValue({
                                            TreatmentJson: {
                                              label: room?.label,
                                              value: room?.value,
                                            },
                                          });
                                          onOpenModal();
                                        } else {
                                          if (room?.Book?.os) {
                                            // window?.top?.BANGLICH_BUOI &&
                                            //   window?.top?.BANGLICH_BUOI(
                                            //     room?.Books[0],
                                            //     onRefresh
                                            //   );
                                            if (isTelesales) {
                                              setTelesalesService(room.Book);
                                            } else {
                                              window.top.location.href = `/admin/?mdl=store&act=sell#mp:${room?.Book?.os?.MemberID}`;
                                            }
                                          } else {
                                            setInitialValue(room?.Book);
                                            onOpenModal();
                                          }
                                        }
                                      }}
                                    >
                                      <div className="!flex !items-center !gap-2">
                                        <span className="!inline-flex !h-7 !w-7 !shrink-0 !items-center !justify-center !rounded-lg !bg-white/15 !ring-1 !ring-inset !ring-white/20">
                                          <DoorOpen size={17} strokeWidth={1.75} aria-hidden="true" />
                                        </span>
                                        <span className="!text-[10px] !font-medium !uppercase !tracking-wider !opacity-80">Phòng karaoke</span>
                                      </div>
                                      <div className="!flex !flex-wrap !items-end !justify-between !gap-2">
                                        <div className="!min-w-0 !flex-1">
                                          <div className="!break-words !text-[15px] !font-semibold !leading-5 !tracking-wide">
                                            {room.label}
                                          </div>
                                          <div className="!mt-0.5 !text-[10px] !font-medium !leading-4 !opacity-80">
                                            {room.Book ? (room.Book.Status === "doing" ? "Đang sử dụng" : "Có lịch") : "Phòng trống"}
                                          </div>
                                        </div>
                                        {room.Book?.start && (
                                          <div className="!shrink-0 !text-right">
                                            <div className="!text-[9px] !font-medium !uppercase !leading-4 !tracking-wider !opacity-70">Giờ vào</div>
                                            <div className="!text-[16px] !font-semibold !leading-5 !tracking-wide !tabular-nums">
                                              {moment(room.Book.start).format("HH:mm")}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </button>
                                    {room.NextBooks?.length > 0 && (
                                      <div className="!relative !z-10 !mx-3 !border-t !border-white/20 !py-2">
                                        <div className="!flex !flex-wrap !items-center !gap-1.5">
                                          {room.NextBooks.map((o, k) => (
                                            <button
                                              type="button"
                                              className="!inline-flex !items-center !gap-1 !rounded-md !border-0 !bg-white/20 !px-2 !py-0.5 !text-[11px] !font-semibold !leading-5 !text-inherit !tabular-nums !ring-1 !ring-inset !ring-white/20 !transition-colors hover:!bg-white/30 focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-primary"
                                              key={k}
                                              onClick={() => {
                                                setInitialValue(o);
                                                onOpenModal();
                                              }}
                                            >
                                              <ArrowRight size={11} className="!opacity-70" aria-hidden="true" />
                                              {moment(o.start).format("HH:mm")}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ))}
                            </div>
                          </section>
                        ))}
                    </>
                  )}
                </div>
                {isLoading && (
                  <div className="!absolute !top-0 !left-0 !z-50 !flex !items-center !justify-center !w-full !h-full">
                    <div role="status">
                      <svg
                        aria-hidden="true"
                        className="!w-8 !h-8 !text-gray-500 !animate-spin !fill-blue-600"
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
                      <span className="!sr-only">Loading...</span>
                    </div>
                  </div>
                )}
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  },
);

export default PickerCalendarOnlyRooms;
