import React, { useEffect, useRef, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import Select from "react-select";
import { AsyncPaginate } from "react-select-async-paginate";
import { useSelector } from "react-redux";
import { useQuery, useQueryClient } from "react-query";
import DatePicker from "react-datepicker";
import { Dropdown } from "react-bootstrap";
import moment from "moment";
import "moment/locale/vi";
import clsx from "clsx";
import CalendarCrud from "../Calendar/_redux/CalendarCrud";
import { createDefaultBookingHandlers } from "../Calendar/booking/defaultBookingHandlers";
import PickerConfirmCheckin from "../Calendar/components/PickerConfirmCheckin";
import NolaMemberServices from "../../../components/ModalCalendar/NolaMemberServices";
import {
  getNolaMemberResourceErrors,
  useNolaBookingRoots,
} from "../../../components/ModalCalendar/getMemberResourceErrors";
import SelectStocks from "../../../components/Select/SelectStocks/SelectStocks";
import { useRoles } from "../../../hooks/useRoles";
import { getCalendarSettings } from "../../../helpers/getCalendarSettings";
import { getBookingTimeProps } from "../../../helpers/getStockWorkingHours";
import "../../../_assets/sass/pages/_booking.scss";

moment.locale("vi");

const STATUS_OPTIONS = [
  { value: "XAC_NHAN", label: "Đã xác nhận" },
  { value: "KHACH_DEN", label: "Khách có đến" },
  { value: "KHACH_KHONG_DEN", label: "Khách không đến" },
  { value: "TU_CHOI", label: "Khách hủy lịch" },
];

const WALKIN_PHONE = "0000000000";

const initialDefault = {
  MemberID: null,
  RootIdS: "",
  BookDate: new Date(),
  Desc: "",
  StockID: 0,
  UserServiceIDs: "",
  AtHome: false,
  TagSetting: "",
  AmountPeople: { label: "1 khách", value: 1 },
  FullName: "",
  Phone: "",
  TreatmentJson: "",
  MultipleMembers: [
    { Index: 0, RootIdS: null, UserServiceIDs: null, Room: null },
  ],
};

const bookingSchema = Yup.object().shape({
  BookDate: Yup.string().required("Vui lòng chọn ngày đặt lịch."),
  MemberID: Yup.object()
    .nullable()
    .required("Vui lòng chọn khách hàng"),
  StockID: Yup.string().required("Vui lòng chọn cơ sở."),
  TagSetting: Yup.mixed().when([], {
    is: () => window?.top?.GlobalConfig?.Admin?.dat_lich_tag === true,
    then: (schema) => schema.required("Vui lòng chọn Tag"),
    otherwise: (schema) => schema.notRequired(),
  }),
});

const getAllUsers = () =>
  window?.top?.Info?.AllGroups?.flatMap((group) =>
    Array.isArray(group.Users) ? group.Users : [],
  ) || [];

// Chuyển lịch có sẵn thành dữ liệu form, giống cách modal Nola đọc lịch.
const getBookingValues = (book) => {
  let Desc = book.Desc || "";
  let AmountPeople = initialDefault.AmountPeople;
  let TagSetting = [];

  for (const line of Desc.split("\n")) {
    if (line.includes("Số lượng khách:")) {
      const amount = Number(line.match(/\d+/)?.[0] || 1);
      AmountPeople = { label: `${amount} khách`, value: amount };
    }
    if (line.includes("Tags:")) {
      TagSetting = line
        .replaceAll("Tags:", "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => ({ label: x, value: x }));
    }
    if (line.includes("Ghi chú:")) {
      Desc = line.replaceAll("Ghi chú: ", "");
    }
  }

  const userIDs = String(book.UserServiceIDs || "")
    .split(",")
    .map(Number);
  const UserServiceIDs = getAllUsers()
    .filter(
      (user, index, users) =>
        userIDs.includes(user.ID) &&
        users.findIndex((item) => item.ID === user.ID) === index,
    )
    .map((user) => ({ ...user, value: user.ID, label: user.FullName }));

  const isWalkIn = book.Member?.MobilePhone === WALKIN_PHONE;
  const memberName = isWalkIn ? book.FullName : book.Member?.FullName;

  return {
    ...initialDefault,
    ID: book.ID,
    MemberID: book.Member
      ? {
          label: memberName,
          text: memberName,
          value: book.Member.ID,
          suffix: isWalkIn ? book.Phone : book.Member.MobilePhone,
        }
      : null,
    // PickerConfirmCheckin cần trường này khi bấm "Khách đến".
    IsMemberCurrent: isWalkIn
      ? {
          IsAnonymous: true,
          MemberCreate: { FullName: book.FullName, Phone: book.Phone },
          MemberPhone: book.MemberPhone,
        }
      : { IsAnonymous: false, MemberID: book.Member?.ID },
    FullName: book.FullName || "",
    Phone: book.Phone || "",
    RootIdS: book.Roots?.length
      ? book.Roots.map((item) => ({
          ...item,
          value: item.ID,
          label: item.Title,
        }))
      : "",
    MultipleMembers:
      book.InfoMore?.Clients || initialDefault.MultipleMembers,
    Status: book.Status,
    BookDate: book.BookDate,
    StockID: book.StockID,
    Desc: Desc.replaceAll("</br>", "\n"),
    UserServiceIDs,
    AtHome: book.AtHome,
    CreateBy: book.CreateBy || "",
    TeleTags: book.Member?.TeleTags || "",
    AmountPeople,
    TagSetting,
    TreatmentJson: book.TreatmentJson ? JSON.parse(book.TreatmentJson) : "",
    History: book.HistoryJSON ? JSON.parse(book.HistoryJSON) : "",
  };
};

const loadOptionsTags = async (inputValue) => {
  const { Tags } = await getCalendarSettings();
  return {
    options: Tags
      ? Tags.split(",")
          .map((x) => ({ label: x, value: x }))
          .filter((option) =>
            option.label.toLowerCase().includes(inputValue.toLowerCase()),
          )
      : [],
    hasMore: false,
  };
};

const closePopup = () => window.top?.MemberBookInfo?.callback?.();

function BookingNolaPage() {
  const [initialValues, setInitialValues] = useState(initialDefault);
  const [btnLoading, setBtnLoading] = useState({
    isBtnBooking: false,
    isBtnDelete: false,
  });
  const pickerConfirmRef = useRef(null);
  const queryClient = useQueryClient();

  const {
    AuthCrStockID,
    Stocks,
    Book,
    BookMember,
    TimeOpen,
    TimeClose,
  } = useSelector(({ Auth, Booking, JsonConfig }) => ({
    AuthCrStockID: Auth.CrStockID,
    Stocks: Auth.Stocks,
    Book: Booking.Book,
    BookMember: Booking.Member,
    TimeOpen: JsonConfig?.APP?.Working?.TimeOpen || "00:00:00",
    TimeClose: JsonConfig?.APP?.Working?.TimeClose || "23:59:00",
  }));

  const GlobalConfig = window?.top?.GlobalConfig;
  const validateMemberResources =
    GlobalConfig?.Admin?.Nola_chinhsachluongchitiet === true;
  const { data: calendarSettings } = useQuery({
    queryKey: ["SettingCalendar", AuthCrStockID],
    queryFn: getCalendarSettings,
    enabled: validateMemberResources && Boolean(GlobalConfig?.Admin?.isRooms),
  });
  const bufferAfterMinutes = Number(calendarSettings?.bufferAfterMinutes) || 0;
  const nolaRoots = useNolaBookingRoots(validateMemberResources);
  const getResourceErrors = (values) =>
    validateMemberResources
      ? getNolaMemberResourceErrors(
          values,
          Boolean(GlobalConfig?.Admin?.isRooms),
          nolaRoots,
          bufferAfterMinutes,
        )
      : {};

  const { adminTools_byStock, pos_mng, pos_mng_pos_mng } = useRoles([
    "adminTools_byStock",
    "pos_mng",
    "pos_mng_pos_mng",
  ]);

  const isNewBooking = !(Book?.ID > 0);

  useEffect(() => {
    if (!isNewBooking) {
      setInitialValues(getBookingValues(Book));
    } else {
      setInitialValues((prevState) => ({
        ...prevState,
        StockID: AuthCrStockID,
        MemberID: {
          value: BookMember.ID,
          label: BookMember.FullName,
          text: BookMember.FullName,
          suffix: BookMember.MobilePhone,
        },
        Status: "XAC_NHAN",
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Book, BookMember, AuthCrStockID]);

  // Lịch mới lấy giờ máy chủ, giống modal Nola.
  const { isFetching: loadingNow } = useQuery({
    queryKey: ["getTime", "BookingNolaPage"],
    queryFn: async () => (await CalendarCrud.getTimeNow()).now,
    onSuccess: (now) => {
      if (now) {
        setInitialValues((prevState) => ({
          ...prevState,
          BookDate: moment(now, "YYYY-MM-DD HH:mm").toDate(),
        }));
      }
    },
    enabled: isNewBooking,
  });

  // Báo cho trang cha và đóng popup sau khi lưu thành công.
  const finishAction = (eventName, mid, message) => {
    window.top?.bodyEvent?.("ui_changed", { name: eventName, mid });
    window.top?.toastr?.success(message, "", { timeOut: 2000 });
    closePopup();
  };

  const getTextToast = () =>
    isNewBooking ? "Đặt lịch thành công." : "Cập nhật thành công.";

  // Dùng chung xử lý lưu/hủy/khách đến của lịch Nola. Popup không có danh sách
  // lịch nên refetch không làm gì, "đóng modal" là đóng popup.
  const getHandlers = (onDone) =>
    createDefaultBookingHandlers({
      AuthCrStockID,
      GlobalConfig,
      ListCalendars: { refetch: () => Promise.resolve() },
      StocksList: (Stocks || []).filter((stock) => stock.ParentID !== 0),
      getTextToast,
      initialValue: Book,
      isMultipleMembers: true,
      isRooms_nang_cao: GlobalConfig?.Admin?.isRooms_nang_cao,
      onHideModal: onDone,
      pickerConfirmRef,
      pos_mng_pos_mng,
      queryClient,
      setBtnLoading,
    });

  const onSubmitBooking = (values, formikHelpers) =>
    getHandlers(() =>
      finishAction("s_dat_lich", values.MemberID.value, getTextToast()),
    ).onSubmitBooking(values, formikHelpers);

  const onDelete = (values) =>
    getHandlers(() =>
      finishAction("s_huy_lich", values.MemberID.value, "Hủy lịch thành công."),
    ).onDeleteBooking(values);

  const onFinish = (values) => getHandlers().onFinish(values);

  const statusOptions = (desc) =>
    desc?.toUpperCase().includes("TỰ ĐỘNG ĐẶT LỊCH")
      ? STATUS_OPTIONS.map((option) =>
          option.value === "XAC_NHAN"
            ? { ...option, label: "Đặt lịch dự kiến" }
            : option,
        )
      : STATUS_OPTIONS;

  return (
    <div className="booking">
      <Formik
        initialValues={initialValues}
        validationSchema={bookingSchema}
        validate={(values) => {
          const conflicts = getResourceErrors(values);
          return Object.keys(conflicts).length
            ? { MultipleMembers: conflicts }
            : {};
        }}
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
            submitForm,
          } = formikProps;
          const resourceErrors = getResourceErrors(values);
          const hasResourceErrors = Object.keys(resourceErrors).length > 0;
          // Giữ spinner đúng nút: "Cập nhật" hoặc "Khách không đến".
          const isSaving = btnLoading.isBtnBooking;
          const isMarkingAbsent =
            isSaving && values.Status === "KHACH_KHONG_DEN";

          return (
            <Form className="h-100 d-flex flex-column">
              <div className="overflow-auto grow">
                {values.ID && (
                  <div className="px-6 pt-3 pb-4 m-0 form-group form-group-ezs border-bottom">
                    <label className="mb-1">Trạng thái</label>
                    <Select
                      className="select-control"
                      classNamePrefix="select"
                      isSearchable={false}
                      name="Status"
                      value={statusOptions(values.Desc).filter(
                        (option) => option.value === values.Status,
                      )}
                      options={statusOptions(values.Desc)}
                      onChange={(option) =>
                        setFieldValue("Status", option ? option.value : "")
                      }
                      onBlur={handleBlur}
                      placeholder="Chọn trạng thái"
                      menuPosition="fixed"
                    />
                  </div>
                )}

                <div className="px-6 pt-3 mb-3 form-group form-group-ezs">
                  <label className="mb-1">Thời gian / Cơ sở</label>
                  <DatePicker
                    disabled={isNewBooking && loadingNow}
                    minDate={adminTools_byStock?.hasRight ? null : new Date()}
                    {...getBookingTimeProps({
                      keySEO: Stocks?.find((x) => x.ID === Number(values.StockID))?.KeySEO,
                      date: values.BookDate,
                      TimeOpen,
                      TimeClose,
                    })}
                    name="BookDate"
                    selected={values.BookDate ? new Date(values.BookDate) : ""}
                    onChange={(date) => setFieldValue("BookDate", date)}
                    onBlur={handleBlur}
                    className={clsx(
                      "form-control",
                      errors.BookDate &&
                        touched.BookDate &&
                        "is-invalid solid-invalid",
                    )}
                    shouldCloseOnSelect={false}
                    dateFormat="dd/MM/yyyy HH:mm"
                    timeFormat="HH:mm"
                    placeholderText="Chọn thời gian"
                    timeInputLabel="Thời gian"
                    showTimeSelect
                    timeIntervals={15}
                  />
                  <SelectStocks
                    isDisabled={
                      !isNewBooking &&
                      !pos_mng?.StockRoles?.some((x) => x.ID === Book.StockID)
                    }
                    StockRoles={pos_mng?.StockRoles || []}
                    className={clsx(
                      "select-control mt-2",
                      errors.StockID &&
                        touched.StockID &&
                        "is-invalid solid-invalid",
                    )}
                    classNamePrefix="select"
                    value={values.StockID}
                    isSearchable
                    name="StockID"
                    placeholder="Chọn cơ sở"
                    onChange={(option) =>
                      setFieldValue("StockID", option ? option.value : "")
                    }
                    menuPosition="fixed"
                    onBlur={handleBlur}
                  />
                </div>

                <NolaMemberServices
                  values={values}
                  setFieldValue={setFieldValue}
                  resourceErrors={resourceErrors}
                  bufferAfterMinutes={bufferAfterMinutes}
                />

                <div className="px-6 pt-3 mb-3 form-group form-group-ezs border-top">
                  <AsyncPaginate
                    debounceTimeout={500}
                    isMulti
                    isClearable
                    classNamePrefix="select"
                    className={clsx(
                      "select-control",
                      errors.TagSetting &&
                        touched.TagSetting &&
                        "is-invalid solid-invalid",
                    )}
                    cacheOptions
                    loadOptions={loadOptionsTags}
                    placeholder="Chọn tags"
                    value={values.TagSetting}
                    onChange={(value) => setFieldValue("TagSetting", value)}
                    blurInputOnSelect
                    noOptionsMessage={() => "Không có dữ liệu."}
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                    styles={{
                      menuPortal: (base) => ({ ...base, zIndex: 9999 }),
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
                  />
                </div>
              </div>

              {initialValues.Status !== "CHUA_XAC_NHAN" && (
                <div className="px-6 py-5 border-top booking-footer">
                  {!values.ID && (
                    <div className="d-flex w-100">
                      <button
                        type="button"
                        className="mr-2 btn btn-sm btn-secondary"
                        onClick={closePopup}
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className={clsx(
                          "btn btn-sm btn-primary flex-1 w-auto my-0 mr-0 h-auto",
                          isSaving && "spinner spinner-white spinner-right",
                        )}
                        disabled={isSaving}
                      >
                        Đặt lịch ngay
                      </button>
                    </div>
                  )}
                  {values.ID && (
                    <div className="w-100 d-flex">
                      <button
                        type="submit"
                        className={clsx(
                          "btn btn-sm btn-success text-truncate flex-1 w-auto my-0 mr-0 h-auto",
                          isSaving &&
                            !isMarkingAbsent &&
                            "spinner spinner-white spinner-right",
                        )}
                        disabled={isSaving}
                      >
                        Cập nhật
                      </button>
                      {initialValues.Status !== "KHACH_DEN" && (
                        <>
                          <Dropdown>
                            <Dropdown.Toggle
                              className={clsx(
                                "btn btn-danger hide-icon-after text-truncate ml-2",
                                (isMarkingAbsent || btnLoading.isBtnDelete) &&
                                  "spinner spinner-white spinner-right",
                              )}
                              disabled={isSaving || btnLoading.isBtnDelete}
                            >
                              Hủy
                              <i
                                className="ml-1 fa-sharp fa-light fa-angle-down"
                                style={{ fontSize: "14px" }}
                              ></i>
                            </Dropdown.Toggle>
                            <Dropdown.Menu className="w-100" variant="dark">
                              <Dropdown.Item
                                href="#"
                                onClick={() => {
                                  setFieldValue("Status", "KHACH_KHONG_DEN");
                                  submitForm();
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
                          {pos_mng_pos_mng?.hasRight && (
                            <button
                              type="button"
                              className="w-auto h-auto my-0 ml-2 mr-0 btn btn-sm btn-primary flex-1 text-truncate"
                              disabled={isSaving || hasResourceErrors}
                              onClick={() => onFinish(values)}
                            >
                              {Book?.AtHome ? "Khách có đến" : "Khách đến"}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Form>
          );
        }}
      </Formik>
      <PickerConfirmCheckin
        ref={pickerConfirmRef}
        getTextToast={getTextToast}
        onHideModal={() =>
          finishAction("s_dat_lich", initialValues.MemberID?.value, getTextToast())
        }
        initialValue={Book}
      />
    </div>
  );
}

export default BookingNolaPage;
