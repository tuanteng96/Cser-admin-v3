import { Fragment, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { components } from "react-select";
import Creatable from "react-select/creatable";
import { Dropdown, Modal } from "react-bootstrap";
import DatePicker from "react-datepicker";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { useSelector } from "react-redux";
import moment from "moment";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import { toUrlServer } from "../../helpers/AssetsHelpers";
import ModalCreateMember from "../ModalCreateMember/ModalCreateMember";
import SelectStocks from "../Select/SelectStocks/SelectStocks";
import { toast } from "react-toastify";
import { NumericFormat } from "react-number-format";
import clsx from "clsx";
import SelectServiceBed from "../Select/SelectServiceBed/SelectServiceBed";
import { useMutation, useQuery } from "react-query";
import { withAsyncPaginate } from "react-select-async-paginate";
import { useRoles } from "../../hooks/useRoles";
import { useRef } from "react";
import "./ModalCalendar.css";

moment.locale("vi");

ModalCalendarKaraoke.propTypes = {
  show: PropTypes.bool,
  onHide: PropTypes.func,
  onSubmit: PropTypes.func,
};
ModalCalendarKaraoke.defaultProps = {
  show: false,
  onHide: null,
  onSubmit: null,
};

const WALKIN_OPTION = {
  value: "__WALKIN__",
  label: "Khách vãng lai",
  __type: "walkin",
};

const CreatableAsyncPaginate = withAsyncPaginate(Creatable);

function getUniqueListBy(arr, key) {
  return [...new Map(arr.map((item) => [item[key], item])).values()];
}

const CustomOptionMember = ({ children, ...props }) => {
  const { Thumbnail, label, suffix } = props.data;
  return (
    <components.Option {...props}>
      <div className="d-flex align-items-center">
        {Thumbnail && (
          <div className="mr-3 overflow-hidden w-20px h-20px rounded-circle d-flex align-items-center justify-content-center">
            <img className="w-100" src={Thumbnail} alt={label} />
          </div>
        )}
        <div
          className={clsx(
            props.data.value === WALKIN_OPTION.value && "text-success",
          )}
        >
          {children}
          {label !== "Khách vãng lai" &&
            label !== "Đặt lịch cho khách vãng lai" &&
            suffix && (
              <>
                <span className="pl-[5px]">
                  - <span className="text-[13px]">{suffix}</span>
                </span>
              </>
            )}
        </div>
      </div>
    </components.Option>
  );
};

const MenuList = (props) => {
  const input = props.selectProps.inputValue?.trim();

  return (
    <components.MenuList {...props}>
      {props.children}

      {!input && (
        <div className="px-4 py-2 text-sm font-normal text-[#999]">
          Hoặc nhập tên, số điện thoại để tìm kiếm
        </div>
      )}
    </components.MenuList>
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
  AmountPeople: {
    label: "1 khách",
    value: 1,
  },
  TagSetting: "",
  FullName: "",
  Phone: "",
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

function ModalCalendarKaraoke({
  show,
  onHide,
  onSubmit,
  onFinish,
  btnLoading,
  initialValue,
  onDelete,
  isTelesales,
}) {
  let isMultipleMembers =
    window?.top?.GlobalConfig?.Admin?.isMultipleMembersBook;

  const { AuthCrStockID, TimeOpen, TimeClose } = useSelector(
    ({ Auth, JsonConfig }) => ({
      AuthStocks: Auth.Stocks.filter(
        (item) => item.ParentID !== 0,
      ).map((item) => ({ ...item, value: item.ID, label: item.Title })),
      AuthCrStockID: Auth.CrStockID,
      TimeOpen: JsonConfig?.APP?.Working?.TimeOpen || "00:00:00",
      TimeClose: JsonConfig?.APP?.Working?.TimeClose || "23:59:00",
    }),
  );
  const [initialValues, setInitialValues] = useState({
    ...initialDefault,
    StockID: initialValue.StockID,
  });
  const [isModalCreate, setIsModalCreate] = useState(false);
  const [initialCreate, setInitialCreate] = useState({
    FullName: "",
    Phone: "",
    PassersBy: false, // Khách vãng lai
  });

  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [isDebouncing, setIsDebouncing] = useState(false);
  const memberSelectRef = useRef(null);
  const finishOnSubmit = useRef(false);

  const {
    adminTools_byStock,
    pos_mng_pos_mng,
    co_ban_tele,
    nang_cao_tele,
  } = useRoles([
    "adminTools_byStock",
    "pos_mng_pos_mng",
    "co_ban_tele",
    "nang_cao_tele",
  ]);

  const {
    data: loadedBooking,
    isFetching: isFetchingBooking,
    isError: bookingLoadError,
    refetch: reloadBooking,
  } = useQuery({
    queryKey: ["BookID", initialValue?.ID, show],
    cacheTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      let { books } = await CalendarCrud.getBookID(initialValue?.ID);
      const booking = books && books.length > 0 ? books[0] : null;
      if (booking && String(booking.ID) !== String(initialValue?.ID)) {
        throw new Error("Booking trả về không khớp lịch đang mở.");
      }
      return booking;
    },
    onSuccess: (rs) => {
      if (rs) {
        let newDesc = rs.Desc || "";
        let AmountPeople = {
          label: "1 khách",
          value: 1,
        };
        let TagSetting = [];
        let descSplit = newDesc.split("\n");
        let UserServices = [];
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

        let UserName = "";

        if (
          window?.top?.Info?.AllGroups &&
          window?.top?.Info?.AllGroups.length > 0
        ) {
          let UserServiceIDsSplit = rs.UserServiceIDs
            ? rs.UserServiceIDs.split(",").map((x) => Number(x))
            : [];
          UserServices = window?.top?.Info?.AllGroups.flatMap((g) =>
            Array.isArray(g.Users) ? g.Users : [],
          ) // gom tất cả user
            .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
            .reduce((acc, user) => {
              // loại trừ trùng ID
              if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
              return acc;
            }, []);

          if (rs.UserID) {
            UserName = window?.top?.Info?.AllGroups.flatMap((g) =>
              Array.isArray(g.Users) ? g.Users : [],
            ) // gom tất cả user
              .filter((u) => u.ID === rs.UserID)
              .reduce((acc, user) => {
                // loại trừ trùng ID
                if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                return acc;
              }, [])
              .map((u) => u.FullName)
              .toString();
          }
        }

        setInitialValues((prevState) => ({
          ...prevState,
          ID: rs.ID,
          MemberID: rs?.Member
            ? {
                label:
                  rs?.MobilePhone === "0000000000"
                    ? rs?.FullName
                    : rs?.Member?.FullName,
                text:
                  rs?.MobilePhone === "0000000000"
                    ? rs?.FullName
                    : rs?.Member?.FullName,
                value: rs?.Member?.ID,
                suffix:
                  rs?.MobilePhone === "0000000000"
                    ? rs?.Phone
                    : rs?.Member?.MobilePhone,
              }
            : null,
          FullName: rs?.FullName || "",
          Phone: rs?.Phone || "",
          RootIdS: rs?.Roots
            ? rs.Roots.map((item) => ({
                ...item,
                value: item.ID,
                label: item.Title,
              }))
            : "",
          MultipleMembers: rs?.InfoMore?.Clients || [
            {
              Index: 0,
              RootIdS: "",
              UserServiceIDs: "",
              Room: null,
            },
          ],
          Status: rs.Status,
          BookDate: rs.BookDate,
          StockID: rs.StockID,
          Desc: newDesc.replaceAll("</br>", "\n"),
          UserServiceIDs: UserServices
            ? UserServices.map((item) => ({
                ...item,
                value: item.ID,
                label: item.FullName,
              }))
            : [],
          AtHome: rs.AtHome,
          IsMemberCurrent: getIsMember(rs),
          CreateBy: rs?.CreateBy || "",
          TeleTags: rs?.Member?.TeleTags || "",
          AmountPeople,
          TagSetting,
          TreatmentJson: rs?.TreatmentJson ? JSON.parse(rs?.TreatmentJson) : "",
          History: rs?.HistoryJSON ? JSON.parse(rs?.HistoryJSON) : "",
          UserName,
        }));
      } else {
        onHide();
      }
    },
    enabled: Boolean(initialValue?.ID) && show,
  });

  const isLoading =
    Boolean(initialValue?.ID) &&
    (isFetchingBooking ||
      bookingLoadError ||
      !loadedBooking ||
      String(initialValues.ID) !== String(initialValue.ID));

  const { isFetching: loadingNow } = useQuery({
    queryKey: ["getTime", show],
    queryFn: async () => {
      let { now } = await CalendarCrud.getTimeNow();

      return now;
    },
    onSuccess: (now) => {
      if (now) {
        setInitialValues((prevState) => ({
          ...prevState,
          BookDate: moment(now, "YYYY-MM-DD HH:mm").toDate(),
        }));
      }
    },
    enabled: Boolean(!initialValue?.ID && !initialValue?.BookDate) && show,
  });

  useEffect(() => {
    if (show) {
      if (!initialValue.ID) {
        setInitialValues((prevState) => ({
          ...prevState,
          StockID: initialValue?.StockID || AuthCrStockID,
          BookDate: initialValue?.BookDate ? initialValue.BookDate : new Date(),
          RootIdS: initialValue?.RootIdS || initialDefault.RootIdS,
          AmountPeople:
            initialValue?.AmountPeople || initialDefault.AmountPeople,
          UserServiceIDs: initialValue?.UserServiceIDs || [],
          MemberID: initialValue?.MemberID || WALKIN_OPTION,
          TreatmentJson: initialValue?.TreatmentJson || "",
          MultipleMembers:
            initialValue?.MultipleMembers ||
            initialDefault.MultipleMembers.map((member) => ({
              ...member,
              UserServiceIDs: isMultipleMembers
                ? initialValue?.UserServiceIDs || null
                : null,
              Room: isMultipleMembers
                ? initialValue?.TreatmentJson || null
                : null,
            })),
        }));
      }
    } else {
      setInitialValues({ ...initialDefault, StockID: AuthCrStockID });
      setInputValue("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, initialValue]);

  const getIsMember = (member) => {
    const objMember = {
      IsAnonymous: false,
    };
    if (member?.Member?.MobilePhone === "0000000000") {
      objMember.IsAnonymous = true;
      objMember.MemberCreate = {
        FullName: member?.FullName,
        Phone: member?.Phone,
      };
      objMember.MemberPhone = member?.MemberPhone;
    } else {
      objMember.MemberID = member?.Member?.ID;
    }
    return objMember;
  };

  const loadOptionsCustomer = async (search) => {
    if (!search) {
      setIsDebouncing(false);
      return { options: [], hasMore: false };
    }

    try {
      const { data } = await CalendarCrud.getMembers(
        search,
        "",
        search === "" ? 0 : "",
      );

      const dataResult = getUniqueListBy(
        data.map((item) => ({
          ...item,
          value: item.id,
          label: item.text,
          Thumbnail: toUrlServer("/images/user.png"),
        })),
        "value",
      );

      return {
        options: dataResult,
        hasMore: false,
      };
    } finally {
      setIsDebouncing(false);
    }
  };

  const CalendarSchema = Yup.object().shape({
    BookDate: Yup.string().required("Vui lòng chọn ngày đặt lịch."),
    MemberID: Yup.object()
      .nullable()
      .required("Vui lòng chọn khách hàng"),
    StockID: Yup.string().required("Vui lòng chọn cơ sở."),
  });

  const onChangeStatusTele = () => {
    setLoading(true);
    let newData = {
      update: [
        {
          BookId: initialValue?.ID,
          Status: window?.top?.GlobalConfig?.Admin?.kpiChot,
        },
      ],
    };
    CalendarCrud.editTagsMember(newData).then((res) => {
      setLoading(false);
      toast.success("Cập nhật thành công !", {
        position: toast.POSITION.TOP_RIGHT,
        autoClose: 1500,
      });
    });
  };

  const WALK_IN = useMutation({
    mutationFn: async (body) => {
      let { data: ID_KVLS } = await CalendarCrud.getMembers(
        "0000000000",
        "",
        "",
      );

      return ID_KVLS && ID_KVLS.length > 0
        ? {
            ...ID_KVLS[0],
            value: ID_KVLS[0].id,
            label: ID_KVLS[0].text,
          }
        : null;
    },
  });

  return (
    <Fragment>
      <Modal
        size="md"
        dialogClassName="modal-max-sm modal-content-right"
        show={show}
        onHide={onHide}
        scrollable={true}
      >
        <Formik
          initialValues={initialValues}
          validationSchema={CalendarSchema}
          onSubmit={async (values, helpers) => {
            if (
              !show ||
              isLoading ||
              (initialValue?.ID &&
                String(values.ID) !== String(initialValue.ID))
            )
              return;
            if (finishOnSubmit.current) return onFinish(values, helpers);
            return onSubmit(values, helpers);
          }}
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
              isSubmitting,
            } = formikProps;

            return (
              <Form
                className="h-100 d-flex flex-column position-relative"
                aria-label="Đặt lịch"
                aria-busy={isLoading}
                onClickCapture={(event) => {
                  if (
                    isLoading &&
                    !event.target.closest("[data-booking-loading-overlay]")
                  ) {
                    event.preventDefault();
                    event.stopPropagation();
                  }
                }}
              >
                <Modal.Header
                  className="open-close"
                  closeButton
                  inert={isLoading ? "" : undefined}
                >
                  <Modal.Title className="text-uppercase">Đặt lịch</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-0" inert={isLoading ? "" : undefined}>
                  <div className="px-6 pt-3 mb-3 form-group form-group-ezs">
                    {/* <label className="mb-1 d-none d-md-block">Khách hàng</label> */}

                    <CreatableAsyncPaginate
                      selectRef={memberSelectRef}
                      debounceTimeout={500}
                      className={`select-control ${
                        errors.MemberID && touched.MemberID
                          ? "is-invalid solid-invalid"
                          : ""
                      }`}
                      classNamePrefix="select"
                      isLoading={WALK_IN.isLoading}
                      isDisabled={WALK_IN.isLoading}
                      isClearable
                      isSearchable
                      inputValue={inputValue}
                      onInputChange={(val, meta) => {
                        if (meta.action === "input-change") {
                          if (val) {
                            setIsDebouncing(true);
                          } else {
                            setIsDebouncing(false);
                          }
                          setInputValue(val);
                        }
                      }}
                      name="MemberID"
                      value={values.MemberID}
                      onChange={async (option) => {
                        if (
                          values.ID &&
                          option?.value === WALKIN_OPTION.value
                        ) {
                          let rs = await WALK_IN.mutateAsync({});
                          if (rs) {
                            setFieldValue("MemberID", rs);
                          }
                        } else {
                          setFieldValue("MemberID", option);
                        }
                        setIsDebouncing(false);
                        setInputValue("");

                        if (window?.top?.GlobalConfig?.Admin?.Feedbackpro) {
                          setFieldValue("UserServiceIDs", null);
                        }
                      }}
                      onBlur={(evt) => {
                        setIsDebouncing(false);
                        if (values.MemberID) {
                          setInputValue("");
                        }
                        handleBlur(evt);
                      }}
                      placeholder="Chọn khách hàng"
                      components={{
                        Option: CustomOptionMember,
                        MenuList,
                      }}
                      onCreateOption={(inputValue) => {
                        if (isDebouncing) return;
                        setInputValue(inputValue);
                        const initValue = { ...initialCreate };
                        if (/^-?\d+$/.test(inputValue)) {
                          initValue.Phone = inputValue;
                          initValue.FullName = "";
                        } else {
                          initValue.Phone = "";
                          initValue.FullName = inputValue;
                        }
                        setInitialCreate(initValue);
                        setIsModalCreate(true);
                      }}
                      formatCreateLabel={(value) => {
                        if (isDebouncing) {
                          return (
                            <div className="flex items-center gap-3 font-normal">
                              <div role="status">
                                <svg
                                  aria-hidden="true"
                                  className="w-5 text-gray-300 animate-spin fill-primary"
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
                              Đang tìm kiếm ...
                            </div>
                          );
                        }

                        return (
                          <span className="text-primary">
                            Không thấy – Tạo mới "{value}"
                          </span>
                        );
                      }}
                      menuPosition="fixed"
                      loadOptions={loadOptionsCustomer}
                      defaultOptions={[WALKIN_OPTION]} // ✅ QUAN TRỌNG
                      cacheOptions={false}
                      noOptionsMessage={({ inputValue }) => {
                        if (isDebouncing)
                          return (
                            <div className="flex items-center gap-3 font-normal">
                              <div role="status">
                                <svg
                                  aria-hidden="true"
                                  className="w-5 text-gray-300 animate-spin fill-primary"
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
                              Đang tìm kiếm ...
                            </div>
                          );
                        return !inputValue
                          ? "Nhập tên, số điện thoại để tìm kiếm"
                          : "Không tìm thấy khách hàng";
                      }}
                      //menuIsOpen
                      isValidNewOption={(
                        inputValue,
                        selectValue,
                        selectOptions,
                      ) => {
                        if (isDebouncing) return false;
                        return inputValue && selectOptions.length === 0;
                      }}
                    />

                    {errors.MemberID && touched.MemberID && (
                      <div className="mt-1 text-danger" role="alert">
                        {errors.MemberID}
                      </div>
                    )}
                    {values.MemberID && (
                      <div className="grid grid-cols-2 gap-2 mt-2 font-size-xs">
                        <div className="mr-4">
                          Khách hàng :
                          {values.MemberID?.label === "Khách vãng lai" ||
                          values.MemberID?.label ===
                            "Đặt lịch cho khách vãng lai" ? (
                            <div className="mt-1">
                              <input
                                name="FullName"
                                value={values.FullName}
                                className="form-control"
                                placeholder="Nhập tên"
                                onChange={handleChange}
                                onBlur={handleBlur}
                                autoComplete="off"
                              ></input>
                            </div>
                          ) : (
                            <div
                              className="font-bold cursor-pointer text-primary"
                              onClick={() => {
                                if (pos_mng_pos_mng?.hasRight) {
                                  window.top.location.href = `/admin/?mdl=store&act=sell#mp:${values.MemberID?.value}`;
                                } else {
                                  window.top.openTelesalesMember(
                                    values.MemberID?.value,
                                  );
                                }
                              }}
                            >
                              {values.MemberID?.text}
                            </div>
                          )}
                        </div>
                        <div>
                          Số điện thoại :
                          {values.MemberID?.label === "Khách vãng lai" ||
                          values.MemberID?.label ===
                            "Đặt lịch cho khách vãng lai" ? (
                            <div className="mt-1">
                              <NumericFormat
                                allowLeadingZeros
                                name="Phone"
                                value={values.Phone}
                                className="form-control"
                                placeholder="Nhập số điện thoại"
                                onValueChange={(val) =>
                                  setFieldValue("Phone", val.value)
                                }
                                autoComplete="off"
                              />
                            </div>
                          ) : (
                            <div
                              className="font-bold cursor-pointer text-primary"
                              onClick={() => {
                                if (pos_mng_pos_mng?.hasRight) {
                                  window.top.location.href = `/admin/?mdl=store&act=sell#mp:${values.MemberID?.value}`;
                                } else {
                                  window.top.openTelesalesMember(
                                    values.MemberID?.value,
                                  );
                                }
                              }}
                            >
                              {values.MemberID?.suffix}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="px-6 pt-3 mb-3 form-group form-group-ezs border-top">
                    <label className="mb-1 d-none d-md-flex justify-content-between">
                      Thời gian / Cơ sở
                    </label>
                    <div className="relative">
                      <DatePicker
                        disabled={!initialValue?.ID && loadingNow}
                        minDate={
                          adminTools_byStock?.hasRight ? null : new Date()
                        }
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
                        selected={
                          values.BookDate ? new Date(values.BookDate) : ""
                        }
                        onChange={(date) => setFieldValue("BookDate", date)}
                        onBlur={handleBlur}
                        className={`form-control ${
                          errors.BookDate && touched.BookDate
                            ? "is-invalid solid-invalid"
                            : ""
                        }`}
                        shouldCloseOnSelect={false}
                        dateFormat="dd/MM/yyyy HH:mm"
                        placeholderText="Chọn thời gian"
                        timeInputLabel="Thời gian"
                        showTimeSelect
                        timeFormat="HH:mm"
                        timeIntervals={15}
                      />
                      {!initialValue?.ID && loadingNow && (
                        <div
                          className="absolute top-0 right-0 flex items-center justify-center w-12 h-full"
                          role="status"
                        >
                          <svg
                            aria-hidden="true"
                            className="w-5 text-gray-300 animate-spin fill-primary"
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
                    </div>
                    <SelectStocks
                      StockRoles={
                        isTelesales
                          ? co_ban_tele?.StockRoles ||
                            nang_cao_tele?.StockRoles ||
                            []
                          : null
                      }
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
                  <div className="px-6 pt-3 mb-3 form-group form-group-ezs border-top">
                    <>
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
                            ? "Không có phòng"
                            : "Không tìm thấy phòng"
                        }
                        value={values.TreatmentJson}
                        onChange={(option) =>
                          setFieldValue("TreatmentJson", option)
                        }
                        placeholder="Chọn phòng"
                        menuPlacement="auto"
                      />
                    </>

                    <textarea
                      name="Desc"
                      value={values.Desc}
                      className="mt-2 form-control"
                      rows="2"
                      placeholder="Nhập ghi chú"
                      onChange={handleChange}
                      onBlur={handleBlur}
                    ></textarea>
                  </div>

                  {values?.ID && (
                    <div className="px-6 pt-3 mb-3 form-group form-group-ezs border-top d-flex">
                      <div className="flex-1">
                        <label className="mb-1 d-none d-md-block">
                          Nhân viên tạo
                        </label>
                        <div className="mt-2px">
                          {initialValue?.UserName ? (
                            <span className="text-uppercase font-weight-bolder">
                              {initialValue?.UserName}
                            </span>
                          ) : (
                            <span className="font-weight-bolder">
                              Đặt lịch Online
                            </span>
                          )}
                        </div>
                        <div className="font-size-xs">
                          {moment(initialValue.CreateDate).format(
                            "HH:mm DD/MM/YYYY",
                          )}
                        </div>
                      </div>
                      {!values?.IsMemberCurrent?.IsAnonymous &&
                        !window?.top?.GlobalConfig?.Admin.toi_uu_bang_lich && (
                          <div className="w-120px">
                            <label className="mb-1 d-none d-md-block">
                              Chỉ số Booking
                            </label>
                            <div className="mt-2px font-weight-bolder">
                              {initialValue?.BookCount?.Done || 0}
                              <span className="px-2px">/</span>
                              {initialValue?.BookCount?.Total || 0}
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </Modal.Body>
                {initialValues.Status !== "CHUA_XAC_NHAN" && (
                  <Modal.Footer
                    className="justify-content-between"
                    inert={isLoading ? "" : undefined}
                  >
                    <div className="d-flex w-100">
                      <div className="flex-1">
                        {!values?.ID && (
                          <div className="d-flex w-100">
                            <button
                              type="button"
                              className="mr-2 btn btn-sm btn-secondary"
                              onClick={onHide}
                            >
                              Hủy
                            </button>
                            <button
                              type="submit"
                              className={`btn btn-sm btn-success flex-1 ${
                                btnLoading.isBtnBooking
                                  ? "spinner spinner-white spinner-right"
                                  : ""
                              } w-auto my-0 mr-0 h-auto`}
                              disabled={
                                isLoading ||
                                isSubmitting ||
                                btnLoading.isBtnBooking ||
                                btnLoading.isBtnGuestsArrive ||
                                WALK_IN.isLoading
                              }
                            >
                              Đặt lịch ngay
                            </button>
                            {!isTelesales &&
                              pos_mng_pos_mng?.hasRight &&
                              onFinish && (
                                <button
                                  type="button"
                                  className={`btn btn-sm btn-primary ml-2 flex-1 ${
                                    btnLoading.isBtnGuestsArrive
                                      ? "spinner spinner-white spinner-right"
                                      : ""
                                  } w-auto my-0 mr-0 h-auto`}
                                  disabled={
                                    isLoading ||
                                    isSubmitting ||
                                    loadingNow ||
                                    btnLoading.isBtnBooking ||
                                    btnLoading.isBtnGuestsArrive ||
                                    WALK_IN.isLoading
                                  }
                                  onClick={async () => {
                                    if (finishOnSubmit.current) return;
                                    finishOnSubmit.current = true;
                                    try {
                                      await formikProps.submitForm();
                                    } finally {
                                      finishOnSubmit.current = false;
                                    }
                                  }}
                                >
                                  Khách đến
                                </button>
                              )}
                          </div>
                        )}
                        {values?.ID && (
                          <div className="w-100 d-flex">
                            {initialValues.Status === "CHUA_XAC_NHAN" ? (
                              <>
                                <button
                                  type="submit"
                                  className={`btn btn-sm btn-primary mr-2 flex-1 ${
                                    btnLoading.isBtnBooking || isLoading
                                      ? "spinner spinner-white spinner-right"
                                      : ""
                                  } w-auto my-0 mr-0 h-auto`}
                                  disabled={
                                    btnLoading.isBtnBooking || isLoading
                                  }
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
                                    btnLoading.isBtnDelete || isLoading
                                      ? "spinner spinner-white spinner-right"
                                      : ""
                                  } w-auto my-0 mr-0 h-auto`}
                                  disabled={btnLoading.isBtnDelete || isLoading}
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
                                    (btnLoading.isBtnBooking &&
                                      values.Status !== "KHACH_KHONG_DEN" &&
                                      values.Status !== "TU_CHOI" &&
                                      values.Status !== "KHACH_DEN") ||
                                    isLoading
                                      ? "spinner spinner-white spinner-right"
                                      : ""
                                  } w-auto my-0 mr-0 h-auto`}
                                  disabled={
                                    (btnLoading.isBtnBooking &&
                                      values.Status !== "KHACH_KHONG_DEN" &&
                                      values.Status !== "TU_CHOI" &&
                                      values.Status !== "KHACH_DEN") ||
                                    isLoading
                                  }
                                >
                                  Cập nhật
                                </button>
                                {initialValue.Status !== "KHACH_DEN" && (
                                  <>
                                    <Dropdown>
                                      <Dropdown.Toggle
                                        className={`btn btn-danger hide-icon-after text-truncate ml-2 ${(btnLoading.isBtnBooking &&
                                          values.Status ===
                                            "KHACH_KHONG_DEN") ||
                                          btnLoading.isBtnDelete ||
                                          (isLoading &&
                                            "spinner spinner-white spinner-right")}`}
                                        disabled={
                                          (btnLoading.isBtnBooking &&
                                            values.Status ===
                                              "KHACH_KHONG_DEN") ||
                                          btnLoading.isBtnDelete ||
                                          isLoading
                                        }
                                      >
                                        Hủy
                                        {((btnLoading.isBtnBooking &&
                                          values.Status ===
                                            "KHACH_KHONG_DEN") ||
                                          btnLoading.isBtnDelete) && (
                                          <div
                                            className="spinner-border"
                                            role="status"
                                            style={{
                                              border: "2px solid currentColor",
                                              width: "1rem",
                                              height: "1rem",
                                              marginLeft: "5px",
                                            }}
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
                                          Khách hủy lịch
                                        </Dropdown.Item>
                                      </Dropdown.Menu>
                                    </Dropdown>

                                    {!isTelesales && pos_mng_pos_mng?.hasRight && (
                                      <button
                                        type="button"
                                        className={`btn btn-sm btn-primary ml-2 flex-1 text-truncate ${
                                          btnLoading.isBtnGuestsArrive ||
                                          isLoading
                                            ? "spinner spinner-white spinner-right"
                                            : ""
                                        } w-auto my-0 mr-0 h-auto`}
                                        disabled={
                                          btnLoading.isBtnGuestsArrive ||
                                          isLoading
                                        }
                                        onClick={() => onFinish(values)}
                                      >
                                        {initialValue?.ID &&
                                        initialValue?.AtHome
                                          ? "Khách có đến"
                                          : "Khách đến"}
                                      </button>
                                    )}
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {pos_mng_pos_mng?.hasRight &&
                        values?.CreateBy &&
                        window?.top?.GlobalConfig?.Admin?.kpiChot && (
                          <button
                            type="button"
                            onClick={onChangeStatusTele}
                            className={`btn btn-sm btn-secondary ml-2 ${
                              loading || isLoading
                                ? "spinner spinner-white spinner-right"
                                : ""
                            } w-auto my-0 h-auto`}
                            disabled={loading || isLoading}
                          >
                            Khách chốt
                          </button>
                        )}
                    </div>
                  </Modal.Footer>
                )}

                <ModalCreateMember
                  show={isModalCreate}
                  onHide={() => {
                    setIsModalCreate(false);

                    setTimeout(() => {
                      memberSelectRef.current?.focus?.();
                    }, 0);
                  }}
                  initialDefault={initialCreate}
                  onSubmit={(valuesCreate) => {
                    setFieldValue("MemberID", {
                      ...valuesCreate,
                      label: valuesCreate.PassersBy
                        ? "Khách vãng lai"
                        : valuesCreate.FullName,
                      text: valuesCreate.FullName,
                      value: valuesCreate.PassersBy ? 0 : null,
                      suffix: valuesCreate.Phone,
                      isCreate: true,
                      PassersBy: valuesCreate.PassersBy,
                    });
                    setFieldValue("FullName", valuesCreate.FullName);
                    setFieldValue("Phone", valuesCreate.Phone);
                    setIsModalCreate(false);
                    setInputValue("");
                  }}
                />
                {isLoading && (
                  <div
                    data-booking-loading-overlay=""
                    className="p-4 position-absolute d-flex align-items-center justify-content-center"
                    style={{
                      inset: 0,
                      zIndex: 10,
                      background: "rgba(255, 255, 255, 0.8)",
                    }}
                  >
                    {bookingLoadError ? (
                      <div role="alert" className="text-center">
                        <p>
                          Không tải được thông tin đặt lịch. Vui lòng thử lại.
                        </p>
                        <button
                          type="button"
                          className="mr-2 btn btn-sm btn-secondary"
                          onClick={onHide}
                        >
                          Đóng
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => reloadBooking()}
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : (
                      <div
                        className="spinner-border text-primary"
                        role="status"
                      >
                        <span className="sr-only">
                          Đang tải thông tin đặt lịch...
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </Form>
            );
          }}
        </Formik>
      </Modal>
    </Fragment>
  );
}

export default ModalCalendarKaraoke;
