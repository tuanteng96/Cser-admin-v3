import React, { Fragment, useEffect } from "react";
import { Modal } from "react-bootstrap";
import { FieldArray, Form, Formik } from "formik";
import DatePicker from "react-datepicker";
import { Portal } from "react-overlays";
import { TimePicker } from "antd";

import "antd/dist/antd.min.css";
import moment from "moment";
import "moment/locale/vi";

moment.locale("vi");

const CalendarContainer = ({ children }) => {
  const el = document.getElementById("calendar-portal");

  return <Portal container={el}>{children}</Portal>;
};

function ModalCalendarLock({
  show,
  onHide,
  onSubmit,
  ListLock,
  btnLoadingLock,
  AuthCrStockID,
  refetch,
  isLoading,
}) {
  useEffect(() => {
    if (show) {
      refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  return (
    <Modal
      size="md"
      dialogClassName="modal-max-sm"
      show={show}
      onHide={onHide}
      scrollable={true}
    >
      <Formik
        initialValues={ListLock}
        //validationSchema={CalendarSchema}
        onSubmit={onSubmit}
        enableReinitialize
      >
        {(formikProps) => {
          const { values, setFieldValue } = formikProps;

          return (
            <Form className="h-100 d-flex flex-column">
              <Modal.Header className="open-close" closeButton>
                <Modal.Title className="text-uppercase">
                  Cài đặt khóa lịch
                </Modal.Title>
              </Modal.Header>
              <Modal.Body>
                {!AuthCrStockID ? (
                  <div className="text-danger">
                    Bạn vui lòng chọn điểm muốn cài đặt khóa lịch.
                  </div>
                ) : (
                  <FieldArray
                    name="ListLocks"
                    render={(ListLocksHelpers) => (
                      <Fragment>
                        {values.ListLocks &&
                          values.ListLocks.map((lock, i) => (
                            <div
                              className={`${Number(AuthCrStockID) !==
                                Number(lock.StockID) && "d-none"}`}
                              key={i}
                            >
                              <FieldArray
                                name={`ListLocks[${i}].ListDisable`}
                                render={(ListDisableHelpers) => (
                                  <div>
                                    {values.ListLocks[i].ListDisable &&
                                    values.ListLocks[i].ListDisable.length >
                                      0 ? (
                                      values.ListLocks[i].ListDisable.map(
                                        (item, index) => (
                                          <div
                                            className={`${
                                              values.ListLocks[i].ListDisable
                                                .length -
                                                1 ===
                                              index
                                                ? ""
                                                : "mb-20px"
                                            }`}
                                            key={index}
                                          >
                                            <div className="d-flex mb-5px">
                                              <div className="relative flex-1 min-w-0">
                                                <DatePicker
                                                  className="form-control !text-[14px] !h-[44px] !rounded-[4px]"
                                                  selected={
                                                    item.Date
                                                      ? moment(
                                                          item.Date,
                                                          "DD/MM/YYYY",
                                                        ).toDate()
                                                      : ""
                                                  }
                                                  onChange={(date) => {
                                                    setFieldValue(
                                                      `ListLocks[${i}].ListDisable[${index}.Date]`,
                                                      date,
                                                    );
                                                  }}
                                                  popperContainer={
                                                    CalendarContainer
                                                  }
                                                  dateFormat="dd/MM/yyyy"
                                                  placeholderText="Chọn ngày"
                                                />
                                                <div className="absolute top-0 right-0 flex items-center justify-center w-12 h-full pointer-events-none text-muted">
                                                  <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    strokeWidth="1.5"
                                                    stroke="currentColor"
                                                    className="w-5"
                                                  >
                                                    <path
                                                      strokeLinecap="round"
                                                      strokeLinejoin="round"
                                                      d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-6h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008ZM9.75 15h.008v.008H9.75V15Zm0 2.25h.008v.008H9.75v-.008ZM7.5 15h.008v.008H7.5V15Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z"
                                                    />
                                                  </svg>
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                className="btn btn-light-success btn-sm ml-5px"
                                                onClick={() =>
                                                  ListDisableHelpers.push({
                                                    Date: "",
                                                    TimeClose: [
                                                      {
                                                        Start: "",
                                                        End: "",
                                                      },
                                                    ],
                                                  })
                                                }
                                              >
                                                <i className="pr-0 fal fa-plus font-size-xs"></i>
                                              </button>
                                              <button
                                                type="button"
                                                className="btn btn-light-danger btn-sm ml-5px"
                                                onClick={() =>
                                                  ListDisableHelpers.remove(
                                                    index,
                                                  )
                                                }
                                              >
                                                <i className="pr-0 far fa-trash-alt font-size-xs"></i>
                                              </button>
                                            </div>

                                            <FieldArray
                                              name={`ListLocks[${i}].ListDisable[${index}].TimeClose`}
                                              render={(TimeCloseHelpers) => (
                                                <div
                                                  className={`listtime-lock pl-20px ${(!item.TimeClose ||
                                                    item.TimeClose.length ===
                                                      0) &&
                                                    "d-none"}`}
                                                >
                                                  {item.TimeClose &&
                                                    item.TimeClose.map(
                                                      (time, idx) => (
                                                        <div
                                                          className={`${
                                                            item.TimeClose
                                                              .length -
                                                              1 ===
                                                            idx
                                                              ? ""
                                                              : "mb-5px"
                                                          } listtime-lock__item`}
                                                          key={idx}
                                                        >
                                                          <div className="d-flex gap-[5px]">
                                                            <div className="relative flex-1 min-w-0">
                                                              <DatePicker
                                                                className="form-control !text-[14px] !h-[44px] !rounded-[4px]"
                                                                selected={
                                                                  time.Start
                                                                    ? moment(
                                                                        time.Start,
                                                                        "HH:mm",
                                                                      ).toDate()
                                                                    : ""
                                                                }
                                                                onChange={(
                                                                  date,
                                                                ) => {
                                                                  setFieldValue(
                                                                    `ListLocks[${i}].ListDisable[${index}].TimeClose[${idx}].Start`,
                                                                    date
                                                                      ? moment(
                                                                          date,
                                                                        ).format(
                                                                          "HH:mm",
                                                                        )
                                                                      : null,
                                                                  );
                                                                }}
                                                                showTimeSelect
                                                                showTimeSelectOnly
                                                                timeIntervals={
                                                                  5
                                                                }
                                                                timeCaption="Giờ"
                                                                dateFormat="HH:mm"
                                                                placeholderText="Bắt đầu"
                                                                popperContainer={
                                                                  CalendarContainer
                                                                }
                                                              />
                                                              <div className="absolute top-0 right-0 flex items-center justify-center w-12 h-full pointer-events-none text-muted">
                                                                <svg
                                                                  xmlns="http://www.w3.org/2000/svg"
                                                                  fill="none"
                                                                  viewBox="0 0 24 24"
                                                                  strokeWidth="1.5"
                                                                  stroke="currentColor"
                                                                  className="w-5"
                                                                >
                                                                  <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                                                  />
                                                                </svg>
                                                              </div>
                                                            </div>
                                                            <div className="relative flex-1 min-w-0">
                                                              <DatePicker
                                                                className="form-control !text-[14px] !h-[44px] !rounded-[4px]"
                                                                selected={
                                                                  time.End
                                                                    ? moment(
                                                                        time.End,
                                                                        "HH:mm",
                                                                      ).toDate()
                                                                    : ""
                                                                }
                                                                onChange={(
                                                                  date,
                                                                ) => {
                                                                  setFieldValue(
                                                                    `ListLocks[${i}].ListDisable[${index}].TimeClose[${idx}].End`,
                                                                    date
                                                                      ? moment(
                                                                          date,
                                                                        ).format(
                                                                          "HH:mm",
                                                                        )
                                                                      : null,
                                                                  );
                                                                }}
                                                                showTimeSelect
                                                                showTimeSelectOnly
                                                                timeIntervals={
                                                                  5
                                                                }
                                                                timeCaption="Giờ"
                                                                dateFormat="HH:mm"
                                                                placeholderText="Kết thúc"
                                                                popperContainer={
                                                                  CalendarContainer
                                                                }
                                                              />
                                                              <div className="absolute top-0 right-0 flex items-center justify-center w-12 h-full pointer-events-none text-muted">
                                                                <svg
                                                                  xmlns="http://www.w3.org/2000/svg"
                                                                  fill="none"
                                                                  viewBox="0 0 24 24"
                                                                  strokeWidth="1.5"
                                                                  stroke="currentColor"
                                                                  className="w-5"
                                                                >
                                                                  <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                                                  />
                                                                </svg>
                                                              </div>
                                                            </div>

                                                            <button
                                                              type="button"
                                                              className="btn btn-light-success btn-sm"
                                                              onClick={() =>
                                                                TimeCloseHelpers.push(
                                                                  {
                                                                    Start: "",
                                                                    End: "",
                                                                  },
                                                                )
                                                              }
                                                            >
                                                              <i className="pr-0 fal fa-plus font-size-xs"></i>
                                                            </button>
                                                            <button
                                                              type="button"
                                                              className="btn btn-light-danger btn-sm"
                                                              onClick={() =>
                                                                TimeCloseHelpers.remove(
                                                                  idx,
                                                                )
                                                              }
                                                            >
                                                              <i className="pr-0 far fa-trash-alt font-size-xs"></i>
                                                            </button>
                                                          </div>
                                                        </div>
                                                      ),
                                                    )}
                                                </div>
                                              )}
                                            />
                                          </div>
                                        ),
                                      )
                                    ) : (
                                      <div>
                                        Bạn chưa có lịch khóa trong từ hôm nay
                                        cho tới các ngày sắp tới. Vui lòng
                                        <span
                                          className="cursor-pointer text-primary font-weight-bold text-decoration-underline pl-5px"
                                          onClick={() =>
                                            ListDisableHelpers.push({
                                              Date: "",
                                              TimeClose: [
                                                {
                                                  Start: "",
                                                  End: "",
                                                },
                                              ],
                                            })
                                          }
                                        >
                                          Tạo khóa lịch mới
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              />
                            </div>
                          ))}
                      </Fragment>
                    )}
                  />
                )}
              </Modal.Body>
              <Modal.Footer>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={onHide}
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className={`btn btn-sm btn-primary ml-8px ${
                    btnLoadingLock || isLoading
                      ? "spinner spinner-white spinner-right"
                      : ""
                  } w-auto my-0 mr-0 h-auto`}
                  disabled={btnLoadingLock || isLoading}
                >
                  Cập nhật khóa lịch
                </button>
              </Modal.Footer>
            </Form>
          );
        }}
      </Formik>
    </Modal>
  );
}

export default ModalCalendarLock;
