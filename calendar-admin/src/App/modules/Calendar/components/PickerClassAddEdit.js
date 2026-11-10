import { FieldArray, Form, Formik } from "formik";
import React, { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import SelectStocks from "../../../../components/Select/SelectStocks/SelectStocks";
import SelectStaffs from "../../../../components/Select/SelectStaffs/SelectStaffs";
import { NumericFormat } from "react-number-format";
import SelectProdServiceCard from "../../../../components/Select/SelectProdServiceCard/SelectProdServiceCard";
import moment from "moment";
import DateTimePicker from "../../../../shared/DateTimePicker/DateTimePicker";
import clsx from "clsx";
import * as Yup from "yup";
import { useMutation, useQuery, useQueryClient } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";
import PickerClassCustomTimeSlot from "./PickerClassCustomTimeSlot";
import Disclosure from "../../../../shared/Disclosure/Disclosure";
import Select from "react-select";
import { Banknote, Plus, Trash2 } from "lucide-react";

const salaryTypes = [
  { value: "LUONG_CO_DINH", label: "Lương cố định theo buổi" },
  { value: "LUONG_THEO_GIO", label: "Lương theo giờ" },
  {
    value: "LUONG_THEO_SO_HOC_VIEN",
    label: "Lương theo số học viên (có mức tối đa)",
  },
  { value: "LUONG_THEO_CAP_BAC", label: "Lương theo cấp bậc" },
  {
    value: "LUONG_THEO_CAP_BAC_THEO_GIO",
    label: "Nâng cao",
  },
];

const salaryWeekdays = Array.from({ length: 7 }, (_, index) => ({
  value: (index + 1) % 7,
  label: index === 6 ? "Chủ nhật" : `Thứ ${index + 2}`,
}));

const createSalaryTimeRange = (value = "", from = "", to = "") => ({
  From: from ? toTimeDate(from) : "",
  To: to ? toTimeDate(to) : "",
  Value: value,
});

const normalizeSalaryLevels = (names, levels = []) =>
  names.map((Name) => ({
    Name,
    Value: levels.find((level) => level.Name === Name)?.Value ?? "",
  }));

const normalizeSalary = (salary, levelNames) => {
  let parsed = salary;
  if (typeof salary === "string") {
    try {
      parsed = JSON.parse(salary);
    } catch (error) {
      parsed = null;
    }
  }

  const type = salaryTypes.some((item) => item.value === parsed?.Type)
    ? parsed.Type
    : "LUONG_CO_DINH";
  const levels = Array.isArray(parsed?.Levels) ? parsed.Levels : [];
  const salaryFields =
    parsed && typeof parsed === "object" ? { ...parsed } : {};
  delete salaryFields.Unit;

  return {
    ...salaryFields,
    Type: type,
    Value: parsed?.Value ?? "",
    MaxValue: parsed?.MaxValue ?? "",
    Levels:
      type === "LUONG_THEO_CAP_BAC" && levelNames
        ? normalizeSalaryLevels(levelNames, levels)
        : levels,
    TimeRanges:
      Array.isArray(parsed?.TimeRanges) && parsed.TimeRanges.length > 0
        ? parsed.TimeRanges.map((item) => ({
            From: item?.From ? toTimeDate(item.From) : "",
            To: item?.To ? toTimeDate(item.To) : "",
            Value: item?.Value ?? "",
            ...(type === "LUONG_THEO_CAP_BAC_THEO_GIO"
              ? {
                  Days: Array.isArray(item.Days)
                    ? item.Days.map(Number)
                    : salaryWeekdays.map((day) => day.value),
                  Levels: normalizeSalaryLevels(
                    levelNames ||
                      (item.Levels || []).map((level) => level.Name),
                    item.Levels || [],
                  ),
                }
              : {}),
          }))
        : ["LUONG_THEO_GIO", "LUONG_THEO_CAP_BAC_THEO_GIO"].includes(type)
          ? [
              {
                ...createSalaryTimeRange(parsed?.Value ?? ""),
                ...(type === "LUONG_THEO_CAP_BAC_THEO_GIO"
                  ? {
                      Days: salaryWeekdays.map((day) => day.value),
                      Levels: normalizeSalaryLevels(levelNames || []),
                    }
                  : {}),
              },
            ]
          : [],
  };
};

const AddEditSchema = Yup.object().shape({
  Title: Yup.string().required("Vui lòng nhập tên lớp."),
  MemberTotal: Yup.string().required("Vui lòng nhập số học viên."),
  Minutes: Yup.string().required("Vui lòng nhập số phút."),
  ProdIDs: Yup.array()
    .required("Vui lòng chọn dịch vụ thẻ.")
    .min(1, "Vui lòng chọn dịch vụ thẻ.")
    .nullable(),
  // SalaryJSON: Yup.object().shape({
  //   Type: Yup.number()
  //     .transform((value, originalValue) =>
  //       originalValue === "" ? null : value,
  //     )
  //     .nullable()
  //     .oneOf([1, 2, 3, null]),
  //   Value: Yup.number()
  //     .transform((value, originalValue) =>
  //       originalValue === "" ? null : value,
  //     )
  //     .nullable()
  //     .min(0, "Lương không được âm.")
  //     .when("Type", {
  //       is: (type) => [1, 2, 3].includes(type),
  //       then: (schema) => schema.required("Vui lòng nhập mức lương."),
  //     }),
  //   MaxValue: Yup.number()
  //     .transform((value, originalValue) =>
  //       originalValue === "" ? null : value,
  //     )
  //     .nullable()
  //     .min(0, "Lương tối đa không được âm.")
  //     .when("Type", {
  //       is: 3,
  //       then: (schema) => schema.required("Vui lòng nhập lương tối đa."),
  //     }),
  // }),
});

const createTimeSlotItem = (from = "") => ({
  from,
});

const createDefaultWeekdays = () =>
  Array.apply(null, Array(7)).map(function (_, i) {
    return {
      Title: moment(i, "e")
        .startOf("week")
        .isoWeekday(i + 1)
        .format("dddd"),
      SubTitle: moment(i, "e")
        .startOf("week")
        .isoWeekday(i + 1)
        .format("ddd"),
      Index: moment(i, "e")
        .startOf("week")
        .isoWeekday(i + 1)
        .day(),
      Items: [createTimeSlotItem()],
    };
  });

const toTimeDate = (value) => {
  if (!value) return "";

  return moment()
    .set({
      hour: moment(value, "HH:mm").get("hour"),
      minute: moment(value, "HH:mm").get("minute"),
      second: moment(value, "HH:mm").get("second"),
    })
    .toDate();
};

const normalizeTimeSlot = (timeSlot) => {
  const source =
    timeSlot && timeSlot.length > 0 ? timeSlot : createDefaultWeekdays();

  return source.map((x) => ({
    ...x,
    Items:
      x?.Items && x.Items.length > 0
        ? x.Items.map((o) => ({
            ...o,
            from: o?.from ? toTimeDate(o.from) : "",
          }))
        : [createTimeSlotItem()],
  }));
};

const serializeTimeSlot = (timeSlot) =>
  timeSlot
    ? timeSlot.map((x) => ({
        ...x,
        Items: x.Items
          ? x.Items.filter((item) => item.from).map((o) => ({
              ...o,
              from: moment(o.from).format("HH:mm"),
            }))
          : [],
      }))
    : [];

const createCustomTimeSlot = () => ({
  DateFrom: "",
  DateTo: "",
  TimeSlot: createDefaultWeekdays(),
});

const normalizeCustomTimeSlot = (items) =>
  items && items.length > 0
    ? items.map((item) => ({
        ...item,
        DateFrom: item?.DateFrom ? moment(item.DateFrom).toDate() : "",
        DateTo: item?.DateTo ? moment(item.DateTo).toDate() : "",
        TimeSlot: normalizeTimeSlot(item?.TimeSlot),
      }))
    : [];

const toCustomTimeSlotArray = (items) => {
  if (Array.isArray(items)) return items;
  if (!items) return [];

  if (typeof items === "string") {
    try {
      const parsed = JSON.parse(items);
      if (Array.isArray(parsed)) return parsed;
      return parsed ? [parsed] : [];
    } catch (error) {
      return [];
    }
  }

  return typeof items === "object" ? [items] : [];
};

const cloneCustomTimeSlot = (items) =>
  normalizeCustomTimeSlot(
    toCustomTimeSlotArray(items).map((item) => ({
      ...item,
      DateFrom: item?.DateFrom ? moment(item.DateFrom).toDate() : "",
      DateTo: item?.DateTo ? moment(item.DateTo).toDate() : "",
      TimeSlot: (item?.TimeSlot || []).map((day) => ({
        ...day,
        Items: (day?.Items || []).map((slot) => ({
          ...slot,
          from: slot?.from ? moment(slot.from).toDate() : "",
        })),
      })),
    })),
  );

const getRecentCustomTimeSlot = (items) => {
  const minDate = moment().subtract(30, "days").startOf("day");

  return toCustomTimeSlotArray(items).filter(
    (item) =>
      item?.DateFrom &&
      moment(item.DateFrom, "YYYY-MM-DD").isSameOrAfter(minDate, "day"),
  );
};

function TimeSlotEditor({
  values,
  setFieldValue,
  name,
  emptyText = "Thêm thời gian",
}) {
  const days = values || [];

  return (
    <FieldArray
      name={name}
      render={() => (
        <div>
          {days.map((day, i) => (
            <Disclosure key={`${name}-${day.Index}-${i}`}>
              {({ isOpen, toggle }) => (
                <div className="mb-3 border rounded-[4px] last:!mb-0 overflow-hidden">
                  <div
                    className="px-3 py-2.5 bg-gray-50 capitalize text-[13px] flex justify-between items-center cursor-pointer font-medium"
                    onClick={toggle}
                  >
                    {day.Title}
                    <div
                      className={clsx(
                        "transition-transform duration-300",
                        isOpen ? "rotate-180" : "",
                      )}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-5"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="p-4 border-t">
                      <FieldArray
                        name={`${name}[${i}].Items`}
                        render={(dayHelpers) => (
                          <div>
                            <div>
                              {days[i].Items.map((time, k) => (
                                <div
                                  className="flex gap-2 mb-2 last:!mb-0"
                                  key={k}
                                >
                                  <div className="w-[100px] flex items-center text-[13px]">
                                    Giờ bắt đầu
                                  </div>
                                  <div className="flex-1">
                                    <DateTimePicker
                                      autoComplete="off"
                                      name={`${name}[${i}].Items[${k}].from`}
                                      selected={time.from}
                                      onChange={(date) => {
                                        setFieldValue(
                                          `${name}[${i}].Items[${k}].from`,
                                          date,
                                        );
                                      }}
                                      className={clsx(
                                        "!h-10 form-control !text-[13px] !rounded-[4px]",
                                      )}
                                      shouldCloseOnSelect={false}
                                      dateFormat="HH:mm"
                                      placeholderText="Từ"
                                      timeInputLabel="Thời gian"
                                      showTimeSelect
                                      showTimeSelectOnly
                                      timeFormat="HH:mm"
                                    />
                                  </div>
                                  <div className="flex gap-2">
                                    <div
                                      className="flex items-center justify-center w-[40px] h-[40px] cursor-pointer text-success bg-gray-100 rounded-[4px]"
                                      onClick={() => {
                                        dayHelpers.push(
                                          createTimeSlotItem(
                                            time.from
                                              ? moment(time.from)
                                                  .add(60, "minutes")
                                                  .toDate()
                                              : "",
                                          ),
                                        );
                                      }}
                                    >
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth="1.5"
                                        stroke="currentColor"
                                        className="w-[18px]"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M12 4.5v15m7.5-7.5h-15"
                                        />
                                      </svg>
                                    </div>
                                    <div
                                      className="flex items-center justify-center w-[40px] h-[40px] cursor-pointer text-danger bg-gray-100 rounded-[4px]"
                                      onClick={() => dayHelpers.remove(k)}
                                    >
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth="1.5"
                                        stroke="currentColor"
                                        className="w-[18px]"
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
                              ))}
                            </div>
                            {days[i].Items.length === 0 && (
                              <div
                                className={clsx(
                                  "bg-success inline-block text-white cursor-pointer rounded-[3px] text-[12px] px-2 py-px",
                                )}
                                onClick={() =>
                                  dayHelpers.push(createTimeSlotItem())
                                }
                              >
                                {emptyText}
                              </div>
                            )}
                          </div>
                        )}
                      />
                    </div>
                  )}
                </div>
              )}
            </Disclosure>
          ))}
        </div>
      )}
    />
  );
}

let init_HUY_LOP = 30;
let init_MO_LOP = 30;
let init_Minutes = 60;

function PickerClassAddEdit({ children, rowData }) {
  const queryClient = useQueryClient();

  const { AuthCrStockID } = useSelector(({ Auth }) => ({
    AuthCrStockID: Auth.CrStockID,
  }));

  const [visible, setVisible] = useState(false);
  const formikRef = useRef(null);
  let [initialValues, setInitialValues] = useState({
    ID: 0,
    CreateDate: "",
    Title: "",
    Desc: "",
    StockID: AuthCrStockID,
    TeacherID: null,
    MemberTotal: "",
    ProdIDs: "",
    Minutes: init_Minutes,
    TimeSlot: createDefaultWeekdays(),
    TimeSlotCustom: [],
    Order: "",
    HUY_LOP: init_HUY_LOP,
    MO_LOP: init_MO_LOP,
    SalaryJSON: normalizeSalary(null),
  });

  const userLevels = useQuery({
    queryKey: ["User.levels"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await CalendarCrud.getConfigName("User.levels");
      return (data?.[0]?.Value || "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
    },
    onSuccess: (names) => {
      const formik = formikRef.current;
      if (
        visible &&
        ["LUONG_THEO_CAP_BAC", "LUONG_THEO_CAP_BAC_THEO_GIO"].includes(
          formik?.values.SalaryJSON.Type,
        )
      ) {
        formik.setFieldValue(
          "SalaryJSON",
          normalizeSalary(formik.values.SalaryJSON, names),
        );
      }
    },
  });

  useEffect(() => {
    if (rowData) {
      const teacher = rowData.TeacherID
        ? window.top?.Info?.AllGroups?.flatMap((group) => group.Users || []).find(
            (user) => String(user.ID) === String(rowData.TeacherID),
          )
        : null;
      setInitialValues({
        ID: rowData?.ID,
        Title: rowData?.Title,
        CreateDate: moment(rowData.CreateDate, "YYYY-MM-DD HH:mm").toDate(),
        Desc: rowData?.Desc,
        StockID: rowData.StockID,
        TeacherID: rowData.TeacherID
          ? {
              value: rowData.TeacherID,
              label:
                teacher?.FullName ||
                rowData.Teacher?.FullName ||
                String(rowData.TeacherID),
            }
          : null,
        MemberTotal: rowData?.MemberTotal,
        ProdIDs:
          rowData.Prods && rowData.Prods.length > 0
            ? rowData.Prods.map((x) => ({
                value: x.ID,
                label: x.Title,
              }))
            : null,
        Minutes: rowData?.Minutes,
        TimeSlot: normalizeTimeSlot(rowData?.TimeSlot),
        TimeSlotCustom: normalizeCustomTimeSlot(
          getRecentCustomTimeSlot(rowData?.TimeSlotCustom),
        ),
        Order: rowData?.Order,
        HUY_LOP: rowData?.HUY_LOP || "",
        MO_LOP: rowData?.MO_LOP || "",
        SalaryJSON: normalizeSalary(rowData?.SalaryJSON, userLevels.data),
      });
    } else {
      setInitialValues({
        ID: 0,
        Title: "",
        CreateDate: "",
        Desc: "",
        StockID: AuthCrStockID,
        TeacherID: null,
        MemberTotal: "",
        ProdIDs: "",
        Minutes: init_Minutes,
        TimeSlot: ListClassRooms?.data || createDefaultWeekdays(),
        TimeSlotCustom: [],
        Order: "",
        HUY_LOP: init_HUY_LOP,
        MO_LOP: init_MO_LOP,
        SalaryJSON: normalizeSalary(null),
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  let ListClassRooms = useQuery({
    queryKey: ["ListClassRooms"],
    queryFn: async () => {
      let { data } = await CalendarCrud.getConfigName(`classroom`);
      let rs = createDefaultWeekdays();
      if (data && data.length > 0) {
        let result = JSON.parse(data[0].Value);
        if (result) {
          rs = normalizeTimeSlot(result);
        }
      }
      return rs;
    },
  });

  const onHide = () => {
    setVisible(false);
  };

  const onSalaryTypeChange = (option, salary, setFieldValue) => {
    setFieldValue(
      "SalaryJSON",
      normalizeSalary(
        {
          ...salary,
          Type: option?.value || "",
          MaxValue: option?.value === "LUONG_THEO_SO_HOC_VIEN" ? 250000 : null,
          TimeRanges: [
            "LUONG_THEO_GIO",
            "LUONG_THEO_CAP_BAC_THEO_GIO",
          ].includes(option?.value)
            ? [createSalaryTimeRange()]
            : [],
        },
        userLevels.data,
      ),
    );
  };

  const addEditMutation = useMutation({
    mutationFn: async (body) => {
      let rs = await CalendarCrud.addEditCalendarClass(body);
      await queryClient.invalidateQueries({ queryKey: ["CalendarClass"] });
      return rs;
    },
  });

  const onSubmit = (values, { resetForm }) => {
    let newValues = {
      ...values,
      TeacherID: values.TeacherID?.value || "",
      ProdIDs: values.ProdIDs.map((x) => x.value).toString(),
      TimeSlot: serializeTimeSlot(values.TimeSlot),
      TimeSlotCustom:
        values.TimeSlotCustom?.length > 0
          ? values.TimeSlotCustom.filter((item) => item.DateFrom && item.DateTo)
              .map((item) => ({
                ...item,
                DateFrom: moment(item.DateFrom).format("YYYY-MM-DD"),
                DateTo: moment(item.DateTo).format("YYYY-MM-DD"),
                TimeSlot: serializeTimeSlot(item.TimeSlot),
              }))
              .filter((item) => item.DateFrom && item.DateTo)
          : [],
      CreateDate: values?.CreateDate
        ? moment(values?.CreateDate).format("YYYY-MM-DD HH:mm")
        : "",
      Order: values?.Order ? Number(values?.Order) : 0,
      SalaryJSON: values.SalaryJSON.Type
        ? JSON.stringify({
            ...values.SalaryJSON,
            Type: values.SalaryJSON.Type,
            Value: [
              "LUONG_THEO_GIO",
              "LUONG_THEO_CAP_BAC",
              "LUONG_THEO_CAP_BAC_THEO_GIO",
            ].includes(values.SalaryJSON.Type)
              ? null
              : Number(values.SalaryJSON.Value),
            Levels:
              values.SalaryJSON.Type === "LUONG_THEO_CAP_BAC"
                ? values.SalaryJSON.Levels.map((item) => ({
                    Name: item.Name,
                    Value: Number(item.Value),
                  }))
                : [],
            MaxValue:
              values.SalaryJSON.Type === "LUONG_THEO_SO_HOC_VIEN"
                ? Number(values.SalaryJSON.MaxValue)
                : null,
            TimeRanges: [
              "LUONG_THEO_GIO",
              "LUONG_THEO_CAP_BAC_THEO_GIO",
            ].includes(values.SalaryJSON.Type)
              ? values.SalaryJSON.TimeRanges.map((item) => ({
                  ...item,
                  From: item.From ? moment(item.From).format("HH:mm") : "",
                  To: item.To ? moment(item.To).format("HH:mm") : "",
                  Value:
                    values.SalaryJSON.Type === "LUONG_THEO_CAP_BAC_THEO_GIO"
                      ? null
                      : Number(item.Value),
                  ...(values.SalaryJSON.Type === "LUONG_THEO_CAP_BAC_THEO_GIO"
                    ? {
                        Days: (
                          item.Days ?? salaryWeekdays.map((day) => day.value)
                        ).map(Number),
                        Levels: item.Levels.map((level) => ({
                          Name: level.Name,
                          Value: Number(level.Value),
                        })),
                      }
                    : {}),
                }))
              : null,
          })
        : null,
    };

    addEditMutation.mutate(
      { arr: [newValues] },
      {
        onSuccess: (data) => {
          resetForm();
          window?.top?.toastr?.success("Thêm mới thành công.", "", {
            timeOut: 200,
          });
          onHide();
        },
      },
    );
  };

  return (
    <>
      {children({
        open: () => setVisible(true),
      })}
      {visible &&
        createPortal(
          <Modal
            size="md"
            dialogClassName="modal-max-sm modal-content-right"
            show={visible}
            onHide={onHide}
            scrollable={true}
          >
            <Formik
              innerRef={formikRef}
              initialValues={initialValues}
              validationSchema={AddEditSchema}
              onSubmit={onSubmit}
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
                  <>
                    <Form className="h-100 d-flex flex-column font-title">
                      <Modal.Header className="open-close" closeButton>
                        <Modal.Title className="text-uppercase">
                          {initialValues?.ID
                            ? "Chỉnh sửa lớp học"
                            : "Thêm mới lớp học"}
                        </Modal.Title>
                      </Modal.Header>
                      <Modal.Body>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Tên lớp học</div>
                          <div>
                            <input
                              name="Title"
                              value={values.Title}
                              className={clsx(
                                "form-control !text-[14px] !rounded-[4px]",
                                errors?.Title &&
                                  touched?.Title &&
                                  "is-invalid solid-invalid",
                              )}
                              placeholder="Nhập tên lớp"
                              onChange={handleChange}
                              onBlur={handleBlur}
                              autoComplete="off"
                            ></input>
                          </div>
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Cơ sở</div>
                          <SelectStocks
                            className={`select-control ${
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
                              setFieldValue(
                                "StockID",
                                option ? option.value : "",
                              );
                            }}
                            menuPosition="fixed"
                            onBlur={handleBlur}
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Số học viên tối đa</div>
                          <NumericFormat
                            allowLeadingZeros
                            name="MemberTotal"
                            value={values.MemberTotal}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.MemberTotal &&
                                touched?.MemberTotal &&
                                "is-invalid solid-invalid",
                            )}
                            placeholder="Nhập số học viên"
                            onValueChange={(val) =>
                              setFieldValue("MemberTotal", val.value)
                            }
                            autoComplete="off"
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Thời gian ( Số phút )</div>
                          <NumericFormat
                            allowLeadingZeros
                            name="Minutes"
                            value={values.Minutes}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.Minutes &&
                                touched?.Minutes &&
                                "is-invalid solid-invalid",
                            )}
                            placeholder="Nhập số phút"
                            onValueChange={(val) =>
                              setFieldValue("Minutes", val.floatValue)
                            }
                            autoComplete="off"
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">
                            Đặt lịch trước ( Số phút )
                          </div>
                          <NumericFormat
                            allowLeadingZeros
                            name="MO_LOP"
                            value={values.MO_LOP}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.MO_LOP &&
                                touched?.MO_LOP &&
                                "is-invalid solid-invalid",
                            )}
                            placeholder="Nhập số phút"
                            onValueChange={(val) =>
                              setFieldValue("MO_LOP", val.floatValue)
                            }
                            autoComplete="off"
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">
                            Huỷ lịch trước ( Số phút )
                          </div>
                          <NumericFormat
                            allowLeadingZeros
                            name="HUY_LOP"
                            value={values.HUY_LOP}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.HUY_LOP &&
                                touched?.HUY_LOP &&
                                "is-invalid solid-invalid",
                            )}
                            placeholder="Nhập số phút"
                            onValueChange={(val) =>
                              setFieldValue("HUY_LOP", val.floatValue)
                            }
                            autoComplete="off"
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <label htmlFor="class-teacher" className="mb-px">
                            Giáo viên / Huấn luyện viên
                          </label>
                          <SelectStaffs
                            inputId="class-teacher"
                            name="TeacherID"
                            className="select-control select-control-sm"
                            classNamePrefix="select"
                            value={values.TeacherID}
                            isSearchable
                            isClearable
                            placeholder="Chọn Giáo viên / huấn luyện viên"
                            components={{}}
                            noOptionsMessage={({ inputValue }) =>
                              !inputValue
                                ? "Không có Giáo viên / huấn luyện viên"
                                : "Không tìm thấy Giáo viên / huấn luyện viên"
                            }
                            onChange={(option) =>
                              setFieldValue("TeacherID", option || null)
                            }
                            onBlur={handleBlur}
                            menuPlacement="bottom"
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                          />
                        </div>
                        <div className="mb-3.5 overflow-hidden rounded-[6px] border">
                          <div className="flex items-center gap-3 border-b px-3.5 py-2.5 bg-gray-50">
                            <div className="flex shrink-0 items-center justify-center rounded-[6px]">
                              <Banknote
                                size={22}
                                strokeWidth={1.8}
                                aria-hidden="true"
                              />
                            </div>
                            <div className="font-medium">Lương giáo viên</div>
                          </div>
                          <div className="px-3.5 py-4">
                            <div className="mb-px">Loại lương</div>
                            <Select
                              inputId="teacher-salary-type"
                              name="SalaryJSON.Type"
                              className="select-control select-control-sm"
                              classNamePrefix="select"
                              options={salaryTypes}
                              value={
                                salaryTypes.find(
                                  (item) =>
                                    item.value === values.SalaryJSON.Type,
                                ) || null
                              }
                              onChange={(option) =>
                                onSalaryTypeChange(
                                  option,
                                  values.SalaryJSON,
                                  setFieldValue,
                                )
                              }
                              onBlur={handleBlur}
                              placeholder="Chọn loại lương"
                              isClearable={false}
                              isSearchable={false}
                              menuPosition="fixed"
                            />
                            {values.SalaryJSON.Type &&
                              ![
                                "LUONG_THEO_GIO",
                                "LUONG_THEO_CAP_BAC",
                                "LUONG_THEO_CAP_BAC_THEO_GIO",
                              ].includes(values.SalaryJSON.Type) && (
                                <>
                                  <div className="mt-3 mb-px">
                                    {values.SalaryJSON.Type === "LUONG_CO_DINH"
                                      ? "Mức lương (VNĐ/buổi)"
                                      : "Mức lương (VNĐ/học viên/buổi)"}
                                  </div>
                                  <NumericFormat
                                    name="SalaryJSON.Value"
                                    value={values.SalaryJSON.Value}
                                    thousandSeparator=","
                                    allowNegative={false}
                                    decimalScale={0}
                                    className={clsx(
                                      "form-control !text-[14px] !rounded-[4px]",
                                      errors.SalaryJSON?.Value &&
                                        touched.SalaryJSON?.Value &&
                                        "is-invalid solid-invalid",
                                    )}
                                    placeholder="Nhập mức lương"
                                    onValueChange={(val) =>
                                      setFieldValue(
                                        "SalaryJSON.Value",
                                        val.floatValue ?? "",
                                      )
                                    }
                                    onBlur={handleBlur}
                                    autoComplete="off"
                                  />
                                  {errors.SalaryJSON?.Value &&
                                    touched.SalaryJSON?.Value && (
                                      <div className="text-danger text-[12px] mt-1">
                                        {errors.SalaryJSON.Value}
                                      </div>
                                    )}
                                </>
                              )}
                            {values.SalaryJSON.Type ===
                              "LUONG_THEO_CAP_BAC" && (
                              <div className="mt-3">
                                {userLevels.isLoading ? (
                                  <div role="status">
                                    Đang tải danh sách cấp bậc...
                                  </div>
                                ) : userLevels.isError ? (
                                  <div role="alert" className="text-danger">
                                    Không thể tải danh sách cấp bậc.
                                    <button
                                      type="button"
                                      className="ml-2 underline"
                                      onClick={() => userLevels.refetch()}
                                    >
                                      Thử lại
                                    </button>
                                  </div>
                                ) : values.SalaryJSON.Levels.length === 0 ? (
                                  <div>Chưa có cấu hình cấp bậc.</div>
                                ) : (
                                  values.SalaryJSON.Levels.map(
                                    (level, index) => (
                                      <div
                                        key={index}
                                        className="mb-3 last:!mb-0"
                                      >
                                        <label
                                          htmlFor={`salary-level-${index}`}
                                          className="mb-px"
                                        >
                                          {level.Name} (VNĐ/buổi)
                                        </label>
                                        <NumericFormat
                                          id={`salary-level-${index}`}
                                          name={`SalaryJSON.Levels[${index}].Value`}
                                          value={level.Value}
                                          thousandSeparator=","
                                          allowNegative={false}
                                          decimalScale={0}
                                          className="form-control !text-[14px] !rounded-[4px]"
                                          placeholder="Nhập mức lương"
                                          onValueChange={(val) =>
                                            setFieldValue(
                                              `SalaryJSON.Levels[${index}].Value`,
                                              val.floatValue ?? "",
                                            )
                                          }
                                          onBlur={handleBlur}
                                          autoComplete="off"
                                        />
                                      </div>
                                    ),
                                  )
                                )}
                              </div>
                            )}
                            {[
                              "LUONG_THEO_GIO",
                              "LUONG_THEO_CAP_BAC_THEO_GIO",
                            ].includes(values.SalaryJSON.Type) && (
                              <FieldArray name="SalaryJSON.TimeRanges">
                                {(arrayHelpers) => (
                                  <div className="mt-3">
                                    <div className="flex items-center justify-between mb-2">
                                      <div>Khung giờ và mức lương</div>
                                      <button
                                        type="button"
                                        className="flex items-center gap-1 rounded-[4px] bg-success px-2 py-1 text-[12px] text-white"
                                        onClick={() =>
                                          arrayHelpers.push({
                                            ...createSalaryTimeRange(),
                                            ...(values.SalaryJSON.Type ===
                                            "LUONG_THEO_CAP_BAC_THEO_GIO"
                                              ? {
                                                  Days: salaryWeekdays.map(
                                                    (day) => day.value,
                                                  ),
                                                  Levels: normalizeSalaryLevels(
                                                    userLevels.data || [],
                                                  ),
                                                }
                                              : {}),
                                          })
                                        }
                                      >
                                        <Plus size={14} />
                                        Thêm khung giờ
                                      </button>
                                    </div>
                                    <div>
                                      {values.SalaryJSON.TimeRanges.map(
                                        (item, index) => (
                                          <div
                                            key={index}
                                            className={clsx(
                                              "mb-2 grid items-end gap-2 last:!mb-0",
                                              values.SalaryJSON.Type ===
                                                "LUONG_THEO_CAP_BAC_THEO_GIO"
                                                ? "grid-cols-[1fr_1fr_36px] rounded-[4px] border p-3"
                                                : "grid-cols-[1fr_1fr_1.4fr_36px]",
                                            )}
                                          >
                                            <div>
                                              <div className="mb-px text-[12px]">
                                                Từ giờ
                                              </div>
                                              <DateTimePicker
                                                autoComplete="off"
                                                name={`SalaryJSON.TimeRanges[${index}].From`}
                                                selected={item.From}
                                                onChange={(date) =>
                                                  setFieldValue(
                                                    `SalaryJSON.TimeRanges[${index}].From`,
                                                    date,
                                                  )
                                                }
                                                className="form-control !h-10 !rounded-[4px] !text-[13px]"
                                                dateFormat="HH:mm"
                                                placeholderText="Từ giờ"
                                                timeInputLabel="Thời gian"
                                                showTimeSelect
                                                showTimeSelectOnly
                                                timeFormat="HH:mm"
                                              />
                                            </div>
                                            <div>
                                              <div className="mb-px text-[12px]">
                                                Đến giờ
                                              </div>
                                              <DateTimePicker
                                                autoComplete="off"
                                                name={`SalaryJSON.TimeRanges[${index}].To`}
                                                selected={item.To}
                                                onChange={(date) =>
                                                  setFieldValue(
                                                    `SalaryJSON.TimeRanges[${index}].To`,
                                                    date,
                                                  )
                                                }
                                                className="form-control !h-10 !rounded-[4px] !text-[13px]"
                                                dateFormat="HH:mm"
                                                placeholderText="Đến giờ"
                                                timeInputLabel="Thời gian"
                                                showTimeSelect
                                                showTimeSelectOnly
                                                timeFormat="HH:mm"
                                              />
                                            </div>
                                            {values.SalaryJSON.Type ===
                                              "LUONG_THEO_GIO" && (
                                              <div>
                                                <div className="mb-px text-[12px]">
                                                  Số tiền (VNĐ)
                                                </div>
                                                <NumericFormat
                                                  name={`SalaryJSON.TimeRanges[${index}].Value`}
                                                  value={item.Value}
                                                  thousandSeparator=","
                                                  allowNegative={false}
                                                  decimalScale={0}
                                                  className="form-control !h-10 !rounded-[4px] !text-[13px]"
                                                  placeholder="Nhập số tiền"
                                                  onValueChange={(val) =>
                                                    setFieldValue(
                                                      `SalaryJSON.TimeRanges[${index}].Value`,
                                                      val.floatValue ?? "",
                                                    )
                                                  }
                                                  autoComplete="off"
                                                />
                                              </div>
                                            )}
                                            <button
                                              type="button"
                                              className="flex !h-10 w-9 items-center justify-center rounded-[4px] bg-gray-100 text-danger"
                                              title="Xóa khung giờ"
                                              onClick={() =>
                                                arrayHelpers.remove(index)
                                              }
                                            >
                                              <Trash2 size={17} />
                                            </button>
                                            {values.SalaryJSON.Type ===
                                              "LUONG_THEO_CAP_BAC_THEO_GIO" && (
                                              <div className="col-span-3">
                                                <div className="mb-3">
                                                  <label
                                                    htmlFor={`salary-range-${index}-days`}
                                                    className="mb-px"
                                                  >
                                                    Thứ áp dụng
                                                  </label>
                                                  <Select
                                                    inputId={`salary-range-${index}-days`}
                                                    name={`SalaryJSON.TimeRanges[${index}].Days`}
                                                    className="select-control select-control-sm"
                                                    classNamePrefix="select"
                                                    options={salaryWeekdays}
                                                    value={salaryWeekdays.filter(
                                                      (day) =>
                                                        (item.Days || []).some(
                                                          (value) =>
                                                            Number(value) ===
                                                            day.value,
                                                        ),
                                                    )}
                                                    onChange={(options) =>
                                                      setFieldValue(
                                                        `SalaryJSON.TimeRanges[${index}].Days`,
                                                        (options || []).map(
                                                          (day) => day.value,
                                                        ),
                                                      )
                                                    }
                                                    onBlur={handleBlur}
                                                    placeholder="Chọn thứ áp dụng"
                                                    isMulti
                                                    closeMenuOnSelect={false}
                                                    menuPosition="fixed"
                                                  />
                                                </div>
                                                {userLevels.isLoading ? (
                                                  <div role="status">
                                                    Đang tải danh sách cấp
                                                    bậc...
                                                  </div>
                                                ) : userLevels.isError ? (
                                                  <div
                                                    role="alert"
                                                    className="text-danger"
                                                  >
                                                    Không thể tải danh sách cấp
                                                    bậc.
                                                    <button
                                                      type="button"
                                                      className="ml-2 underline"
                                                      onClick={() =>
                                                        userLevels.refetch()
                                                      }
                                                    >
                                                      Thử lại
                                                    </button>
                                                  </div>
                                                ) : item.Levels.length === 0 ? (
                                                  <div>
                                                    Chưa có cấu hình cấp bậc.
                                                  </div>
                                                ) : (
                                                  item.Levels.map(
                                                    (level, levelIndex) => (
                                                      <div
                                                        key={level.Name}
                                                        className="mb-3 last:!mb-0"
                                                      >
                                                        <label
                                                          htmlFor={`salary-range-${index}-level-${levelIndex}`}
                                                          className="mb-px"
                                                        >
                                                          {level.Name} (VNĐ/giờ)
                                                        </label>
                                                        <NumericFormat
                                                          id={`salary-range-${index}-level-${levelIndex}`}
                                                          name={`SalaryJSON.TimeRanges[${index}].Levels[${levelIndex}].Value`}
                                                          value={level.Value}
                                                          thousandSeparator=","
                                                          allowNegative={false}
                                                          decimalScale={0}
                                                          className="form-control !text-[14px] !rounded-[4px]"
                                                          placeholder="Nhập mức lương"
                                                          onValueChange={(
                                                            val,
                                                          ) =>
                                                            setFieldValue(
                                                              `SalaryJSON.TimeRanges[${index}].Levels[${levelIndex}].Value`,
                                                              val.floatValue ??
                                                                "",
                                                            )
                                                          }
                                                          onBlur={handleBlur}
                                                          autoComplete="off"
                                                        />
                                                      </div>
                                                    ),
                                                  )
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        ),
                                      )}
                                      {values.SalaryJSON.TimeRanges.length ===
                                        0 && (
                                        <div className="rounded-[4px] border border-dashed p-3 text-center text-[13px] text-muted">
                                          Chưa có khung giờ. Nhấn “Thêm khung
                                          giờ” để cấu hình.
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </FieldArray>
                            )}
                            {values.SalaryJSON.Type ===
                              "LUONG_THEO_SO_HOC_VIEN" && (
                              <>
                                <div className="mt-3 mb-px">
                                  Lương tối đa (VNĐ/buổi)
                                </div>
                                <NumericFormat
                                  name="SalaryJSON.MaxValue"
                                  value={values.SalaryJSON.MaxValue}
                                  thousandSeparator=","
                                  allowNegative={false}
                                  decimalScale={0}
                                  className={clsx(
                                    "form-control !text-[14px] !rounded-[4px]",
                                    errors.SalaryJSON?.MaxValue &&
                                      touched.SalaryJSON?.MaxValue &&
                                      "is-invalid solid-invalid",
                                  )}
                                  placeholder="Nhập lương tối đa"
                                  onValueChange={(val) =>
                                    setFieldValue(
                                      "SalaryJSON.MaxValue",
                                      val.floatValue ?? "",
                                    )
                                  }
                                  onBlur={handleBlur}
                                  autoComplete="off"
                                />
                                {errors.SalaryJSON?.MaxValue &&
                                  touched.SalaryJSON?.MaxValue && (
                                    <div className="text-danger text-[12px] mt-1">
                                      {errors.SalaryJSON.MaxValue}
                                    </div>
                                  )}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Dịch vụ thẻ</div>
                          <SelectProdServiceCard
                            isMulti
                            className={`select-control select-control-sm ${
                              errors.ProdIDs && touched.ProdIDs
                                ? "is-invalid solid-invalid"
                                : ""
                            }`}
                            classNamePrefix="select"
                            value={values.ProdIDs}
                            isSearchable
                            name="ProdIDs"
                            placeholder="Chọn dịch vụ thẻ"
                            onChange={(option) => {
                              setFieldValue("ProdIDs", option);
                            }}
                            menuPosition="fixed"
                            onBlur={handleBlur}
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="flex items-end justify-between mb-2">
                            <div>Thời gian học</div>
                            <PickerClassCustomTimeSlot
                              values={values}
                              setFieldValue={setFieldValue}
                              createCustomTimeSlot={createCustomTimeSlot}
                              cloneCustomTimeSlot={cloneCustomTimeSlot}
                              TimeSlotEditorComponent={TimeSlotEditor}
                            >
                              {({ open }) => (
                                <div
                                  className="bg-gray-900 inline-block text-white cursor-pointer rounded-[3px] text-[12px] px-2 py-1"
                                  onClick={open}
                                >
                                  Cấu hình riêng theo tuần{" "}
                                  {values.TimeSlotCustom.length > 0
                                    ? `(${values.TimeSlotCustom.length})`
                                    : ""}
                                </div>
                              )}
                            </PickerClassCustomTimeSlot>
                          </div>

                          <TimeSlotEditor
                            name="TimeSlot"
                            values={values.TimeSlot}
                            setFieldValue={setFieldValue}
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Mô tả</div>
                          <textarea
                            name="Desc"
                            value={values.Desc}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                            )}
                            placeholder="Nhập mô tả"
                            autoComplete="off"
                            onChange={handleChange}
                            onBlur={handleBlur}
                          />
                        </div>
                        <div className="mb-3.5 last:mb-0">
                          <div className="mb-px">Vị trí</div>
                          <NumericFormat
                            allowLeadingZeros={true}
                            name="Order"
                            value={values.Order}
                            className={clsx(
                              "form-control !text-[14px] !rounded-[4px]",
                              errors?.Order &&
                                touched?.Order &&
                                "is-invalid solid-invalid",
                            )}
                            placeholder="Nhập vị trí"
                            onValueChange={(val) =>
                              setFieldValue("Order", val.value)
                            }
                            autoComplete="off"
                          />
                        </div>
                      </Modal.Body>
                      <Modal.Footer className="justify-content-between">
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
                            className={`btn btn-sm btn-primary flex-1 ${
                              addEditMutation.isLoading
                                ? "spinner spinner-white spinner-right"
                                : ""
                            } w-auto my-0 mr-0 h-auto`}
                            disabled={
                              addEditMutation.isLoading ||
                              ([
                                "LUONG_THEO_CAP_BAC",
                                "LUONG_THEO_CAP_BAC_THEO_GIO",
                              ].includes(values.SalaryJSON.Type) &&
                                (userLevels.isLoading || userLevels.isError))
                            }
                          >
                            {initialValues?.ID ? "Lưu thay đổi" : "Thêm mới"}
                          </button>
                        </div>
                      </Modal.Footer>
                    </Form>
                  </>
                );
              }}
            </Formik>
          </Modal>,
          document.body,
        )}
    </>
  );
}

export default PickerClassAddEdit;
