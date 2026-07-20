import React, { forwardRef, useImperativeHandle, useState } from "react";
import { Dropdown, Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import { FieldArray, Form, Formik } from "formik";
import { useQuery, useQueryClient } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";
import ArrayHelpers from "../../../../helpers/ArrayHelpers";
import { NumericFormat } from "react-number-format";
import Select from "react-select";
import moment from "moment";
import { toast } from "react-toastify";
import { isEqual, omit, set } from "lodash";

const SelectRoots = ({ RootID = 0, ...props }) => {
  return (
    <Select
      menuPosition="fixed"
      className={`select-control select-control-2026 w-full ${
        1 == 2 ? "is-invalid solid-invalid" : ""
      }`}
      classNamePrefix="select"
      isClearable={false}
      isSearchable
      placeholder="Chọn thẻ dịch vụ"
      noOptionsMessage={({ inputValue }) => "Không có thẻ dịch vụ"}
      {...props}
    />
  );
};

const PickerConfirmCheckin = forwardRef(
  (
    {
      children,
      getStatusClss,
      onHideModal,
      filters,
      getTextToast,
      ListLock,
      topCalendar,
      checkStar,
      initialValue,
    },
    ref,
  ) => {
    let isMultipleMembers =
      window?.top?.GlobalConfig?.Admin?.isMultipleMembersBook;

    const queryClient = useQueryClient();

    const [visible, setVisible] = useState(false);
    const [defaultValues, setDefaultValues] = useState(null);
    const [initialValues, setInitialValues] = useState({
      WantedToBuy: [],
      Services: [],
      MultipleMembers: [],
    });
    const [isCheckIn, setIsCheckIn] = useState(false);

    const { isLoading, isFetching } = useQuery({
      queryKey: ["ConfirmCheckin", { visible, defaultValues }],
      queryFn: async () => {
        let RootIDs = defaultValues?.RootIdS
          ? defaultValues?.RootIdS.map((x) => x.value).toString()
          : null;
        if (isMultipleMembers) {
          RootIDs = defaultValues?.MultipleMembers
            ? [
                ...new Set(
                  defaultValues.MultipleMembers.map((x) => x?.RootIdS?.value),
                ),
              ].toString()
            : null;
        }
        let { rs } = await CalendarCrud.getRootForBook({
          MemberID: defaultValues?.MemberID?.value || 0,
          RootIDs,
        });

        let UseRoots = ArrayHelpers.convertMultipleMembersRelations(
          defaultValues?.MultipleMembers,
        );

        let OwnRoots = [];

        if (rs && rs.length > 0) {
          let newRs = rs.map((x) => ({
            ...x,
            Prod: x.Prod
              ? {
                  ...x.Prod,
                  Combo: x.Prod?.Combo ? JSON.parse(x.Prod?.Combo)?.[0] : null,
                }
              : {},
          }));

          OwnRoots = newRs
            .filter((x) => !x?.Prod?.Combo)
            .map((x) => ({
              ...x,
              Items: newRs
                .filter((k) => k?.Prod?.Combo?.Id === x?.Prod?.ID)
                .map((k) => ({
                  ...k,
                  label: k?.Prod?.Title,
                  value: k?.Prod?.ID,
                })),
            }));
        }

        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        let newMultipleMembers = defaultValues?.MultipleMembers
          ? defaultValues?.MultipleMembers.map((x) => {
              let obj = { ...x, BookDate: defaultValues.BookDate };
              if (obj?.RootIdS?.value) {
                let Root = RootsMinutes.find(
                  (k) => k.ID === obj?.RootIdS?.value,
                );
                obj["RootMinutes"] = Root?.ServiceMinutes || 60;
              }
              return obj;
            })
          : [];

        const groups = newMultipleMembers.reduce((acc, item) => {
          (acc[item.Index] ||= []).push(item);
          return acc;
        }, {});

        Object.values(groups).forEach((group) => {
          for (let i = 1; i < group.length; i++) {
            const prev = group[i - 1];

            group[i].BookDate = moment(prev.BookDate)
              .add(prev.RootMinutes, "minutes")
              .format("YYYY-MM-DDTHH:mm:ss");
          }
        });

        let data = {
          WantedToBuy: [],
          Services: [],
          MultipleMembers: newMultipleMembers,
        };

        if (UseRoots.RootIdS && UseRoots.RootIdS.length > 0) {
          for (const root of UseRoots.RootIdS) {
            const OwnRoot = OwnRoots.find(
              (x) => Number(x?.Prod?.ID) === Number(root.value),
            );

            // Mỗi phần tử tương ứng một lượt dịch vụ đã chọn
            const rootRelations = UseRoots.Relations.filter(
              (x) => Number(x.RootID) === Number(root.value),
            );

            const remain = Number(OwnRoot?.Remain?.Remain || 0);
            const qty = Number(root.Qty || 0);

            const UseQty = Math.min(remain, qty);
            const BuyQty = Math.max(0, qty - remain);

            // Những lượt dùng dịch vụ đang sở hữu
            const serviceRelations = rootRelations.slice(0, UseQty);

            // Những lượt phải mua thêm
            const buyRelations = rootRelations.slice(UseQty, UseQty + BuyQty);

            if (UseQty > 0 && OwnRoot) {
              data.Services.push({
                UseQty,
                BuyQty,
                Prod: {
                  ...OwnRoot.Prod,
                },
                Qty: UseQty,
                Remain: remain,

                // Giữ chi tiết từng lượt và nhân viên tương ứng
                Relations: serviceRelations,

                // Danh sách ID nhân viên không trùng
                UserServiceIDs: [
                  ...new Set(
                    serviceRelations.flatMap((relation) =>
                      relation.UserServiceIDs.map((user) => user.value),
                    ),
                  ),
                ],
              });
            }

            if (BuyQty > 0) {
              data.WantedToBuy.push({
                UseQty,
                BuyQty,
                Prod: OwnRoot?.Prod
                  ? {
                      ...OwnRoot.Prod,
                    }
                  : {
                      Title: root.label,
                      ID: root.value,
                    },
                Qty: Math.ceil(
                  BuyQty / (OwnRoot?.Items?.[0]?.Prod?.Combo?.qty || 1),
                ),
                MinQty: Math.ceil(
                  BuyQty / (OwnRoot?.Items?.[0]?.Prod?.Combo?.qty || 1),
                ),
                ServiceID: OwnRoot?.Items?.[0] || null,
                Items: OwnRoot?.Items || [],

                // Giữ chi tiết từng lượt và nhân viên tương ứng
                Relations: buyRelations,

                // Danh sách ID nhân viên không trùng
                UserServiceIDs: [
                  ...new Set(
                    buyRelations.flatMap((relation) =>
                      relation.UserServiceIDs.map((user) => user.value),
                    ),
                  ),
                ],
              });
            }
          }
        }
        return data;
      },
      onSuccess: (rs) => {
        setInitialValues(rs);
      },
      enabled: Boolean(visible && defaultValues),
    });

    const onOpen = (v) => {
      setVisible(true);
      setDefaultValues(v);
    };

    const onHide = () => {
      setVisible(false);
      setDefaultValues(null);
    };

    const onSubmit = async (v, { setSubmitting }) => {
      setIsCheckIn(true);

      let values = {
        ...defaultValues,
      };

      let Desc = "";
      if (window?.top?.GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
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
                IsNoValidPhone: !window?.top?.GlobalConfig?.Admin?.valid_phone,
                IsAff: 1,
              },
            };
            if (window?.top?.GlobalConfig?.Admin?.BookAddMore) {
              objCreate.member["Source"] =
                values?.MemberID?.Source?.value || "";
              objCreate.member["Gender"] =
                values?.MemberID?.gender?.value || "";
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
              setIsCheckIn(false);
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

        // var bodyFormCheckIn = new FormData();
        // bodyFormCheckIn.append("cmd", "checkin");
        // bodyFormCheckIn.append("mid", objBooking.MemberID);
        // bodyFormCheckIn.append("desc", "");
        // let rsCheckIn = await CalendarCrud.checkinMember(bodyFormCheckIn);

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

        let rs = await CalendarCrud.postBooking(dataPost);

        if (
          rs?.data?.items &&
          rs?.data?.items.length > 0 &&
          rs?.data?.items[0].ID
        ) {
          let RootsMinutes = await CalendarCrud.getRootsMinutes();

          await queryClient.invalidateQueries({
            queryKey: ["ListCalendarRooms"],
          });

          if (window?.top?.GlobalConfig?.Admin?.kpiFinish && values?.CreateBy) {
            let newData = {
              update: [
                {
                  BookId: values?.ID,
                  Status: window?.top?.GlobalConfig?.Admin?.kpiFinish,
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
          if (window.top?.appPOS && window.top?.appPOS?.orders) {
            let newWantedToBuy = v.WantedToBuy
              ? v.WantedToBuy.map((x) => ({
                  id: x?.ServiceID?.value,
                  qty: x.Qty,
                }))
              : [];
            window.top.appPOS
              .orders(objBooking.MemberID, newWantedToBuy)
              .then((sh) => {
                // đặt hàng xong, set buổi
                var od = sh.Order; // đơn hàng vừa mua
                var ois = od.OrderItems;
                console.log("order", ois);
                var arg = v.MultipleMembers
                  ? v.MultipleMembers.map((x) => ({
                      ...x,
                      RootId: x.RootIdS,
                    })).map((x) => ({
                      eq: {
                        RootTitle: x?.RootId?.label,
                      },
                      BookDate: moment(x.BookDate).format("YYYY-MM-DD HH:mm"),
                      status: "doing",
                      users: x.UserServiceIDs
                        ? x.UserServiceIDs.map((k) => ({
                            ID: k.value,
                            FullName: k.label,
                          }))
                        : [],
                      room: x.Room
                        ? {
                            Title: x?.Room?.label,
                            ID: x?.Room?.value,
                          }
                        : null,
                    }))
                  : [];

                sh.setStatus(arg);

                toast.success(getTextToast(values.Status), {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 1500,
                });

                window.top.location.href = `/admin/?mdl=store&act=sell#mp:${objBooking.MemberID}`;
                setIsCheckIn(false);
                onHideModal();
                onHide();
              })
              .catch((e) => {
                toast.error(e || `Lưu lịch không thành công!`, {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 3500,
                });
                setIsCheckIn(false);
                console.log(e);
                return;
              });
          } else {
            toast.success(getTextToast(values.Status), {
              position: toast.POSITION.TOP_RIGHT,
              autoClose: 1500,
            });

            window.top.location.href = `/admin/?mdl=store&act=sell#mp:${objBooking.MemberID}`;
            setIsCheckIn(false);
            onHideModal();
            onHide();
          }
          if (isMultipleMembers) {
            queryClient.invalidateQueries({
              queryKey: ["ListCalendars"],
            });
          } else {
            queryClient.setQueryData(
              ["ListCalendars", { ListLock, filters }],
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
                          if (!acc.some((u) => u.ID === user.ID))
                            acc.push(user);
                          return acc;
                        }, []);
                    }
                  }

                  if (
                    newItem.UserID &&
                    window?.top?.Info?.AllGroups &&
                    window?.top?.Info?.AllGroups.length > 0
                  ) {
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
                              .add(newItem.RootMinutes ?? 60, "minutes")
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
                                ? [
                                    TreatmentJson?.ID ||
                                      TreatmentJson?.value ||
                                      0,
                                  ]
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
          //
          setIsCheckIn(false);
        }
      } catch (error) {
        toast.error(`Lưu lịch không thành công! (${JSON.stringify(error)})`, {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 3500,
        });
        //
        setIsCheckIn(false);
      }
    };

    const onCheckIn = async () => {
      setIsCheckIn(true);

      let values = {
        ...defaultValues,
      };
      let Desc = "";
      if (window?.top?.GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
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
                IsNoValidPhone: !window?.top?.GlobalConfig?.Admin?.valid_phone,
                IsAff: 1,
              },
            };
            if (window?.top?.GlobalConfig?.Admin?.BookAddMore) {
              objCreate.member["Source"] =
                values?.MemberID?.Source?.value || "";
              objCreate.member["Gender"] =
                values?.MemberID?.gender?.value || "";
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
              setIsCheckIn(false);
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
          window?.top?.GlobalConfig?.Admin?.khachdenmuahangluon &&
          rsCheckIn?.mc?.ID &&
          values.RootIdS &&
          values.RootIdS.length > 0
        ) {
          var bodyFormOrder = new FormData();
          bodyFormOrder.append("CheckInID", rsCheckIn?.mc?.ID);
          bodyFormOrder.append(
            "arr",
            JSON.stringify(
              values.RootIdS.map((x) => ({ id: x.value, qty: 1 })),
            ),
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

        let rs = await CalendarCrud.postBooking(dataPost);

        if (
          rs?.data?.items &&
          rs?.data?.items.length > 0 &&
          rs?.data?.items[0].ID
        ) {
          let RootsMinutes = await CalendarCrud.getRootsMinutes();

          await queryClient.invalidateQueries({
            queryKey: ["ListCalendarRooms"],
          });

          if (window?.top?.GlobalConfig?.Admin?.kpiFinish && values?.CreateBy) {
            let newData = {
              update: [
                {
                  BookId: values?.ID,
                  Status: window?.top?.GlobalConfig?.Admin?.kpiFinish,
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

          setIsCheckIn(false);

          onHideModal();

          onHide();

          if (isMultipleMembers) {
            queryClient.invalidateQueries({
              queryKey: ["ListCalendars"],
            });
          } else {
            queryClient.setQueryData(
              ["ListCalendars", { ListLock, filters }],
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
                          if (!acc.some((u) => u.ID === user.ID))
                            acc.push(user);
                          return acc;
                        }, []);
                    }
                  }

                  if (
                    newItem.UserID &&
                    window?.top?.Info?.AllGroups &&
                    window?.top?.Info?.AllGroups.length > 0
                  ) {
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
                              .add(newItem.RootMinutes ?? 60, "minutes")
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
                                ? [
                                    TreatmentJson?.ID ||
                                      TreatmentJson?.value ||
                                      0,
                                  ]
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
          //
          setIsCheckIn(false);
        }
      } catch (error) {
        toast.error(`Lưu lịch không thành công! (${JSON.stringify(error)})`, {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 3500,
        });
        //
        setIsCheckIn(false);
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        open: onOpen,
        close: onHide,
      }),
      [],
    );

    return (
      <>
        {typeof children === "function" &&
          children({
            open: onOpen,
            close: onHide,
          })}
        {visible &&
          createPortal(
            <Modal
              size="xl"
              //dialogClassName="modal-max-sm"
              show={visible}
              onHide={onHide}
              scrollable={true}
              centered
            >
              <Formik
                initialValues={initialValues}
                onSubmit={onSubmit}
                enableReinitialize
              >
                {(formikProps) => {
                  const {
                    errors,
                    touched,
                    values,
                    handleBlur,
                    setFieldValue,
                    submitForm,
                  } = formikProps;

                  return (
                    <Form className="h-100 d-flex flex-column">
                      <Modal.Header className="open-close" closeButton>
                        <Modal.Title className="text-uppercase">
                          Xác nhận khách đến
                        </Modal.Title>
                      </Modal.Header>
                      <Modal.Body className="flex flex-col gap-5">
                        {isFetching && (
                          <div className="h-[200px] flex items-center justify-center">
                            <div role="status">
                              <svg
                                aria-hidden="true"
                                className="w-8 h-8 text-gray-300 animate-spin fill-primary"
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
                        {!isFetching && (
                          <>
                            <FieldArray
                              name="Services"
                              render={(arrayHelpers) => (
                                <>
                                  {values.Services &&
                                    values.Services.length > 0 && (
                                      <div>
                                        <div className="mb-2 text-xs font-bold tracking-wider uppercase text-slate-500">
                                          Dịch vụ Tích thẻ sẵn có
                                        </div>
                                        <div className="flex flex-col gap-3">
                                          {values.Services.map(
                                            (item, index) => (
                                              <div
                                                key={index}
                                                className="flex gap-4 p-4 rounded-2xl"
                                                style={{
                                                  background:
                                                    "rgb(255 241 242 / 0.3)",
                                                  border:
                                                    "1px solid rgb(255 228 230 / 0.6)",
                                                }}
                                              >
                                                <div className="flex items-center flex-1 gap-3">
                                                  <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#f43f5e] text-white">
                                                    <svg
                                                      xmlns="http://www.w3.org/2000/svg"
                                                      fill="none"
                                                      viewBox="0 0 24 24"
                                                      strokeWidth={1.5}
                                                      stroke="currentColor"
                                                      className="w-5"
                                                    >
                                                      <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Zm6-10.125a1.875 1.875 0 1 1-3.75 0 1.875 1.875 0 0 1 3.75 0Zm1.294 6.336a6.721 6.721 0 0 1-3.17.789 6.721 6.721 0 0 1-3.168-.789 3.376 3.376 0 0 1 6.338 0Z"
                                                      />
                                                    </svg>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#e11d48] font-semibold">
                                                      {item.Prod.Title}
                                                    </div>
                                                    <div className="mt-px text-xs font-light text-[#94a3b8]">
                                                      Tích thẻ sẵn có
                                                    </div>
                                                  </div>
                                                </div>
                                                <div className="flex items-center gap-2.5">
                                                  <div
                                                    className="bg-white rounded-[0.5rem] w-12 h-[40px] flex items-center justify-center text-center text-[#e11d48] font-medium cursor-not-allowed"
                                                    style={{
                                                      border:
                                                        "1px solid #e2e8f0",
                                                    }}
                                                  >
                                                    {item.Qty}
                                                  </div>
                                                  <div
                                                    className="flex items-center justify-center w-8 h-[40px] cursor-pointer text-danger"
                                                    onClick={() =>
                                                      arrayHelpers.remove(index)
                                                    }
                                                  >
                                                    <svg
                                                      xmlns="http://www.w3.org/2000/svg"
                                                      fill="none"
                                                      viewBox="0 0 24 24"
                                                      strokeWidth={1.5}
                                                      stroke="currentColor"
                                                      className="w-5"
                                                    >
                                                      <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                      />
                                                    </svg>
                                                  </div>
                                                </div>
                                              </div>
                                            ),
                                          )}
                                        </div>
                                      </div>
                                    )}
                                </>
                              )}
                            />
                            <FieldArray
                              name="WantedToBuy"
                              render={(arrayHelpers) => (
                                <>
                                  {values.WantedToBuy &&
                                    values.WantedToBuy.length > 0 && (
                                      <div>
                                        <div className="mb-2 text-xs font-bold tracking-wider uppercase text-slate-500">
                                          Mua mới dịch vụ
                                        </div>
                                        <div className="flex flex-col gap-3">
                                          {values.WantedToBuy.map(
                                            (item, index) => (
                                              <div
                                                key={index}
                                                className="flex gap-4 p-4 rounded-2xl"
                                                style={{
                                                  background:
                                                    "rgb(248 250 252 / 0.8)",
                                                  border:
                                                    "1px solid rgb(226 232 240 / 0.6)",
                                                }}
                                              >
                                                <div className="flex items-center flex-1 gap-3">
                                                  <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#eef2ff] text-[#4f46e5]">
                                                    <svg
                                                      xmlns="http://www.w3.org/2000/svg"
                                                      viewBox="0 0 24 24"
                                                      fill="currentColor"
                                                      className="w-5"
                                                    >
                                                      <path d="M2.25 2.25a.75.75 0 0 0 0 1.5h1.386c.17 0 .318.114.362.278l2.558 9.592a3.752 3.752 0 0 0-2.806 3.63c0 .414.336.75.75.75h15.75a.75.75 0 0 0 0-1.5H5.378A2.25 2.25 0 0 1 7.5 15h11.218a.75.75 0 0 0 .674-.421 60.358 60.358 0 0 0 2.96-7.228.75.75 0 0 0-.525-.965A60.864 60.864 0 0 0 5.68 4.509l-.232-.867A1.875 1.875 0 0 0 3.636 2.25H2.25ZM3.75 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM16.5 20.25a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Z" />
                                                    </svg>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#e11d48] font-semibold">
                                                      {item.Prod.Title}
                                                    </div>
                                                    <div className="mt-px uppercase text-[10px] font-semibold text-[#4f46e5]">
                                                      Mua mới
                                                    </div>
                                                  </div>
                                                </div>
                                                <div className="flex items-center gap-2.5">
                                                  <div className="w-[380px]">
                                                    <SelectRoots
                                                      options={
                                                        item?.Items || []
                                                      }
                                                      name="ServiceID"
                                                      value={item.ServiceID}
                                                      onChange={(val) => {
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].ServiceID`,
                                                          val,
                                                        );
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].Qty`,
                                                          Math.ceil(
                                                            item?.BuyQty /
                                                              (val?.Prod?.Combo
                                                                ?.qty || 1),
                                                          ),
                                                        );
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].MinQty`,
                                                          Math.ceil(
                                                            item?.BuyQty /
                                                              (val?.Prod?.Combo
                                                                ?.qty || 1),
                                                          ),
                                                        );
                                                      }}
                                                    />
                                                  </div>
                                                  <div className="flex gap-1">
                                                    <button
                                                      type="button"
                                                      className="rounded-[0.5rem] cursor-pointer w-8 h-[40px] flex items-center justify-center bg-[#fff] hover:bg-[#f1f5f9] disabled:opacity-50"
                                                      style={{
                                                        border:
                                                          "1px solid #e2e8f0",
                                                      }}
                                                      disabled={
                                                        item.Qty <= item.MinQty
                                                      }
                                                      onClick={() =>
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].Qty`,
                                                          item.Qty - 1,
                                                        )
                                                      }
                                                    >
                                                      <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        className="w-4"
                                                      >
                                                        <path
                                                          fillRule="evenodd"
                                                          d="M4.25 12a.75.75 0 0 1 .75-.75h14a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1-.75-.75Z"
                                                          clipRule="evenodd"
                                                        />
                                                      </svg>
                                                    </button>
                                                    <NumericFormat
                                                      isAllowed={({
                                                        floatValue,
                                                      }) =>
                                                        floatValue ===
                                                          undefined ||
                                                        floatValue >=
                                                          item.MinQty
                                                      }
                                                      className="bg-white outline-none rounded-[0.5rem] w-12 h-[40px] flex items-center justify-center text-center text-[#e11d48] font-medium text-[13px]"
                                                      allowLeadingZeros
                                                      name="Phone"
                                                      value={item.Qty}
                                                      placeholder="SL"
                                                      onValueChange={(val) => {
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].Qty`,
                                                          val?.floatValue || "",
                                                        );
                                                      }}
                                                      autoComplete="off"
                                                      style={{
                                                        border:
                                                          "1px solid #e2e8f0",
                                                      }}
                                                    />
                                                    <button
                                                      type="button"
                                                      className="rounded-[0.5rem] cursor-pointer w-8 h-[40px] flex items-center justify-center bg-[#fff] hover:bg-[#f1f5f9] disabled:opacity-50"
                                                      style={{
                                                        border:
                                                          "1px solid #e2e8f0",
                                                      }}
                                                      onClick={() =>
                                                        setFieldValue(
                                                          `WantedToBuy[${index}].Qty`,
                                                          item.Qty + 1,
                                                        )
                                                      }
                                                    >
                                                      <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        className="w-4"
                                                      >
                                                        <path
                                                          fillRule="evenodd"
                                                          d="M12 3.75a.75.75 0 0 1 .75.75v6.75h6.75a.75.75 0 0 1 0 1.5h-6.75v6.75a.75.75 0 0 1-1.5 0v-6.75H4.5a.75.75 0 0 1 0-1.5h6.75V4.5a.75.75 0 0 1 .75-.75Z"
                                                          clipRule="evenodd"
                                                        />
                                                      </svg>
                                                    </button>
                                                  </div>
                                                  {/* <div
                                                    className="flex items-center justify-center w-8 h-[40px] cursor-pointer text-danger"
                                                    onClick={() =>
                                                      arrayHelpers.remove(index)
                                                    }
                                                  >
                                                    <svg
                                                      xmlns="http://www.w3.org/2000/svg"
                                                      fill="none"
                                                      viewBox="0 0 24 24"
                                                      strokeWidth={1.5}
                                                      stroke="currentColor"
                                                      className="w-5"
                                                    >
                                                      <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                      />
                                                    </svg>
                                                  </div> */}
                                                </div>
                                              </div>
                                            ),
                                          )}
                                        </div>
                                      </div>
                                    )}
                                </>
                              )}
                            />
                          </>
                        )}
                      </Modal.Body>
                      <Modal.Footer>
                        <button
                          type="button"
                          className="mr-2 btn btn-sm btn-secondary"
                          onClick={onHide}
                        >
                          Hủy
                        </button>
                        {(!values.Services || values.Services.length === 0) &&
                        (!values.WantedToBuy ||
                          values.WantedToBuy.length === 0) ? (
                          <button
                            className="btn btn-primary"
                            type="button"
                            onClick={() => {
                              submitForm();
                            }}
                          >
                            Xác nhận khách đến
                          </button>
                        ) : (
                          <>
                            <button
                              className="btn btn-primary !flex items-center justify-center gap-2"
                              type="button"
                              onClick={() => {
                                submitForm();
                              }}
                              disabled={
                                ((!values.Services ||
                                  values.Services.length === 0) &&
                                  (!values.WantedToBuy ||
                                    values.WantedToBuy.length === 0)) ||
                                isCheckIn
                              }
                            >
                              {isCheckIn && (
                                <div role="status">
                                  <svg
                                    aria-hidden="true"
                                    className="w-6 text-white animate-spin fill-gray-300"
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
                              Khách đến - Mua/tích thẻ
                            </button>
                            <button
                              className="ml-2 btn btn-primary !flex items-center justify-center gap-2"
                              type="button"
                              onClick={() => {
                                onCheckIn();
                              }}
                              disabled={
                                ((!values.Services ||
                                  values.Services.length === 0) &&
                                  (!values.WantedToBuy ||
                                    values.WantedToBuy.length === 0)) ||
                                isCheckIn
                              }
                            >
                              {isCheckIn && (
                                <div role="status">
                                  <svg
                                    aria-hidden="true"
                                    className="w-6 text-white animate-spin fill-gray-300"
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
                              Khách đến
                            </button>

                            {/* <Dropdown>
                              <Dropdown.Toggle
                                disabled={
                                  ((!values.Services ||
                                    values.Services.length === 0) &&
                                    (!values.WantedToBuy ||
                                      values.WantedToBuy.length === 0)) ||
                                  isCheckIn
                                }
                                className={`btn btn-primary hide-icon-after text-truncate !flex items-center gap-2`}
                              >
                                {isCheckIn && (
                                  <div role="status">
                                    <svg
                                      aria-hidden="true"
                                      className="w-6 text-white animate-spin fill-gray-300"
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
                                Khách đến - Mua/tích thẻ
                              </Dropdown.Toggle>

                              <Dropdown.Menu
                                className="w-[180px]"
                                variant="dark"
                              >
                                <Dropdown.Item
                                  as="button"
                                  type="button"
                                  onClick={() => {
                                    onCheckIn();
                                  }}
                                >
                                  Khách đến
                                </Dropdown.Item>
                                <Dropdown.Item
                                  as="button"
                                  type="button"
                                  onClick={() => {
                                    submitForm();
                                  }}
                                >
                                  Khách đến - Mua sp/dv
                                </Dropdown.Item>
                              </Dropdown.Menu>
                            </Dropdown> */}
                          </>
                        )}
                      </Modal.Footer>
                    </Form>
                  );
                }}
              </Formik>
            </Modal>,
            document.body,
          )}
      </>
    );
  },
);

PickerConfirmCheckin.displayName = "PickerConfirmCheckin";

export default PickerConfirmCheckin;
