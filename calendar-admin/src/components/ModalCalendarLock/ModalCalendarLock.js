import React, { Fragment, useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { FieldArray, Form, Formik } from "formik";
import DatePicker from "react-datepicker";
import { Portal } from "react-overlays";
import { isEqual, uniqWith } from "lodash";

import "antd/dist/antd.min.css";
import moment from "moment";
import "moment/locale/vi";

moment.locale("vi");

const CalendarContainer = ({ children }) => {
  const el = document.getElementById("calendar-portal");

  return <Portal container={el}>{children}</Portal>;
};

const PickerCopy = ({ children, onChange, toDate }) => {
  let [visible, setVisible] = useState(false);

  return (
    <>
      {children({
        open: () => setVisible(true),
      })}
      {visible && (
        <Modal
          size="md"
          dialogClassName="modal-max-sm"
          show={visible}
          onHide={() => setVisible(false)}
          scrollable={true}
        >
          <Formik
            initialValues={{
              From: "",
              To: "",
            }}
            onSubmit={(values, { resetForm }) => {
              if (onChange) {
                onChange(values);
              }
              resetForm();
              setVisible(false);
            }}
          >
            {({ values, setFieldValue, submitForm }) => (
              <div>
                <Modal.Header className="open-close" closeButton>
                  <Modal.Title className="text-uppercase !text-[18px]">
                    {toDate
                      ? `Nhân bản theo ngày ${moment(toDate).format("DD/MM/YYYY")}`
                      : `Nhân bản theo ngày khoá lịch`}
                  </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                  <div className="mb-[16px]">
                    <div>Từ ngày</div>
                    <div className="relative">
                      <DatePicker
                        className="form-control !text-[14px] !h-[44px] !rounded-[4px]"
                        selected={values.From || null}
                        onChange={(date) => {
                          setFieldValue("From", date);
                        }}
                        popperContainer={CalendarContainer}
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
                  </div>
                  <div>
                    <div>Đến ngày</div>
                    <div className="relative">
                      <DatePicker
                        className="form-control !text-[14px] !h-[44px] !rounded-[4px]"
                        selected={values.To || null}
                        onChange={(date) => {
                          setFieldValue("To", date);
                        }}
                        popperContainer={CalendarContainer}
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
                  </div>
                </Modal.Body>
                <Modal.Footer>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setVisible(false)}
                  >
                    Đóng
                  </button>
                  <button
                    disabled={!values.From || !values.To}
                    type="button"
                    className={`btn btn-sm btn-primary ml-8px w-auto my-0 mr-0 h-auto disabled:opacity-40`}
                    onClick={submitForm}
                  >
                    Thực hiện
                  </button>
                </Modal.Footer>
              </div>
            )}
          </Formik>
        </Modal>
      )}
    </>
  );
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
  const locks = ListLock.ListLocks ?? [];
  const isSelectedStock = (lock) => Number(lock.StockID) === Number(AuthCrStockID);
  const stockLocks = AuthCrStockID
    ? locks.filter(isSelectedStock)
    : [];
  let initialValues = ListLock;
  if (stockLocks.length > 1) {
    const firstStockIndex = locks.findIndex(isSelectedStock);
    const ListDisable = uniqWith(
      stockLocks.flatMap((lock) => lock.ListDisable ?? []),
      isEqual,
    );
    initialValues = {
      ...ListLock,
      ListLocks: locks.flatMap((lock, index) => {
        if (index === firstStockIndex) return [{ ...lock, ListDisable }];
        return isSelectedStock(lock) ? [] : [lock];
      }),
    };
  }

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
        initialValues={initialValues}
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
                          values.ListLocks.map((lock, i) => Number(AuthCrStockID) === Number(lock.StockID) && (
                            <div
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
                                            <div
                                              className="d-flex mb-5px"
                                              style={{
                                                gap: "5px",
                                              }}
                                            >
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
                                                      `ListLocks[${i}].ListDisable[${index}].Date`,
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
                                              <div
                                                style={{
                                                  display: "flex",
                                                  gap: "5px",
                                                }}
                                              >
                                                <button
                                                  type="button"
                                                  className="btn btn-light-success btn-sm"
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
                                                <PickerCopy
                                                  toDate={item.Date}
                                                  onChange={(values) => {
                                                    if (
                                                      values.From &&
                                                      values.To
                                                    ) {
                                                      const startDate = moment(
                                                        values.From,
                                                      ).startOf("day");
                                                      const endDate = moment(
                                                        values.To,
                                                      ).startOf("day");
                                                      const fromDate = moment.min(
                                                        startDate,
                                                        endDate,
                                                      );
                                                      const toDate = moment.max(
                                                        startDate,
                                                        endDate,
                                                      );
                                                      const timeClose =
                                                        item?.TimeClose &&
                                                        item.TimeClose.length >
                                                          0
                                                          ? item.TimeClose.map(
                                                              (time) => ({
                                                                Start:
                                                                  time?.Start ||
                                                                  "",
                                                                End:
                                                                  time?.End ||
                                                                  "",
                                                              }),
                                                            )
                                                          : [
                                                              {
                                                                Start: "",
                                                                End: "",
                                                              },
                                                            ];

                                                      let currentDate = fromDate.clone();

                                                      while (
                                                        currentDate.isSameOrBefore(
                                                          toDate,
                                                          "day",
                                                        )
                                                      ) {
                                                        ListDisableHelpers.push(
                                                          {
                                                            Date: currentDate.format(
                                                              "DD/MM/YYYY",
                                                            ),
                                                            TimeClose: timeClose.map(
                                                              (time) => ({
                                                                Start:
                                                                  time.Start,
                                                                End: time.End,
                                                              }),
                                                            ),
                                                          },
                                                        );
                                                        currentDate.add(
                                                          1,
                                                          "day",
                                                        );
                                                      }
                                                    }
                                                  }}
                                                >
                                                  {({ open }) => (
                                                    <button
                                                      className="w-[38px] rounded-[4px] bg-[#f1f5f9] text-[#64748b]"
                                                      type="button"
                                                      onClick={open}
                                                    >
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
                                                          d="M8.25 7.5V6.108c0-1.135.845-2.098 1.976-2.192.373-.03.748-.057 1.123-.08M15.75 18H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08M15.75 18.75v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5A3.375 3.375 0 0 0 6.375 7.5H5.25m11.9-3.664A2.251 2.251 0 0 0 15 2.25h-1.5a2.251 2.251 0 0 0-2.15 1.586m5.8 0c.065.21.1.433.1.664v.75h-6V4.5c0-.231.035-.454.1-.664M6.75 7.5H4.875c-.621 0-1.125.504-1.125 1.125v12c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V16.5a9 9 0 0 0-9-9Z"
                                                        />
                                                      </svg>
                                                    </button>
                                                  )}
                                                </PickerCopy>

                                                <button
                                                  type="button"
                                                  className="btn btn-light-danger btn-sm"
                                                  onClick={() =>
                                                    ListDisableHelpers.remove(
                                                      index,
                                                    )
                                                  }
                                                >
                                                  <i className="pr-0 far fa-trash-alt font-size-xs"></i>
                                                </button>
                                              </div>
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
