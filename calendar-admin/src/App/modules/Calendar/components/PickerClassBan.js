import { Formik, Form, Field, FieldArray } from "formik";
import React, { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import clsx from "clsx";
import * as Yup from "yup";
import { useMutation, useQuery, useQueryClient } from "react-query";
import CalendarCrud from "../_redux/CalendarCrud";
import {
  X,
  Trash2,
  Plus,
  ChevronDown,
  Calendar,
  Clock,
  BookOpen,
} from "lucide-react";

import SelectOsClass from "../../../../components/Select/SelectOsClass/SelectOsClass";
import DatePicker from "react-datepicker";
import vi from "date-fns/locale/vi";
import moment from "moment";

const AddEditSchema = Yup.object().shape({});

function PickerClassBan({ children, rowData }) {
  const queryClient = useQueryClient();

  const { AuthCrStockID } = useSelector(({ Auth }) => ({
    AuthCrStockID: Auth.CrStockID,
  }));

  const [visible, setVisible] = useState(false);
  let [initialValues, setInitialValues] = useState({
    Items: [
      {
        Classes: [],
        Dates: [
          {
            date: "",
            times: [{ start: "", end: "" }],
          },
        ],
      },
    ],
  });

  let BanClass = useQuery({
    queryKey: ["BanClass", visible],
    queryFn: async () => {
      let { data } = await CalendarCrud.getConfigName(`camlophoc`);

      let rs = null;
      if (data && data.length > 0) {
        rs = data[0].Value ? JSON.parse(data[0].Value) : [];
      }
      return rs;
    },
    onSettled: (data) => {
      let index = data?.findIndex((x) => x.StockID === Number(AuthCrStockID));
      if (index > -1) {
        let currentData = data[index].BanClasses || [];

        const thresholdDate = moment()
          .add(15, "days")
          .startOf("day");
        console.log(currentData)
        setInitialValues({
          Items: currentData
            .map((item) => ({
              Classes: item.Classes.map((cls) => ({
                label: cls.Title,
                value: cls.ID,
              })),
              Dates: item.Dates.map((dateObj) => ({
                ...dateObj,
                date: dateObj.date
                  ? moment(dateObj.date, "YYYY-MM-DD").toDate()
                  : null,
                times: dateObj.times.map((time) => ({
                  start: time.start
                    ? moment(time.start, "HH:mm").toDate()
                    : null,
                  end: time.end ? moment(time.end, "HH:mm").toDate() : null,
                })),
              })).filter(
                (item) => item.date ? moment().diff(moment(item.date), "days") < 15 : true,
              ),
            }))
            .filter((item) => {
              // Nếu không có ngày nào thì giữ lại
              if (!item.Dates || item.Dates.length === 0) return true;

              const isAllAfter15Days = item.Dates.every((dateObj) => {
                if (!dateObj.date) return false; // Bỏ qua nếu chưa điền ngày

                // Dùng moment parse ngày được chọn và đưa về đầu ngày để so sánh
                const selectedDate = moment(dateObj.date, "YYYY-MM-DD").startOf(
                  "day",
                );
                return selectedDate.isAfter(thresholdDate);
              });

              // Nếu tất cả đều sau 15 ngày -> loại bỏ (trả về false)
              // Nếu có ít nhất 1 ngày nhỏ hoặc bằng 15 ngày -> giữ lại (trả về true)
              return !isAllAfter15Days;
            }),
        });
      } else {
        setInitialValues({
          Items: [
            {
              Classes: [],
              Dates: [
                {
                  date: "",
                  times: [{ start: "", end: "" }],
                },
              ],
            },
          ],
        });
      }
    },
    enabled: visible,
  });

  const onHide = () => setVisible(false);

  const addEditMutation = useMutation({
    mutationFn: async (body) => {
      let { data } = await CalendarCrud.getConfigName(`camlophoc`);
      let currentData = [];
      if (data && data.length > 0) {
        currentData = data[0].Value ? JSON.parse(data[0].Value) : [];
      }
      let index = currentData.findIndex(
        (x) => x.StockID === Number(AuthCrStockID),
      );
      if (index > -1) {
        currentData[index].BanClasses = body;
      } else {
        currentData.push({
          StockID: Number(AuthCrStockID),
          BanClasses: body,
        });
      }
      let rs = await CalendarCrud.saveConfigName("camlophoc", currentData);
      await BanClass.refetch();
      return rs;
    },
  });

  const onSubmit = (values, { resetForm }) => {
    let newValues = values.Items.filter(
      (x) => x.Classes && x.Classes.length > 0,
    ).map((item) => {
      let newItem = {
        ...item,
        Classes: item.Classes.map((cls) => ({
          Title: cls.label,
          ID: cls.value,
        })),
      };
      newItem.Dates = newItem.Dates.map((dateObj) => {
        let newDateObj = {
          ...dateObj,
          date: dateObj.date ? moment(dateObj.date).format("YYYY-MM-DD") : null,
        };
        newDateObj.times = newDateObj.times
          .filter((time) => time.start && time.end)
          .map((time) => ({
            start: moment(time.start).format("HH:mm"),
            end: moment(time.end).format("HH:mm"),
          }));
        return newDateObj;
      });
      return newItem;
    });

    addEditMutation.mutate(newValues, {
      onSuccess: (data) => {
        window?.top?.toastr?.success("Cập nhật thành công.", "", {
          timeOut: 200,
        });
        onHide();
      },
    });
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
                  <Form className="h-100 d-flex flex-column">
                    <Modal.Header className="open-close" closeButton>
                      <Modal.Title className="text-uppercase">
                        Cài đặt cấm lịch lớp học
                      </Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                      <div>
                        <FieldArray name="Items">
                          {({ push: pushItem, remove: removeItem }) => (
                            <div className="space-y-6">
                              {values.Items.map((item, itemIndex) => (
                                <div
                                  key={itemIndex}
                                  className="flex flex-col gap-4 p-5 bg-white border border-gray-200 shadow-sm rounded-xl"
                                >
                                  {/* --- LỚP HỌC (LEVEL 1) --- */}
                                  <div className="flex items-center justify-between">
                                    <label className="flex items-end gap-2 mb-0 text-sm font-semibold text-gray-800 uppercase">
                                      <BookOpen
                                        size={18}
                                        className="text-blue-500"
                                      />
                                      Lớp học
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => removeItem(itemIndex)}
                                      className="flex items-center justify-center gap-1 !w-10 !h-10 font-medium text-red-500 transition-colors rounded hover:text-red-700 hover:bg-red-50"
                                    >
                                      <Trash2 size={20} />
                                    </button>
                                  </div>

                                  {/* Subject Selector Mockup */}
                                  <div>
                                    <SelectOsClass
                                      options={[
                                        {
                                          label: "Tất cả lớp học",
                                          value: "-1",
                                        },
                                      ]}
                                      className={clsx(
                                        "select-control select-control-md",
                                        errors.Items &&
                                          errors.Items[itemIndex] &&
                                          errors.Items[itemIndex].Classes &&
                                          touched.Items &&
                                          touched.Items[itemIndex] &&
                                          touched.Items[itemIndex].Classes &&
                                          "is-invalid solid-invalid",
                                      )}
                                      name={`Items.${itemIndex}.Classes`}
                                      value={item.Classes}
                                      onChange={(selected) => {
                                        if (!selected) {
                                          setFieldValue(
                                            `Items.${itemIndex}.Classes`,
                                            [],
                                          );
                                          return;
                                        }

                                        const values = Array.isArray(selected)
                                          ? selected
                                          : [selected];

                                        const hasAll = values.some(
                                          (x) => x.value === "-1",
                                        );
                                        const hasOther = values.some(
                                          (x) => x.value !== "-1",
                                        );

                                        let finalValues = values;

                                        if (hasAll && hasOther) {
                                          // nếu user vừa chọn "-1" khi đã có item khác
                                          const lastSelected =
                                            values[values.length - 1];

                                          if (lastSelected.value === "-1") {
                                            // chọn "Tất cả" sau cùng → chỉ giữ -1
                                            finalValues = values.filter(
                                              (x) => x.value === "-1",
                                            );
                                          } else {
                                            // chọn item khác khi đang có "-1" → xoá -1
                                            finalValues = values.filter(
                                              (x) => x.value !== "-1",
                                            );
                                          }
                                        }

                                        setFieldValue(
                                          `Items.${itemIndex}.Classes`,
                                          finalValues,
                                        );
                                      }}
                                      placeholder="Chọn lớp học"
                                      isMulti
                                    />
                                  </div>

                                  {/* --- DANH SÁCH NGÀY (LEVEL 2) --- */}
                                  <FieldArray name={`Items.${itemIndex}.Dates`}>
                                    {({
                                      push: pushDate,
                                      remove: removeDate,
                                    }) => (
                                      <>
                                        {item.Dates && item.Dates.length > 0 && (
                                          <div className="space-y-5">
                                            {item.Dates.map(
                                              (dateObj, dateIndex) => (
                                                <div
                                                  key={dateIndex}
                                                  className="relative flex flex-col gap-5 pl-6 border-l-2 border-blue-200/60"
                                                >
                                                  {/* Tiêu đề Ngày + Xóa Ngày */}
                                                  <div className="flex items-center gap-3">
                                                    <div className="relative flex-1">
                                                      <div className="absolute inset-y-0 z-[1] flex items-center pl-3 text-gray-400 pointer-events-none right-4">
                                                        <Calendar size={18} />
                                                      </div>
                                                      <DatePicker
                                                        //minDate={moment().toDate()}
                                                        locale={vi}
                                                        selected={
                                                          dateObj.date
                                                            ? new Date(
                                                                dateObj.date,
                                                              )
                                                            : null
                                                        }
                                                        onChange={(date) =>
                                                          setFieldValue(
                                                            `Items.${itemIndex}.Dates.${dateIndex}.date`,
                                                            date,
                                                          )
                                                        }
                                                        className="!h-11 form-control !rounded-[4px] !text-[14px] !pr-[40px]"
                                                        shouldCloseOnSelect={
                                                          true
                                                        }
                                                        dateFormat="dd/MM/yyyy"
                                                        placeholderText="Chọn từ ngày"
                                                      />
                                                    </div>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        removeDate(dateIndex)
                                                      }
                                                      className="flex items-center justify-center flex-shrink-0 text-gray-400 transition-all border border-transparent rounded-md !w-10 h-11 hover:text-red-500 hover:bg-red-50 hover:border-red-100"
                                                      title="Xóa ngày này"
                                                    >
                                                      <Trash2 size={20} />
                                                    </button>
                                                  </div>

                                                  {/* --- DANH SÁCH KHUNG GIỜ (LEVEL 3) --- */}
                                                  <FieldArray
                                                    name={`Items.${itemIndex}.Dates.${dateIndex}.times`}
                                                  >
                                                    {({
                                                      push: pushTime,
                                                      remove: removeTime,
                                                    }) => (
                                                      <>
                                                        {dateObj.times &&
                                                          dateObj.times.length >
                                                            0 && (
                                                            <div className="flex flex-col gap-5">
                                                              {dateObj.times.map(
                                                                (
                                                                  time,
                                                                  timeIndex,
                                                                ) => (
                                                                  <div
                                                                    key={
                                                                      timeIndex
                                                                    }
                                                                    className="relative flex items-center gap-3 pl-8 border-l-2 border-indigo-100 group"
                                                                  >
                                                                    {/* Đường kẻ ngang nối lồng (Visual guide) */}
                                                                    <div className="absolute left-0 w-6 border-t-2 border-indigo-100 top-1/2"></div>

                                                                    <div className="flex flex-1 gap-3">
                                                                      <div className="relative flex-1">
                                                                        <DatePicker
                                                                          locale={
                                                                            vi
                                                                          }
                                                                          selected={
                                                                            time.start
                                                                              ? new Date(
                                                                                  time.start,
                                                                                )
                                                                              : null
                                                                          }
                                                                          onChange={(
                                                                            date,
                                                                          ) =>
                                                                            setFieldValue(
                                                                              `Items.${itemIndex}.Dates.${dateIndex}.times.${timeIndex}.start`,
                                                                              date,
                                                                            )
                                                                          }
                                                                          className="!h-10 form-control !rounded-[4px] !text-[13px]"
                                                                          shouldCloseOnSelect={
                                                                            true
                                                                          }
                                                                          placeholderText="Chọn giờ"
                                                                          showTimeSelect
                                                                          showTimeSelectOnly
                                                                          timeIntervals={
                                                                            5
                                                                          }
                                                                          timeCaption="Giờ"
                                                                          dateFormat="HH:mm"
                                                                        />
                                                                        <span className="absolute -top-3 left-2 bg-white px-1.5 text-[10px] text-gray-500 border border-gray-100 rounded">
                                                                          Từ giờ
                                                                        </span>
                                                                      </div>

                                                                      <div className="relative flex-1">
                                                                        <DatePicker
                                                                          locale={
                                                                            vi
                                                                          }
                                                                          selected={
                                                                            time.end
                                                                              ? new Date(
                                                                                  time.end,
                                                                                )
                                                                              : null
                                                                          }
                                                                          onChange={(
                                                                            date,
                                                                          ) =>
                                                                            setFieldValue(
                                                                              `Items.${itemIndex}.Dates.${dateIndex}.times.${timeIndex}.end`,
                                                                              date,
                                                                            )
                                                                          }
                                                                          className="!h-10 form-control !rounded-[4px] !text-[13px]"
                                                                          shouldCloseOnSelect={
                                                                            true
                                                                          }
                                                                          placeholderText="Chọn giờ"
                                                                          showTimeSelect
                                                                          showTimeSelectOnly
                                                                          timeIntervals={
                                                                            5
                                                                          }
                                                                          timeCaption="Giờ"
                                                                          dateFormat="HH:mm"
                                                                        />
                                                                        <span className="absolute -top-3 left-2 bg-white px-1.5 text-[10px] text-gray-500 border border-gray-100 rounded">
                                                                          Đến
                                                                          giờ
                                                                        </span>
                                                                      </div>
                                                                    </div>

                                                                    <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                        removeTime(
                                                                          timeIndex,
                                                                        )
                                                                      }
                                                                      className={`!w-10 !h-10 flex items-center justify-center rounded-md transition-all flex-shrink-0 text-gray-400 hover:text-red-500 hover:bg-red-50`}
                                                                    >
                                                                      <X
                                                                        size={
                                                                          20
                                                                        }
                                                                      />
                                                                    </button>
                                                                  </div>
                                                                ),
                                                              )}

                                                              {/* Nút thêm khung giờ */}
                                                            </div>
                                                          )}
                                                        <div>
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              pushTime({
                                                                start: "",
                                                                end: "",
                                                              })
                                                            }
                                                            className="text-indigo-600 text-[13px] font-medium flex items-center gap-1.5 hover:text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-md hover:bg-indigo-100 transition-colors"
                                                          >
                                                            <Plus size={16} />{" "}
                                                            Thêm khung giờ
                                                          </button>
                                                        </div>
                                                      </>
                                                    )}
                                                  </FieldArray>
                                                </div>
                                              ),
                                            )}
                                          </div>
                                        )}
                                        {/* Nút thêm ngày */}
                                        <div>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              pushDate({
                                                date: "",
                                                times: [{ start: "", end: "" }],
                                              })
                                            }
                                            className="text-blue-600 text-[13px] font-medium flex items-center gap-1.5 hover:text-blue-800 bg-blue-50 px-4 py-2 rounded-md hover:bg-blue-100 transition-colors shadow-sm"
                                          >
                                            <Plus size={16} /> Thêm ngày áp dụng
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </FieldArray>
                                </div>
                              ))}

                              {/* Nút thêm Môn học mới */}
                              <div className="flex justify-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    pushItem({
                                      Classes: [],
                                      Dates: [
                                        {
                                          date: "",
                                          times: [{ start: "", end: "" }],
                                        },
                                      ],
                                    })
                                  }
                                  className="flex items-center gap-2 text-gray-600 font-medium px-5 py-2.5 bg-white border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:text-blue-600 transition-colors w-full justify-center"
                                >
                                  <Plus size={20} /> Thêm thiết lập cấm lịch
                                </button>
                              </div>
                            </div>
                          )}
                        </FieldArray>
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
                          disabled={addEditMutation.isLoading}
                        >
                          Lưu cập nhật
                        </button>
                      </div>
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
}

export default PickerClassBan;
