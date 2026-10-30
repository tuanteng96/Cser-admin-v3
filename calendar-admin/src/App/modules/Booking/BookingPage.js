import React, { useEffect, useState } from "react";
import { FieldArray, Form, Formik } from "formik";
import * as Yup from "yup";
import Select, { components } from "react-select";
import { AsyncPaginate } from "react-select-async-paginate";
import CalendarCrud from "../Calendar/_redux/CalendarCrud";
import { useSelector } from "react-redux";
import DatePicker from "react-datepicker";
import moment from "moment";
import "moment/locale/vi";
import SelectStocks from "../../../components/Select/SelectStocks/SelectStocks";
import SelectStaffsService from "../../../components/Select/SelectStaffsService/SelectStaffsService";
import { Dropdown } from "react-bootstrap";
import "../../../_assets/sass/pages/_booking.scss";
import SelectServiceBed from "../../../components/Select/SelectServiceBed/SelectServiceBed";
import clsx from "clsx";
import { useRoles } from "../../../hooks/useRoles";
import { ServiceOptionColor } from "../../../components/ModalCalendar/ServiceOptionColor";
import ArrayHelpers from "../../../helpers/ArrayHelpers";
import { isEqual, omit } from "lodash";

moment.locale("vi");

const StatusArr = [
  {
    value: "XAC_NHAN",
    label: "Đã xác nhận",
    color: "#3699FF",
  },
  {
    value: "KHACH_DEN",
    label: "Khách có đến",
    color: "#1bc5bd",
  },
  {
    value: "KHACH_KHONG_DEN",
    label: "Khách không đến",
    color: "#F64E60",
  },
  {
    value: "TU_CHOI",
    label: "Khách hủy lịch",
    color: "#F64E60",
  },
];

const CustomOptionStaff = ({ children, ...props }) => {
  const { Thumbnail, label } = props.data;
  return (
    <components.Option {...props}>
      <div className="d-flex align-items-center">
        <div className="mr-3 overflow-hidden w-20px h-20px rounded-circle d-flex align-items-center justify-content-center">
          <img className="w-100" src={Thumbnail} alt={label} />
        </div>
        {children}
      </div>
    </components.Option>
  );
};

const initialDefault = {
  MemberID: null,
  RootIdS: "",
  BookDate: new Date(),
  Desc: "",
  StockID: 0,
  UserServiceIDs: "",
  AtHome: false,
  TagSetting: "",
  AmountPeople: {
    label: "1 khách",
    value: 1,
  },
  TreatmentJson: "",
  MultipleMembers: [
    {
      Index: 0,
      RootIdS: null,
      UserServiceIDs: null,
      Room: null,
    },
  ],
};

function BookingPage() {
  const [initialValues, setInitialValues] = useState(initialDefault);
  const [btnLoading, setBtnLoading] = useState({
    isBtnBooking: false,
    isBtnDelete: false,
  });
  const { AuthCrStockID, Book, BookMember, TimeOpen, TimeClose } = useSelector(
    ({ Auth, Booking, JsonConfig }) => ({
      AuthCrStockID: Auth.CrStockID,
      Book: Booking.Book, 
      BookMember: Booking.Member,
      TimeOpen: JsonConfig?.APP?.Working?.TimeOpen || "00:00:00",
      TimeClose: JsonConfig?.APP?.Working?.TimeClose || "23:59:00",
    }),
  );

  let isMultipleMembers =
    window?.top?.GlobalConfig?.Admin?.isMultipleMembersBook;

  const { adminTools_byStock, pos_mng } = useRoles([
    "adminTools_byStock",
    "pos_mng",
  ]);

  useEffect(() => {
    if (Book?.ID > 0) {
      let newDesc = Book.Desc;
      let AmountPeople = {
        label: "1 khách",
        value: 1,
      };
      let TagSetting = [];
      let descSplit = newDesc.split("\n");
      for (let i of descSplit) {
        if (i.includes("Số lượng khách:")) {
          let SL = Number(i.match(/\d+/)[0]);
          AmountPeople = {
            label: SL + " khách",
            value: SL,
          };
        }
        if (i.includes("Tags:")) {
          let newTagSetting = i.replaceAll("Tags:", "");
          TagSetting = newTagSetting
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
            .map((x) => ({ label: x, value: x }));
        }
        if (i.includes("Ghi chú:")) {
          newDesc = i.replaceAll("Ghi chú: ", "");
        }
      }

      let UserServices = [];

      if (
        window?.top?.Info?.AllGroups &&
        window?.top?.Info?.AllGroups.length > 0
      ) {
        if (Book.UserServiceIDs) {
          let UserServiceIDsSplit = Book.UserServiceIDs.split(",").map((x) =>
            Number(x),
          );

          UserServices = window?.top?.Info?.AllGroups.flatMap((g) =>
            Array.isArray(g.Users) ? g.Users : [],
          ) // gom tất cả user
            .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
            .reduce((acc, user) => {
              // loại trừ trùng ID
              if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
              return acc;
            }, []);
        }
      }

      setInitialValues((prevState) => ({
        ...prevState,
        ID: Book.ID,
        MemberID: {
          label: Book.Member.FullName,
          value: Book.Member.ID,
          suffix: Book.Member.MobilePhone,
        },
        RootIdS:
          Book.Roots && Book.Roots.length > 0
            ? Book.Roots.map((item) => ({
                ...item,
                value: item.ID,
                label: item.Title,
              }))
            : null,
        Status: Book.Status,
        BookDate: Book.BookDate,
        StockID: Book.StockID,
        Desc: newDesc.replaceAll("</br>", "\n"),
        UserServiceIDs: UserServices
          ? UserServices.map((item) => ({
              ...item,
              value: item.ID,
              label: item.FullName,
            }))
          : [],
        AtHome: Book.AtHome,
        AmountPeople,
        TagSetting,
        TreatmentJson: Book?.TreatmentJson
          ? JSON.parse(Book?.TreatmentJson)
          : "",
        History: Book?.HistoryJSON ? JSON.parse(Book?.HistoryJSON) : "",
        MultipleMembers: Book?.InfoMore?.Clients || [
          {
            Index: 0,
            RootIdS: "",
            UserServiceIDs: "",
            Room: null,
          },
        ],
      }));
    } else {
      setInitialValues((prevState) => ({
        ...prevState,
        StockID: AuthCrStockID,
        MemberID: {
          value: BookMember.ID,
          label: BookMember.FullName,
          suffix: BookMember.MobilePhone,
        },
        Status: "XAC_NHAN",
      }));
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Book, BookMember, AuthCrStockID]);

  const loadOptionsServices = async (inputValue, stockID, MemberID) => {
    const filters = {
      Key: inputValue,
      StockID: stockID,
      MemberID: MemberID?.value || "",
    };
    const { lst } = await CalendarCrud.getRootServices(filters);
    const dataResult = lst.map((item) => ({
      ...item,
      value: item.ID,
      label: item?.IsRootPublic ? item.Title : `${item.Title} (Ẩn)`,
    }));
    return {
      options: dataResult,
      hasMore: false,
    };
  };

  const onSubmitBooking = async (v) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnBooking: true,
    }));

    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers
        ? v?.MultipleMembers.filter((x) => x.RootIdS)
        : [],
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

    let objBooking = {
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
      objBooking.InfoMore["Roots"] = RootIdS.map((x) => ({
        ID: x.value,
        Title: x.label,
      }));
      objBooking.UserServiceIDs =
        UserServiceIDs && UserServiceIDs.length > 0
          ? UserServiceIDs.map((item) => item.value).toString()
          : "";
    }

    let newItemHistory = ArrayHelpers.transformHistory({
      CreateDate: moment().format("HH:mm DD-MM-YYYY"),
      Staff: {
        ID: window?.top?.Info?.User?.ID,
        FullName: window?.top?.Info?.User?.FullName,
      },
      Booking: {
        ...objBooking,
        Members: values.MemberID,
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

    try {
      await CalendarCrud.postBooking(dataPost);

      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
      window.top?.bodyEvent &&
        window.top?.bodyEvent("ui_changed", {
          name: "s_dat_lich",
          mid: values.MemberID.value,
        });
      window.top.toastr.success(
        values?.ID ? "Cập nhật thành công." : "Đặt lịch thành công.",
        "",
        { timeOut: 2000 },
      );
      window?.top?.MemberBookInfo && window.top.MemberBookInfo.callback();
      window?.top?.OnMemberBook &&
        window?.top?.OnMemberBook({
          Member: values.MemberID,
          booking: dataPost.booking[0],
          action: "ADD_EDIT",
        });
    } catch (error) {
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onFinish = async (v) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnBooking: true,
    }));

    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers
        ? v?.MultipleMembers.filter((x) => x.RootIdS)
        : [],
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

    let objBooking = {
      ...values,
      InfoMore: {
        Member: {
          ID: values?.MemberID?.value || "",
          FullName: values?.MemberID?.label || "",
          MobilePhone: values?.MemberID?.suffix,
        },
        Roots:
          values.RootIdS && values.RootIdS.length > 0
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

      objBooking.InfoMore["Roots"] = RootIdS.map((x) => ({
        ID: x.value,
        Title: x.label,
      }));
      objBooking["InfoMore"]["Clients"] = Clients;

      delete objBooking.MultipleMembers;
    }

    let History = {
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
                ...objBooking,
                Members: values.MemberID,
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
                ...objBooking,
                Members: values.MemberID,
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
            }),
          ],
    };

    objBooking.History = History;

    const dataPost = {
      booking: [objBooking],
    };

    var bodyFormCheckIn = new FormData();
    bodyFormCheckIn.append("cmd", "checkin");
    bodyFormCheckIn.append("mid", values.MemberID.value);
    bodyFormCheckIn.append("desc", "");

    try {
      await CalendarCrud.postBooking(dataPost);

      await CalendarCrud.checkinMember(bodyFormCheckIn);

      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
      window.top?.bodyEvent &&
        window.top?.bodyEvent("ui_changed", {
          name: "s_dat_lich",
          mid: values.MemberID.value,
        });
      window.top.toastr.success(
        values?.ID ? "Cập nhật thành công." : "Đặt lịch thành công.",
        "",
        { timeOut: 2000 },
      );
      window?.top?.MemberBookInfo && window.top.MemberBookInfo.callback();
      window?.top?.OnMemberBook &&
        window?.top?.OnMemberBook({
          Member: values.MemberID,
          booking: dataPost.booking[0],
          action: "ADD_EDIT",
        });
    } catch (error) {
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onDelete = async (v) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnDelete: true,
    }));
    let values = { ...v };
    let objBooking = {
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
    };

    let History = {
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
                ...objBooking,
                Members: values.MemberID,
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
                ...objBooking,
                Members: values.MemberID,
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
            }),
          ],
    };

    objBooking.History = History;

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
      objBooking.InfoMore["Roots"] = RootIdS.map((x) => ({
        ID: x.value,
        Title: x.label,
      }));
    }

    const dataPost = {
      booking: [objBooking],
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
      await CalendarCrud.postBooking(dataPost);
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnDelete: false,
      }));
      window.top?.bodyEvent &&
        window.top?.bodyEvent("ui_changed", {
          name: "s_huy_lich",
          mid: values.MemberID.value,
        });
      window.top.toastr.success("Hủy lịch thành công.", "", { timeOut: 2000 });
      window?.top?.MemberBookInfo && window.top.MemberBookInfo.callback();
      window?.top?.OnMemberBook &&
        window?.top?.OnMemberBook({
          Member: values.MemberID,
          booking: dataPost.booking[0],
          action: "DELETE",
        });
    } catch (error) {
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnDelete: false,
      }));
    }
  };

  const CalendarSchema = Yup.object().shape({
    BookDate: Yup.string().required("Vui lòng chọn ngày đặt lịch."),
    MemberID: Yup.object()
      .nullable()
      .required("Vui lòng chọn khách hàng"),
    // RootIdS: Yup.array()
    //   .required("Vui lòng chọn dịch vụ.")
    //   .nullable(),
    // UserServiceIDs: Yup.array()
    //   .required("Vui lòng chọn nhân viên.")
    //   .nullable(),
    StockID: Yup.string().required("Vui lòng chọn cơ sở."),
    TagSetting: Yup.mixed().when([], {
      is: () => window?.top?.GlobalConfig?.Admin?.dat_lich_tag === true,
      then: (schema) => schema.required("Vui lòng chọn Tag"),
      otherwise: (schema) => schema.notRequired(),
    }),
  });

  const loadOptionsTags = async (inputValue) => {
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
    return {
      options: rs?.Tags
        ? rs?.Tags.split(",")
            .map((x) => ({
              label: x,
              value: x,
            }))
            .filter((option) =>
              option.label.toLowerCase().includes(inputValue.toLowerCase()),
            )
        : [],
      hasMore: false,
    };
  };

  // const SettingCalendar = useQuery({
  //   queryKey: ["SettingCalendar"],
  //   queryFn: async () => {
  //     let { data } = await CalendarCrud.getConfigName(`ArticleRel`);
  //     let rs = {
  //       Tags: "",
  //       OriginalServices: [],
  //     };
  //     if (data && data.length > 0) {
  //       const result = JSON.parse(data[0].Value);
  //       if (result) {
  //         rs = result;
  //       }
  //     }
  //     return rs;
  //   },
  //   initialData: {
  //     Tags: "",
  //     OriginalServices: [],
  //   },
  // });

  return (
    <div className="booking">
      <Formik
        initialValues={initialValues}
        validationSchema={CalendarSchema}
        onSubmit={onSubmitBooking}
        enableReinitialize
      >
        {(formikProps) => {
          const {
            errors,
            touched,
            values,
            handleChange,
            handleBlur,
            setFieldValue,
          } = formikProps;

          return (
            <Form className="h-100 d-flex flex-column">
              <div className="overflow-auto grow">
                {values.ID && (
                  <div className="px-6 pt-3 pb-4 m-0 form-group form-group-ezs border-bottom">
                    <label className="mb-1">Trạng thái</label>
                    <Select
                      className={`select-control ${
                        errors.Status && touched.Status
                          ? "is-invalid solid-invalid"
                          : ""
                      }`}
                      classNamePrefix="select"
                      isLoading={false}
                      isClearable={false}
                      isSearchable={false}
                      //menuIsOpen={true}
                      name="Status"
                      value={StatusArr.map((x) => {
                        let obj = { ...x };
                        if (
                          values.Desc &&
                          values.Desc.toUpperCase().indexOf(
                            "TỰ ĐỘNG ĐẶT LỊCH",
                          ) > -1
                        ) {
                          if (obj.value === "XAC_NHAN") {
                            obj.label = "Đặt lịch dự kiến";
                          }
                        }
                        return obj;
                      }).filter((item) => item.value === values.Status)}
                      onChange={(option) =>
                        setFieldValue("Status", option ? option.value : "")
                      }
                      onBlur={handleBlur}
                      options={StatusArr.map((x) => {
                        let obj = { ...x };
                        if (
                          values.Desc &&
                          values.Desc.toUpperCase().indexOf(
                            "TỰ ĐỘNG ĐẶT LỊCH",
                          ) > -1
                        ) {
                          if (obj.value === "XAC_NHAN") {
                            obj.label = "Đặt lịch dự kiến";
                          }
                        }
                        return obj;
                      })}
                      placeholder="Chọn trạng thái"
                      menuPosition="fixed"
                    />
                  </div>
                )}

                <div className="px-6 pt-3 form-group form-group-ezs">
                  <label className="mb-1 d-flex justify-content-between">
                    Thời gian / Cơ sở
                  </label>
                  <DatePicker
                    minDate={adminTools_byStock?.hasRight ? null : new Date()}
                    minTime={
                      new Date(
                        new Date().setHours(
                          moment(TimeOpen, "HH:mm:ss").format("HH"),
                          moment(TimeOpen, "HH:mm:ss").format("mm"),
                          0,
                          0,
                        ),
                      )
                    }
                    maxTime={
                      new Date(
                        new Date().setHours(
                          moment(TimeClose, "HH:mm:ss").format("HH"),
                          moment(TimeClose, "HH:mm:ss").format("mm"),
                          0,
                          0,
                        ),
                      )
                    }
                    name="BookDate"
                    selected={values.BookDate ? new Date(values.BookDate) : ""}
                    onChange={(date) => setFieldValue("BookDate", date)}
                    onBlur={handleBlur}
                    className={`form-control ${
                      errors.BookDate && touched.BookDate
                        ? "is-invalid solid-invalid"
                        : ""
                    }`}
                    shouldCloseOnSelect={false}
                    dateFormat="dd/MM/yyyy h:mm aa"
                    placeholderText="Chọn thời gian"
                    timeInputLabel="Thời gian"
                    showTimeSelect
                    timeIntervals={15}
                  />
                  <SelectStocks
                    isDisabled={
                      Book?.ID &&
                      !pos_mng?.StockRoles?.some((x) => x.ID === Book.StockID)
                    }
                    StockRoles={pos_mng?.StockRoles || []}
                    className={`select-control mt-2 ${
                      errors.StockID && touched.StockID
                        ? "is-invalid solid-invalid"
                        : ""
                    }`}
                    classNamePrefix="select"
                    value={values.StockID}
                    isSearchable
                    name="StockID"
                    placeholder="Chọn cơ sở"
                    onChange={(option) => {
                      setFieldValue("StockID", option ? option.value : "");
                    }}
                    menuPosition="fixed"
                    onBlur={handleBlur}
                  />
                </div>
                {!isMultipleMembers && (
                  <div className="px-6 pt-3 form-group form-group-ezs border-top">
                    <label className="mb-1">Dịch vụ</label>
                    <AsyncPaginate
                      key={`${
                        values.MemberID && values.MemberID.value
                          ? values.MemberID.value
                          : "No-Member"
                      }-${values.StockID}`}
                      menuPosition="fixed"
                      isMulti
                      className={`select-control ${
                        errors.RootIdS && touched.RootIdS
                          ? "is-invalid solid-invalid"
                          : ""
                      }`}
                      classNamePrefix="select"
                      isLoading={false}
                      isDisabled={false}
                      isClearable
                      isSearchable
                      value={values.RootIdS}
                      onChange={(option) => setFieldValue("RootIdS", option)}
                      name="RootIdS"
                      placeholder="Chọn dịch vụ"
                      cacheOptions
                      loadOptions={(v) =>
                        loadOptionsServices(v, values.StockID, values.MemberID)
                      }
                      //defaultOptions
                      noOptionsMessage={({ inputValue }) =>
                        !inputValue
                          ? "Không có dịch vụ"
                          : "Không tìm thấy dịch vụ"
                      }
                      components={{ Option: ServiceOptionColor }}
                    />
                    {window?.top?.GlobalConfig?.APP?.Booking?.AtHome && (
                      <div className="mt-3 d-flex align-items-center justify-content-between">
                        <label className="mr-3">Sử dụng dịch vụ tại nhà</label>
                        <span className="switch switch-sm switch-icon">
                          <label>
                            <input
                              type="checkbox"
                              name="AtHome"
                              onChange={(evt) =>
                                setFieldValue("AtHome", evt.target.checked)
                              }
                              onBlur={handleBlur}
                              checked={values.AtHome}
                            />
                            <span />
                          </label>
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {isMultipleMembers && (
                  <div className="px-6 py-4 border-top">
                    <FieldArray
                      name="MultipleMembers"
                      render={(arrayHelpers) => (
                        <div>
                          {values.MultipleMembers &&
                            values.MultipleMembers.length > 0 && (
                              <div className="mb-3">
                                {values.MultipleMembers.map((item, index) => (
                                  <div
                                    className="flex flex-col gap-2 border-b pb-4 mb-3 last:!pb-0 last:!mb-0 last:!border-0"
                                    key={index}
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex gap-2">
                                        <div className="text-[#0d9488] bg-[#f0fdfa] text-[12px] font-semibold px-2 rounded py-px">
                                          Khách hàng {item.Index + 1}
                                        </div>
                                        <div
                                          className="w-[22px] h-[22px] flex items-center justify-center bg-[#E1F0FF] text-primary rounded-full cursor-pointer"
                                          onClick={() => {
                                            arrayHelpers.insert(index + 1, {
                                              Index: item.Index,
                                              UserServiceIDs: null,
                                              RootIdS: null,
                                              Room: item.Room,
                                            });
                                          }}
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
                                        </div>
                                      </div>
                                      <div
                                        className="cursor-pointer"
                                        onClick={() => {
                                          const removedIndex =
                                            item?.Index ?? index;
                                          const nextMembers = values.MultipleMembers.filter(
                                            (_, memberIndex) =>
                                              memberIndex !== index,
                                          ).map((member) => ({
                                            ...member,
                                            Index:
                                              (member?.Index ?? 0) >
                                              removedIndex
                                                ? member.Index - 1
                                                : member.Index,
                                          }));

                                          setFieldValue(
                                            "MultipleMembers",
                                            nextMembers,
                                          );
                                        }}
                                      >
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          fill="none"
                                          viewBox="0 0 24 24"
                                          strokeWidth={2}
                                          stroke="currentColor"
                                          className="w-[18px] text-danger"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                          />
                                        </svg>
                                      </div>
                                    </div>
                                    <AsyncPaginate
                                      key={`${
                                        values.MemberID && values.MemberID.value
                                          ? values.MemberID.value
                                          : "No-Member"
                                      }-${values.StockID}`}
                                      menuPosition="fixed"
                                      //isMulti
                                      className={`select-control`}
                                      classNamePrefix="select"
                                      isLoading={false}
                                      isDisabled={false}
                                      isClearable
                                      isSearchable
                                      debounceTimeout={500}
                                      value={item.RootIdS}
                                      onChange={(option) =>
                                        setFieldValue(
                                          `MultipleMembers[${index}].RootIdS`,
                                          option,
                                        )
                                      }
                                      name="MultipleMembers.RootIdS"
                                      placeholder="Chọn dịch vụ"
                                      cacheOptions
                                      loadOptions={(v) =>
                                        loadOptionsServices(
                                          v,
                                          values.StockID,
                                          values.MemberID,
                                        )
                                      }
                                      noOptionsMessage={({ inputValue }) =>
                                        !inputValue
                                          ? "Không có dịch vụ"
                                          : "Không tìm thấy dịch vụ"
                                      }
                                      components={{
                                        Option: ServiceOptionColor,
                                      }}
                                    />
                                    <SelectStaffsService
                                      MemberID={values.MemberID?.value || ""}
                                      className={`select-control ${
                                        errors.UserServiceIDs &&
                                        touched.UserServiceIDs
                                          ? "is-invalid solid-invalid"
                                          : ""
                                      }`}
                                      classNamePrefix="select"
                                      isLoading={false}
                                      isDisabled={false}
                                      isClearable
                                      isSearchable
                                      isMulti
                                      menuPosition="fixed"
                                      name="MultipleMembers.UserServiceIDs"
                                      value={item.UserServiceIDs}
                                      onChange={(option) =>
                                        setFieldValue(
                                          `MultipleMembers[${index}].UserServiceIDs`,
                                          option,
                                        )
                                      }
                                      placeholder="Chọn nhân viên"
                                      components={{
                                        Option: CustomOptionStaff,
                                      }}
                                      noOptionsMessage={({ inputValue }) =>
                                        !inputValue
                                          ? "Không có nhân viên"
                                          : "Không tìm thấy nhân viên"
                                      }
                                    />
                                    <SelectServiceBed
                                      StockID={values.StockID}
                                      className={`select-control`}
                                      classNamePrefix="select"
                                      isClearable
                                      isSearchable
                                      noOptionsMessage={({ inputValue }) =>
                                        !inputValue
                                          ? "Không có giường"
                                          : "Không tìm thấy giường"
                                      }
                                      value={item.Room}
                                      onChange={(option) =>
                                        setFieldValue(
                                          `MultipleMembers[${index}].Room`,
                                          option,
                                        )
                                      }
                                      placeholder="Chọn giường"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}

                          <div>
                            <button
                              className="px-2.5 py-2 text-[#64748b] rounded w-full uppercase font-semibold text-[12px] flex items-center justify-center gap-1"
                              style={{
                                border: "1px dashed #e2e8f0",
                                background: "rgb(248 250 252 / 20%)",
                              }}
                              type="button"
                              onClick={() => {
                                const nextIndex =
                                  values.MultipleMembers.reduce(
                                    (maxIndex, item) =>
                                      Math.max(maxIndex, item?.Index ?? -1),
                                    -1,
                                  ) + 1;

                                arrayHelpers.push({
                                  Index: nextIndex,
                                  UserServiceIDs: null,
                                  RootIdS: null,
                                  Room: null,
                                });
                              }}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth="1.5"
                                stroke="currentColor"
                                className="w-4"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M12 4.5v15m7.5-7.5h-15"
                                />
                              </svg>
                              Thêm khách hàng
                            </button>
                          </div>
                        </div>
                      )}
                    />
                  </div>
                )}

                <div className="px-6 pt-3 form-group form-group-ezs border-top">
                  {!isMultipleMembers && (
                    <>
                      <label className="mb-1">Nhân viên thực hiện</label>
                      <SelectStaffsService
                        className={`select-control ${
                          errors.UserServiceIDs && touched.UserServiceIDs
                            ? "is-invalid solid-invalid"
                            : ""
                        }`}
                        classNamePrefix="select"
                        isLoading={false}
                        isDisabled={false}
                        isClearable
                        isSearchable
                        isMulti
                        menuPosition="fixed"
                        name="UserServiceIDs"
                        value={values.UserServiceIDs}
                        onChange={(option) =>
                          setFieldValue("UserServiceIDs", option)
                        }
                        placeholder="Chọn nhân viên"
                        components={{
                          Option: CustomOptionStaff,
                        }}
                        noOptionsMessage={({ inputValue }) =>
                          !inputValue
                            ? "Không có nhân viên"
                            : "Không tìm thấy nhân viên"
                        }
                      />
                      <SelectServiceBed
                        StockID={values.StockID}
                        classWrap="mt-2"
                        className={`select-control ${
                          errors.TreatmentJson && touched.TreatmentJson
                            ? "is-invalid solid-invalid"
                            : ""
                        }`}
                        classNamePrefix="select"
                        isClearable
                        isSearchable
                        noOptionsMessage={({ inputValue }) =>
                          !inputValue
                            ? "Không có giường"
                            : "Không tìm thấy giường"
                        }
                        value={values.TreatmentJson}
                        onChange={(option) =>
                          setFieldValue("TreatmentJson", option)
                        }
                        placeholder="Chọn giường"
                      />
                      {window?.top?.GlobalConfig?.APP?.SL_khach && (
                        <Select
                          isClearable
                          classNamePrefix="select"
                          className="mt-2 select-control"
                          options={Array(10)
                            .fill()
                            .map((_, x) => ({
                              label: x + 1 + " khách",
                              value: x + 1,
                            }))}
                          placeholder="Chọn số khách"
                          value={values.AmountPeople}
                          onChange={(value) =>
                            setFieldValue("AmountPeople", value)
                          }
                          blurInputOnSelect={true}
                          noOptionsMessage={() => "Không có dữ liệu."}
                          menuPortalTarget={document.body}
                          menuPosition="fixed"
                          styles={{
                            menuPortal: (base) => ({
                              ...base,
                              zIndex: 9999,
                            }),
                          }}
                        />
                      )}
                    </>
                  )}
                  <AsyncPaginate
                    debounceTimeout={500}
                    isMulti
                    isClearable
                    classNamePrefix="select"
                    className={clsx(
                      "mt-2 select-control",
                      errors.TagSetting &&
                        touched.TagSetting &&
                        "is-invalid solid-invalid",
                    )}
                    cacheOptions
                    loadOptions={loadOptionsTags}
                    placeholder="Chọn tags"
                    value={values.TagSetting}
                    onChange={(value) => setFieldValue("TagSetting", value)}
                    blurInputOnSelect={true}
                    noOptionsMessage={() => "Không có dữ liệu."}
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                    styles={{
                      menuPortal: (base) => ({
                        ...base,
                        zIndex: 9999,
                      }),
                    }}
                  />
                  <textarea
                    name="Desc"
                    value={values.Desc}
                    className="mt-2 form-control"
                    rows="5"
                    placeholder="Nhập ghi chú"
                    onChange={handleChange}
                    onBlur={handleBlur}
                  ></textarea>
                </div>
              </div>
              {initialValues?.Status !== "CHUA_XAC_NHAN" && (
                <div className="px-6 py-5 border-top booking-footer">
                  <div className="flex-1 w-100">
                    {!values?.ID && (
                      <div className="d-flex w-100">
                        <button
                          type="button"
                          className="mr-2 btn btn-sm btn-secondary"
                          onClick={() =>
                            window?.top?.MemberBookInfo &&
                            window?.top?.MemberBookInfo?.callback()
                          }
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className={`btn btn-sm btn-primary flex-1 ${
                            btnLoading.isBtnBooking
                              ? "spinner spinner-white spinner-right"
                              : ""
                          } w-auto my-0 mr-0 h-auto`}
                          disabled={btnLoading.isBtnBooking}
                        >
                          Đặt lịch ngay
                        </button>
                      </div>
                    )}
                    {values?.ID && (
                      <div className="w-100 d-flex">
                        {initialValues.Status === "CHUA_XAC_NHAN" ? (
                          <>
                            <button
                              type="submit"
                              className={`btn btn-sm btn-primary mr-2 flex-1 ${
                                btnLoading.isBtnBooking
                                  ? "spinner spinner-white spinner-right"
                                  : ""
                              } w-auto my-0 mr-0 h-auto`}
                              disabled={btnLoading.isBtnBooking}
                              onClick={() => {
                                setFieldValue(
                                  "Status",
                                  "XAC_NHAN",
                                  formikProps.submitForm(),
                                ); //submitForm()
                              }}
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm btn-danger ${
                                btnLoading.isBtnDelete
                                  ? "spinner spinner-white spinner-right"
                                  : ""
                              } w-auto my-0 mr-0 h-auto`}
                              disabled={btnLoading.isBtnDelete}
                              onClick={() => onDelete(values)}
                            >
                              Hủy lịch
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="submit"
                              className={`btn btn-sm btn-success text-truncate flex-1 ${
                                btnLoading.isBtnBooking &&
                                values.Status !== "KHACH_KHONG_DEN" &&
                                values.Status !== "TU_CHOI" &&
                                values.Status !== "KHACH_DEN"
                                  ? "spinner spinner-white spinner-right"
                                  : ""
                              } w-auto my-0 mr-0 h-auto`}
                              disabled={
                                btnLoading.isBtnBooking &&
                                values.Status !== "KHACH_KHONG_DEN" &&
                                values.Status !== "TU_CHOI" &&
                                values.Status !== "KHACH_DEN"
                              }
                            >
                              Cập nhật
                            </button>
                            {initialValues.Status !== "KHACH_DEN" && (
                              <>
                                <Dropdown>
                                  <Dropdown.Toggle
                                    className={`btn btn-danger hide-icon-after text-truncate ml-2 ${((btnLoading.isBtnBooking &&
                                      values.Status === "KHACH_KHONG_DEN") ||
                                      btnLoading.isBtnDelete) &&
                                      "spinner spinner-white spinner-right"}`}
                                    disabled={
                                      (btnLoading.isBtnBooking &&
                                        values.Status === "KHACH_KHONG_DEN") ||
                                      btnLoading.isBtnDelete
                                    }
                                  >
                                    Hủy
                                    <i
                                      className="ml-1 fa-sharp fa-light fa-angle-down"
                                      style={{ fontSize: "14px" }}
                                    ></i>
                                    {((btnLoading.isBtnBooking &&
                                      values.Status === "KHACH_KHONG_DEN") ||
                                      btnLoading.isBtnDelete) && (
                                      <div
                                        className="spinner-border"
                                        role="status"
                                      ></div>
                                    )}
                                  </Dropdown.Toggle>

                                  <Dropdown.Menu
                                    className="w-100"
                                    variant="dark"
                                  >
                                    <Dropdown.Item
                                      href="#"
                                      onClick={() => {
                                        setFieldValue(
                                          "Status",
                                          "KHACH_KHONG_DEN",
                                          formikProps.submitForm(),
                                        );
                                      }}
                                    >
                                      Khách không đến
                                    </Dropdown.Item>
                                    <Dropdown.Item
                                      className="text-danger"
                                      href="#"
                                      onClick={() => onDelete(values)}
                                    >
                                      Khách huỷ lịch
                                    </Dropdown.Item>
                                  </Dropdown.Menu>
                                </Dropdown>
                                <button
                                  type="button"
                                  className={`btn btn-sm btn-primary ml-2 flex-1 text-truncate ${
                                    btnLoading.isBtnBooking &&
                                    values.Status === "KHACH_DEN"
                                      ? "spinner spinner-white spinner-right"
                                      : ""
                                  } w-auto my-0 mr-0 h-auto`}
                                  disabled={
                                    btnLoading.isBtnBooking &&
                                    values.Status === "KHACH_DEN"
                                  }
                                  onClick={() =>
                                    setFieldValue(
                                      "Status",
                                      "KHACH_DEN",
                                      onFinish(values),
                                    )
                                  }
                                >
                                  {Book.ID && Book.AtHome
                                    ? "Hoàn thành"
                                    : "Khách đến"}
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {/* {renderFooterModal(initialValues.Status, formikProps)}
                {values.ID && (
                  <button
                    type="button"
                    className={`btn btn-sm btn-danger mr-2 ${
                      btnLoading.isBtnDelete
                        ? "spinner spinner-white spinner-right"
                        : ""
                    } w-auto my-0 mr-0 h-auto`}
                    disabled={btnLoading.isBtnDelete}
                    onClick={() => onDelete(values)}
                  >
                    Hủy lịch
                  </button>
                )} */}
                </div>
              )}
            </Form>
          );
        }}
      </Formik>
    </div>
  );
}
export default BookingPage;
