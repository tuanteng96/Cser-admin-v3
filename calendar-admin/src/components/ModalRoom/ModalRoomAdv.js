import React, { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { Form, Formik } from "formik";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import { useMutation, useQuery } from "react-query";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import clsx from "clsx";

function ModalRoomAdv({ children }) {
  const [visible, setVisible] = useState(false);
  const [newBedTitle, setNewBedTitle] = useState("");
  const [bedTitleError, setBedTitleError] = useState("");
  const [editingBedIndex, setEditingBedIndex] = useState(null);
  const bedTitleInputRef = useRef(null);
  const StocksList = useSelector(({ Auth }) =>
    (Auth?.Stocks || []).filter((stock) => stock.ParentID !== 0),
  );

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["ListRoomsAdv", visible, StocksList],
    queryFn: async () => {
      const { data } = await CalendarCrud.getConfigName("room_nang_Cao");
      const config = data?.find((item) => item.Name === "room_nang_Cao");
      const value = config?.Value ? JSON.parse(config.Value) : {};
      const bedTypes = Array.isArray(value?.BedTypes)
        ? value.BedTypes
        : (value?.BedTypes || "").split(",");
      const titles = [
        ...new Set(bedTypes.map((title) => title.trim()).filter(Boolean)),
      ];

      return {
        BedTypes: titles,
        Stocks: StocksList.map((stock) => {
          const savedStock = value?.Stocks?.find(
            (item) => String(item.StockID) === String(stock.ID),
          );

          return {
            ...savedStock,
            StockTitle: stock.Title,
            StockID: stock.ID,
            BedTypes: titles.map((Title) => ({
              Title,
              Qty:
                savedStock?.BedTypes?.find((bed) => bed.Title === Title)?.Qty ??
                "",
            })),
          };
        }),
      };
    },
    enabled: visible,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const onHide = () => setVisible(false);

  const validate = (values) => {
    const titles = values.BedTypes.map((title) => title.trim());
    if (titles.some((title) => !title)) {
      return { BedTypes: "Vui lòng nhập tên cho tất cả loại giường." };
    }
    if (
      new Set(titles.map((title) => title.toLocaleLowerCase())).size !==
      titles.length
    ) {
      return { BedTypes: "Tên loại giường không được trùng nhau." };
    }
    if (
      values.Stocks.some((stock) =>
        stock.BedTypes.some(
          ({ Qty }) =>
            Qty !== "" && (!Number.isInteger(Number(Qty)) || Number(Qty) < 0),
        ),
      )
    ) {
      return { Stocks: "Số lượng giường phải là số nguyên không âm." };
    }
    return {};
  };

  const updateMutation = useMutation({
    mutationFn: (body) => CalendarCrud.saveConfigName("room_nang_Cao", body),
  });

  const onSubmit = (values, { setSubmitting }) => {
    let newValues = {
      ...values,
      Stocks:
        values.BedTypes && values.BedTypes.length > 0
          ? values.Stocks.map((x) => ({
              ...x,
              BedTypes: x.BedTypes
                ? x.BedTypes.map((k) => ({
                    ...k,
                    Qty: Number(k.Qty) || 0,
                  }))
                : [],
            }))
          : [],
    };
    updateMutation.mutate(newValues, {
      onSuccess: () => {
        setSubmitting(false);
        toast.success("Cập nhật thành công.");
        onHide();
      },
    });
  };

  return (
    <>
      {children({
        open: () => {
          setNewBedTitle("");
          setBedTitleError("");
          setEditingBedIndex(null);
          setVisible(true);
        },
      })}
      <Modal
        size="lg"
        //dialogClassName="modal-max-sm"
        show={visible}
        onHide={onHide}
        scrollable
      >
        <Modal.Header className="open-close" closeButton>
          <Modal.Title className="text-uppercase">
            Cài đặt tags giường
          </Modal.Title>
        </Modal.Header>
        {isFetching ? (
          <Modal.Body role="status">Đang tải cấu hình...</Modal.Body>
        ) : isError ? (
          <Modal.Body>
            <div className="text-danger" role="alert">
              Không thể tải cấu hình phòng.
            </div>
            <button
              type="button"
              className="mt-3 btn btn-sm btn-primary"
              onClick={() => refetch()}
            >
              Thử lại
            </button>
          </Modal.Body>
        ) : data ? (
          <Formik
            initialValues={data}
            validate={validate}
            onSubmit={onSubmit}
            enableReinitialize
          >
            {({
              values,
              errors,
              submitCount,
              setValues,
              handleChange,
              handleBlur,
            }) => {
              const resetBedEditor = () => {
                setNewBedTitle("");
                setBedTitleError("");
                setEditingBedIndex(null);
              };

              const editBedType = (index) => {
                setEditingBedIndex(index);
                setNewBedTitle(values.BedTypes[index]);
                setBedTitleError("");
                bedTitleInputRef.current?.focus();
              };

              const saveBedType = () => {
                const title = newBedTitle.trim();
                if (!title) {
                  setBedTitleError("Vui lòng nhập tên loại giường.");
                  return;
                }
                if (
                  values.BedTypes.some(
                    (item, index) =>
                      index !== editingBedIndex &&
                      item.trim().toLocaleLowerCase() ===
                        title.toLocaleLowerCase(),
                  )
                ) {
                  setBedTitleError("Tên loại giường không được trùng nhau.");
                  return;
                }
                setValues((current) => ({
                  ...current,
                  BedTypes:
                    editingBedIndex === null
                      ? [...current.BedTypes, title]
                      : current.BedTypes.map((item, index) =>
                          index === editingBedIndex ? title : item,
                        ),
                  Stocks: current.Stocks.map((stock) => ({
                    ...stock,
                    BedTypes:
                      editingBedIndex === null
                        ? [...stock.BedTypes, { Title: title, Qty: "" }]
                        : stock.BedTypes.map((bed, index) =>
                            index === editingBedIndex
                              ? { ...bed, Title: title }
                              : bed,
                          ),
                  })),
                }));
                resetBedEditor();
              };

              const removeBedType = (index) => {
                setValues((current) => ({
                  ...current,
                  BedTypes: current.BedTypes.filter((_, i) => i !== index),
                  Stocks: current.Stocks.map((stock) => ({
                    ...stock,
                    BedTypes: stock.BedTypes.filter((_, i) => i !== index),
                  })),
                }));
                if (editingBedIndex === index) {
                  resetBedEditor();
                } else if (
                  editingBedIndex !== null &&
                  index < editingBedIndex
                ) {
                  setEditingBedIndex(editingBedIndex - 1);
                }
              };

              return (
                <Form className="overflow-auto d-flex flex-column">
                  <Modal.Body>
                    <div className="mb-4">
                      <div className="d-flex gap-2.5">
                        <input
                          id="new-bed-title"
                          ref={bedTitleInputRef}
                          aria-label="Tên loại giường"
                          className="border rounded-sm px-3.5 outline-none hover:!border-primary flex-1 h-11"
                          placeholder="Nhập tên loại giường"
                          value={newBedTitle}
                          onChange={(event) => {
                            setNewBedTitle(event.target.value);
                            setBedTitleError("");
                          }}
                          onKeyDown={(event) => {
                            if (
                              event.key === "Enter" &&
                              !event.nativeEvent.isComposing
                            ) {
                              event.preventDefault();
                              saveBedType();
                            } else if (event.key === "Escape") {
                              event.preventDefault();
                              event.stopPropagation();
                              resetBedEditor();
                            }
                          }}
                          aria-invalid={Boolean(bedTitleError)}
                          aria-describedby={
                            bedTitleError ? "bed-title-error" : undefined
                          }
                          autoComplete="off"
                        />
                        <button
                          type="button"
                          className="flex-shrink-0 h-11 btn btn-light-success"
                          onClick={saveBedType}
                        >
                          {editingBedIndex === null ? "Thêm loại" : "Cập nhật"}
                        </button>
                        {editingBedIndex !== null && (
                          <button
                            type="button"
                            className="flex-shrink-0 h-11 btn btn-light"
                            onClick={resetBedEditor}
                          >
                            Huỷ
                          </button>
                        )}
                      </div>
                      {bedTitleError && (
                        <div
                          id="bed-title-error"
                          className="mt-1.5 font-light text-[12px] text-danger"
                          role="alert"
                        >
                          {bedTitleError}
                        </div>
                      )}
                      {values.BedTypes && values.BedTypes.length > 0 && (
                        <ul className="mb-0 list-unstyled mt-3.5 flex flex-wrap gap-2">
                          {values.BedTypes.map((title, index) => (
                            <li
                              className={`px-2.5 py-1.5 rounded-full border d-flex align-items-center justify-content-between text-[13px] gap-2 ${
                                editingBedIndex === index
                                  ? "border-primary"
                                  : ""
                              }`}
                              key={title}
                              onClick={() => editBedType(index)}
                            >
                              <button
                                type="button"
                                className="p-0 bg-transparent border-0 text-break"
                                aria-label={`Sửa loại giường ${title}`}
                                aria-pressed={editingBedIndex === index}
                              >
                                {title}
                              </button>
                              <button
                                className="bg-[#f1f5f9] w-6 h-6 p-0 rounded-full hover:text-danger"
                                type="button"
                                aria-label={`Xoá loại giường ${title}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  removeBedType(index);
                                }}
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 20 20"
                                  fill="currentColor"
                                  className="w-4"
                                >
                                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                                </svg>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {submitCount > 0 && errors.BedTypes && (
                        <div className="mt-2 text-danger" role="alert">
                          {errors.BedTypes}
                        </div>
                      )}
                    </div>
                    {!values.Stocks.length && (
                      <div className="text-muted">Chưa có cơ sở.</div>
                    )}
                    {!values.BedTypes.length && (
                      <div className="text-muted">
                        Thêm loại giường để nhập số lượng cho từng cơ sở.
                      </div>
                    )}
                    {values.BedTypes.length > 0 && (
                      <div className="grid grid-cols-2 gap-3.5">
                        {values.Stocks.map((stock, stockIndex) => (
                          <div className="border rounded" key={stock.StockID}>
                            <div className="uppercase border-b px-3.5 py-2.5 font-semibold rounded-t-[0.42rem] bg-gray-100">
                              {stock.StockTitle}
                            </div>
                            <div className="p-3.5 flex flex-col gap-3.5">
                              {stock.BedTypes.map((bed, bedIndex) => (
                                <div
                                  className="flex items-center w-full gap-3"
                                  key={bedIndex}
                                >
                                  <div className="!flex-1 min-w-0 break-words">
                                    <label
                                      className="!mb-0"
                                      htmlFor={`bed-qty-${stock.StockID}-${bedIndex}`}
                                    >
                                      {bed.Title ||
                                        `Loại giường ${bedIndex + 1}`}
                                    </label>
                                  </div>
                                  <input
                                    id={`bed-qty-${stock.StockID}-${bedIndex}`}
                                    aria-label={`Số lượng ${bed.Title ||
                                      `loại giường ${bedIndex + 1}`} tại ${
                                      stock.StockTitle
                                    }`}
                                    name={`Stocks[${stockIndex}].BedTypes[${bedIndex}].Qty`}
                                    type="number"
                                    min="0"
                                    step="1"
                                    className="border rounded-sm px-3.5 outline-none hover:!border-primary w-[120px] shrink-0 text-right h-11 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    placeholder="Nhập SL"
                                    value={bed.Qty}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {submitCount > 0 && errors.Stocks && (
                      <div className="text-danger" role="alert">
                        {errors.Stocks}
                      </div>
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
                      className={clsx(
                        "btn btn-sm btn-primary ml-8px w-auto my-0 mr-0 h-auto",
                        updateMutation.isLoading &&
                          "spinner spinner-white spinner-right",
                      )}
                      disabled={updateMutation.isLoading}
                    >
                      Cập nhật
                    </button>
                  </Modal.Footer>
                </Form>
              );
            }}
          </Formik>
        ) : null}
      </Modal>
    </>
  );
}

export default ModalRoomAdv;
