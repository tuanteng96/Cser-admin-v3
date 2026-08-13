import { FieldArray, Formik } from "formik";
import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { createPortal } from "react-dom";
import DatePicker from "react-datepicker";
import moment from "moment";

const currentWeekStart = moment()
  .startOf("isoWeek")
  .toDate();

function PickerClassCustomTimeSlot({
  children,
  values,
  setFieldValue,
  createCustomTimeSlot,
  cloneCustomTimeSlot,
  TimeSlotEditorComponent,
}) {
  const [visible, setVisible] = useState(false);
  const [draftValues, setDraftValues] = useState([]);

  const onOpen = () => {
    const nextValues = cloneCustomTimeSlot(values.TimeSlotCustom);
    setDraftValues(
      nextValues && nextValues.length > 0
        ? nextValues
        : [createCustomTimeSlot()],
    );
    setVisible(true);
  };

  return (
    <>
      {children({
        open: onOpen,
      })}
      {visible &&
        createPortal(
          <Modal
            size="md"
            dialogClassName="modal-max-sm modal-content-right"
            show={visible}
            onHide={() => setVisible(false)}
            scrollable={true}
          >
            <Modal.Header closeButton>
              <Modal.Title>Cấu hình riêng theo thời gian</Modal.Title>
            </Modal.Header>
            <Formik
              initialValues={{ TimeSlotCustom: draftValues }}
              enableReinitialize
              onSubmit={(formValues) => {
                setFieldValue("TimeSlotCustom", formValues.TimeSlotCustom);
                setVisible(false);
              }}
            >
              {({
                values: modalValues,
                setFieldValue: setModalFieldValue,
                submitForm,
              }) => (
                <>
                  <FieldArray
                    name="TimeSlotCustom"
                    render={(arrayHelpers) => (
                      <>
                        <Modal.Body>
                          {modalValues.TimeSlotCustom.map((item, i) => (
                            <div
                              className="mb-4 border rounded-[4px] overflow-hidden last:!mb-0"
                              key={`custom-time-slot-${i}`}
                            >
                              <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                                <div className="font-medium">
                                  Cấu hình {i + 1}
                                </div>
                                <div
                                  className="text-danger cursor-pointer text-[13px]"
                                  onClick={() => arrayHelpers.remove(i)}
                                >
                                  Xóa cấu hình
                                </div>
                              </div>
                              <div className="p-4">
                                <div className="grid grid-cols-2 gap-3 mb-4">
                                  <div>
                                    <div className="mb-1 text-gray-700 text-[13px]">
                                      Áp dụng Từ ngày
                                    </div>
                                    <DatePicker
                                      selected={item.DateFrom || null}
                                      minDate={currentWeekStart}
                                      onChange={(date) => {
                                        const endOfWeek = date
                                          ? moment(date)
                                              .endOf("isoWeek")
                                              .toDate()
                                          : "";

                                        setModalFieldValue(
                                          `TimeSlotCustom[${i}].DateTo`,
                                          endOfWeek,
                                        );

                                        setModalFieldValue(
                                          `TimeSlotCustom[${i}].DateFrom`,
                                          date,
                                        );
                                      }}
                                      filterDate={(date) => date.getDay() === 1}
                                      className="!h-10 form-control !text-[13px] !rounded-[4px]"
                                      dateFormat="dd/MM/yyyy"
                                      placeholderText="Chọn ngày"
                                    />
                                  </div>
                                  <div>
                                    <div className="mb-1 text-gray-700 text-[13px]">
                                      Áp dụng Đến ngày
                                    </div>
                                    <input
                                      value={
                                        item.DateTo
                                          ? moment(item.DateTo).format(
                                              "DD/MM/YYYY",
                                            )
                                          : ""
                                      }
                                      readOnly
                                      className="!h-10 form-control !text-[13px] !rounded-[4px] bg-gray-100"
                                      placeholder="Tự động theo tuần"
                                    />
                                  </div>
                                </div>
                                <TimeSlotEditorComponent
                                  name={`TimeSlotCustom[${i}].TimeSlot`}
                                  values={item.TimeSlot}
                                  setFieldValue={setModalFieldValue}
                                />
                              </div>
                            </div>
                          ))}
                        </Modal.Body>
                        <Modal.Footer className="justify-content-between">
                          <button
                            type="button"
                            className="btn btn-sm btn-success"
                            onClick={() =>
                              arrayHelpers.push(createCustomTimeSlot())
                            }
                          >
                            Thêm cấu hình
                          </button>
                          <div>
                            <button
                              type="button"
                              className="mr-2 btn btn-sm btn-secondary"
                              onClick={() => setVisible(false)}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={submitForm}
                            >
                              Xác nhận
                            </button>
                          </div>
                        </Modal.Footer>
                      </>
                    )}
                  />
                </>
              )}
            </Formik>
          </Modal>,
          document.body,
        )}
    </>
  );
}

export default PickerClassCustomTimeSlot;
