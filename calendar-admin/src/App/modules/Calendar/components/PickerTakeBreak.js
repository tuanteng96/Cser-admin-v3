import clsx from "clsx";
import { Form, Formik } from "formik";
import React, { useCallback, useEffect, useState } from "react";
import { Button, Modal } from "react-bootstrap";
import DatePicker from "react-datepicker";
import { useMutation, useQueryClient } from "react-query";
import moment from "moment";
import { useSelector } from "react-redux";
import SelectStaffs from "../../../../components/Select/SelectStaffs/SelectStaffs";
import * as Yup from "yup";
import CalendarCrud from "../_redux/CalendarCrud";

const CreateSchema = Yup.object().shape({
  From: Yup.string().required("Vui lòng chọn thời gian nghỉ."),
  To: Yup.string().required("Vui lòng chọn thời gian nghỉ."),
  UserID: Yup.object()
    .nullable()
    .required("Vui lòng chọn nhân viên")
});

function PickerTakeBreak({ children, item, UserID, AuthCrStockID }) {
  const isDateOnly =
    window?.top?.GlobalConfig?.Admin?.Nola_chinhsachluongchitiet === true;
  const { TimeOpen, TimeClose, checkout_time } = useSelector(
    ({ auth, JsonConfig }) => ({
      TimeClose: auth?.GlobalConfig?.APP?.Working?.TimeClose || "23:45:00",
      TimeOpen: auth?.GlobalConfig?.APP?.Working?.TimeOpen || "00:00:00",
      checkout_time: JsonConfig?.Admin?.checkout_time || ""
    })
  );
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [initialValues, setInitialValues] = useState({
    ID: 0,
    From: moment()
      .set({
        hour: moment(TimeOpen, "HH:mm:ss").get("hour"),
        minute: moment(TimeOpen, "HH:mm:ss").get("minute"),
        second: moment(TimeOpen, "HH:mm:ss").get("second")
      })
      .toDate(),
    To: moment()
      .set({
        hour: moment(TimeClose, "HH:mm:ss").get("hour"),
        minute: moment(TimeClose, "HH:mm:ss").get("minute"),
        second: moment(TimeClose, "HH:mm:ss").get("second")
      })
      .toDate(),
    UserID: null
  });
  const [Sum, setSum] = useState({ total: 0, used: 0, remaining: 0 });
  const {
    mutate: mutateWorkOffDone,
    isLoading: isWorkOffDoneLoading
  } = useMutation({ mutationFn: body => CalendarCrud.getWorkOffDone(body) });

  const fetchWorkOffDone = useCallback(
    (selectedUserID, fromDate) => {
      if (!selectedUserID) return;

      mutateWorkOffDone(
        {
          UserID: selectedUserID,
          Mon: moment(fromDate || new Date()).format("MM/YYYY"),
          StockID: ""
        },
        {
          onSuccess: result => {
            const config = result?.data?.UserSalaryConfig?.find(
              x => x?.User?.ID === Number(selectedUserID)
            );
            const contractMonth = config?.Settings?.find(
              x => x.Name === "NGAY_KY_HOP_DONG"
            )?.Value;
            const start = moment(contractMonth, ["MM/YYYY", "M.YYYY"], true);
            const total = start.isValid() ? 12 - start.month() : 0;
            const used = config
              ? (result?.data?.lst || [])
                  .filter(x => x.Type === 1)
                  .reduce((sum, x) => {
                    if (!x.From || !x.To) return sum;
                    return (
                      sum +
                      moment(x.To)
                        .startOf("day")
                        .diff(moment(x.From).startOf("day"), "days") +
                      1
                    );
                  }, 0)
              : 0;
            setSum({ total, used, remaining: Math.max(total - used, 0) });
          },
          onError: error => {
            console.error("UserSalary24@workoffdone", error);
          }
        }
      );
    },
    [mutateWorkOffDone]
  );

  useEffect(() => {
    if (visible) {
      if (item) {
        setInitialValues(prevState => ({
          ...prevState,
          ...item,
          ID: item.ID,
          From: item.From,
          To: item.To,
          UserID: {
            label: item?.User?.UserName,
            value: item?.UserID
          },
          Desc: item.Desc
        }));
      } else {
        let DateStart = null;
        let DateEnd = null;

        if (checkout_time) {
          DateStart = moment()
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1]
            })
            .toDate();
          DateEnd = moment()
            .add(1, "days")
            .set({
              hours: checkout_time.split(";")[1].split(":")[0],
              minute: checkout_time.split(";")[1].split(":")[1]
            })
            .toDate();
        }
        setInitialValues(prevState => ({
          ...prevState,
          UserID: UserID,
          From: DateStart || prevState.From,
          To: DateEnd || prevState.To
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, item, UserID]);

  useEffect(() => {
    if (!visible || !initialValues?.UserID?.value || !isDateOnly) return;
    fetchWorkOffDone(initialValues.UserID.value, initialValues.From);
  }, [
    visible,
    initialValues?.UserID?.value,
    initialValues?.From,
    isDateOnly,
    fetchWorkOffDone
  ]);

  const onHide = () => setVisible(false);

  const updateMutation = useMutation({
    mutationFn: async body => {
      let rs = await CalendarCrud.editWorkOff(body);
      await queryClient.invalidateQueries({ queryKey: ["OfflineSchedule"] });
      await queryClient.invalidateQueries({
        queryKey: ["ListCalendarsMassage"]
      });

      return rs;
    }
  });

  const onSubmit = values => {
    const from = values.From && moment(values.From);
    const to = values.To && moment(values.To);
    if (isDateOnly) {
      if (from) from.startOf("day");
      if (to) to.startOf("day").set({ hour: 23, minute: 59 });
    }
    updateMutation.mutate(
      {
        edit: [
          {
            ...values,
            From: from && from.format("YYYY-MM-DD HH:mm:ss"),
            To: to && to.format("YYYY-MM-DD HH:mm:ss"),
            UserID: values.UserID ? values.UserID?.value : ""
          }
        ]
      },
      {
        onSettled: () => {
          onHide();
          window.top.toastr &&
            window.top.toastr.success(
              values.ID ? "Cập nhập thành công." : "Thêm mới thành công",
              {
                timeOut: 1500
              }
            );
        }
      }
    );
  };

  return (
    <>
      {children({
        open: () => setVisible(true),
        close: onHide
      })}
      <Modal
        show={visible}
        onHide={onHide}
        dialogClassName="modal-content-right max-w-400px"
        scrollable={true}
        enforceFocus={false}
      >
        <Formik
          initialValues={initialValues}
          onSubmit={onSubmit}
          enableReinitialize={true}
          validationSchema={CreateSchema}
        >
          {formikProps => {
            // errors, touched, handleChange, handleBlur
            const {
              values,
              touched,
              errors,
              setFieldValue,
              handleChange,
              handleBlur
            } = formikProps;

            return (
              <Form className="d-flex flex-column h-100" autoComplete="off">
                <Modal.Header closeButton>
                  <Modal.Title className="font-title text-uppercase">
                    {!values.ID ? (
                      <div className="d-flex align-items-baseline">
                        Tạo lịch nghỉ
                        <div className="text-capitalize font-size-sm font-base fw-600 pl-5px">
                          {UserID?.label}
                        </div>
                      </div>
                    ) : (
                      <div className="d-flex align-items-baseline">
                        Lịch nghỉ
                        <div className="text-capitalize font-size-sm font-base fw-600 pl-5px">
                          {values?.UserID?.label}
                        </div>
                      </div>
                    )}
                  </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                  <div className="form-group mb-20px">
                    <label className="font-label text-muted mb-5px">
                      Nhân viên
                    </label>
                    <SelectStaffs
                      isClearable
                      StockID={AuthCrStockID}
                      classIcon="fas fa-user"
                      menuPlacement="bottom"
                      className={clsx(
                        "select-control select-control-md",
                        errors.UserID &&
                          touched.UserID &&
                          "is-invalid solid-invalid"
                      )}
                      classNamePrefix="select"
                      isSearchable
                      //menuIsOpen={true}
                      name="UserID"
                      value={values.UserID}
                      onChange={option => {
                        setFieldValue("UserID", option);
                        if (option?.value && isDateOnly) {
                          fetchWorkOffDone(option.value, values.From);
                        }
                      }}
                      placeholder="Chọn nhân viên"
                      components={
                        {
                          //Option: CustomOptionStaff,
                          //Control,
                        }
                      }
                      noOptionsMessage={({ inputValue }) =>
                        !inputValue
                          ? "Không có nhân viên"
                          : "Không tìm thấy nhân viên"
                      }
                      menuPortalTarget={document.body}
                    />
                    {isDateOnly && values.UserID && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] font-medium">
                        {isWorkOffDoneLoading ? (
                          "Đang tải dữ liệu ..."
                        ) : (
                          <>
                            <span className="inline-flex items-center bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              Tổng:&nbsp;
                              <strong className="font-medium text-gray-800">
                                {Sum.total}
                              </strong>
                            </span>
                            <span className="inline-flex items-center bg-rose-50 text-rose-600 px-2 py-0.5 rounded">
                              Đã dùng:&nbsp;
                              <strong className="font-medium">
                                {Sum.used}
                              </strong>
                            </span>
                            <span className="inline-flex items-center bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">
                              Còn lại:&nbsp;
                              <strong className="font-medium">
                                {Sum.remaining}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="form-group mb-20px">
                    <label className="font-label text-muted mb-5px">
                      Thời gian bắt đầu
                    </label>
                    <DatePicker
                      name="From"
                      selected={values.From ? new Date(values.From) : ""}
                      onChange={date => setFieldValue("From", date)}
                      onBlur={handleBlur}
                      className={clsx(
                        "!h-11 form-control !rounded-[4px] !text-[15px]",
                        errors.From &&
                          touched.From &&
                          "is-invalid solid-invalid"
                      )}
                      shouldCloseOnSelect={isDateOnly}
                      dateFormat={
                        isDateOnly ? "dd/MM/yyyy" : "HH:mm dd/MM/yyyy"
                      }
                      placeholderText={
                        isDateOnly ? "Chọn ngày" : "Chọn thời gian"
                      }
                      timeInputLabel="Thời gian"
                      showTimeSelect={!isDateOnly}
                      timeFormat="HH:mm"
                      timeIntervals={15}
                      autoComplete="off"
                      //filterTime={filterPassedTime}
                    />
                  </div>
                  <div className="form-group mb-20px">
                    <label className="font-label text-muted mb-5px">
                      Thời gian kết thúc
                    </label>
                    <DatePicker
                      name="To"
                      selected={values.To ? new Date(values.To) : ""}
                      onChange={date => setFieldValue("To", date)}
                      onBlur={handleBlur}
                      className={clsx(
                        "!h-11 form-control !rounded-[4px] !text-[15px]",
                        errors.To && touched.To && "is-invalid solid-invalid"
                      )}
                      shouldCloseOnSelect={isDateOnly}
                      dateFormat={
                        isDateOnly ? "dd/MM/yyyy" : "HH:mm dd/MM/yyyy"
                      }
                      placeholderText={
                        isDateOnly ? "Chọn ngày" : "Chọn thời gian"
                      }
                      timeInputLabel="Thời gian"
                      showTimeSelect={!isDateOnly}
                      timeFormat="HH:mm"
                      timeIntervals={5}
                      autoComplete="off"
                      //filterTime={filterPassedTime}
                    />
                  </div>
                  <div className="mb-0 form-group">
                    <label className="font-label text-muted mb-5px">
                      Lý do
                    </label>
                    <textarea
                      className="form-control !text-[15px]"
                      placeholder="Nhập lý do"
                      rows={4}
                      name="Desc"
                      onChange={handleChange}
                      onBlur={handleBlur}
                      value={values.Desc}
                    ></textarea>
                  </div>
                </Modal.Body>
                <Modal.Footer className="justify-content-between">
                  <Button type="button" variant="secondary" onClick={onHide}>
                    Đóng
                  </Button>
                  <Button
                    type="submit"
                    className={clsx(
                      "ml-8px",
                      updateMutation.isLoading &&
                        "spinner spinner-white spinner-right"
                    )}
                    disabled={updateMutation.isLoading}
                  >
                    {!values?.ID ? "Thêm mới" : "Cập nhập"}
                  </Button>
                </Modal.Footer>
              </Form>
            );
          }}
        </Formik>
      </Modal>
    </>
  );
}

export default PickerTakeBreak;
