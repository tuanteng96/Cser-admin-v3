import ReactDOM from "react-dom";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import { Dropdown } from "react-bootstrap";
import Swal from "sweetalert2";
import moment from "moment";
import { isEqual, omit } from "lodash";
import ArrayHelpers from "../../../../helpers/ArrayHelpers";
import { getCalendarRootMinutes } from "../../../../helpers/getCalendarRootMinutes";
import { validateBooking } from "../../../../helpers/validateBooking";
import CalendarCrud from "../_redux/CalendarCrud";

export function createSharedBookingHandlers({
  AuthCrStockID,
  GlobalConfig,
  ListCalendars,
  ListLock,
  StocksList,
  bufferAfterMinutes,
  checkStar,
  filters,
  getStatusClss,
  getTextToast,
  initialValue,
  isMultipleMembers,
  isRooms_nang_cao,
  onHideModal,
  pickerConfirmRef,
  pos_mng_pos_mng,
  queryClient,
  setBtnLoading,
  topCalendar,
}) {
  const onSubmitBooking = async (v, formikHelpers) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnBooking: true,
    }));
    if (isRooms_nang_cao) {
      const { valid, message } = await validateBooking({
        Booking: v,
      });

      if (!valid) {

        const otherStocks = StocksList.filter(
          (stock) => String(stock.ID) !== String(v.StockID),
        );

        let selectedStock = null;
        let dropdownContainer = null;
        let validationRequest = 0;
        let canContinue = true;
        const result = await Swal.fire({
          title: "Cảnh báo đặt lịch",
          html: message,
          icon: "warning",
          showCancelButton: true,
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#d33",
          confirmButtonText: "Tiếp tục đặt lịch",
          cancelButtonText: "Huỷ",
          preConfirm: () => canContinue,
          didOpen: () => {
            if (!otherStocks.length) return;

            dropdownContainer = document.createElement("div");
            dropdownContainer.className = "mx-1 d-inline-block";
            Swal.getActions().insertBefore(
              dropdownContainer,
              Swal.getConfirmButton(),
            );

            const renderStockDropdown = () => {
              ReactDOM.render(
                <Dropdown>
                  <Dropdown.Toggle
                    id="booking-warning-stock-dropdown"
                    variant="warning"
                    type="button"
                    className="!h-[40px] !py-0"
                  >
                    {selectedStock?.Title ||
                      StocksList.find(
                        (stock) => String(stock.ID) === String(v.StockID),
                      )?.Title ||
                      "Đổi cơ sở"}
                  </Dropdown.Toggle>
                  <Dropdown.Menu style={{ maxHeight: 240, overflowY: "auto" }}>
                    {StocksList.map((stock) => (
                      <Dropdown.Item
                        as="button"
                        type="button"
                        key={stock.ID}
                        active={
                          String(selectedStock?.ID ?? v.StockID) ===
                          String(stock.ID)
                        }
                        onClick={async () => {
                          selectedStock = stock;
                          const request = ++validationRequest;
                          canContinue = false;
                          renderStockDropdown();
                          Swal.update({
                            title: "Kiểm tra đặt lịch",
                            html: "",
                            text: `Đang kiểm tra lịch tại cơ sở ${stock.Title}...`,
                            icon: "info",
                          });
                          Swal.getConfirmButton().disabled = true;

                          try {
                            const check = await validateBooking({
                              Booking: { ...v, StockID: stock.ID },
                            });
                            if (
                              request !== validationRequest ||
                              !dropdownContainer
                            )
                              return;

                            Swal.update({
                              title: check.valid
                                ? "Lịch đặt hợp lệ"
                                : "Cảnh báo đặt lịch",
                              html: check.valid
                                ? ""
                                : check.message ||
                                  "Lịch đặt chưa hợp lệ tại cơ sở đã chọn.",
                              text: check.valid
                                ? `Cơ sở ${stock.Title} có thể tiếp nhận khách theo dịch vụ và khung giờ đã chọn.`
                                : "",
                              icon: check.valid ? "success" : "warning",
                            });
                            canContinue = Boolean(
                              pos_mng_pos_mng?.StockRoles?.some(
                                (role) => String(role.ID) === String(stock.ID),
                              ),
                            );
                            Swal.getConfirmButton().disabled = !canContinue;
                          } catch (error) {
                            if (
                              request !== validationRequest ||
                              !dropdownContainer
                            )
                              return;
                            Swal.update({
                              title: "Không thể kiểm tra lịch",
                              html: "Vui lòng chọn lại cơ sở để thử lại.",
                              icon: "error",
                            });
                            Swal.getConfirmButton().disabled = true;
                          }
                        }}
                      >
                        {stock.Title}
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown>,
                dropdownContainer,
              );
            };

            renderStockDropdown();
          },
          willClose: () => {
            validationRequest += 1;
            if (dropdownContainer) {
              ReactDOM.unmountComponentAtNode(dropdownContainer);
              dropdownContainer.remove();
              dropdownContainer = null;
            }
          },
        });

        if (result.isConfirmed && selectedStock) {
          v = { ...v, StockID: selectedStock.ID };
          await formikHelpers.setFieldValue("StockID", selectedStock.ID);
        }

        if (!result.isConfirmed) {
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          return;
        }
      }
    }

    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    let Desc = "";
    if (GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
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

    let Members = {
      ...values.MemberID,
    };

    const objBooking = {
      ...values,
      MemberID: values.MemberID.value,
      RootIdS: values.RootIdS
        ? values.RootIdS.map((item) => item.value).toString()
        : "",
      Roots: values.RootIdS,
      UserServiceIDs:
        values.UserServiceIDs && values.UserServiceIDs.length > 0
          ? values.UserServiceIDs.map((item) => item.value).toString()
          : "",
      BookDate: moment(values.BookDate).format("YYYY-MM-DD HH:mm"),
      Status: values.Status ? values.Status : "XAC_NHAN",
      Desc,
      IsAnonymous: values.MemberID?.PassersBy || false,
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
    }

    if (values?.MemberID?.isCreate) {
      objBooking.FullName = values.MemberID?.text;
      objBooking.Phone = values.MemberID?.suffix;
    }

    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    try {
      if (values?.MemberID?.isCreate && !values.MemberID?.PassersBy) {
        const objCreate = {
          member: {
            MobilePhone: values.MemberID?.suffix,
            FullName: values.MemberID?.text,
            EmptyPhone: true,
            IsAff: 1,
            IsNoValidPhone: !GlobalConfig?.Admin?.valid_phone,
          },
        };

        if (GlobalConfig?.Admin?.BookAddMore) {
          objCreate.member["Source"] = values?.MemberID?.Source?.value || "";
          objCreate.member["Gender"] = values?.MemberID?.gender?.value || "";
          objCreate.member["HomeAddress"] = values?.MemberID?.Address || "";
          objCreate.member["BirthDate"] = values?.MemberID?.Birth
            ? moment(values?.MemberID?.Birth).format("YYYY-MM-DD")
            : null;
        }

        const newMember = await CalendarCrud.createMember(
          objCreate,
          AuthCrStockID,
        );
        if (newMember?.error) {
          toast.error(newMember?.error || JSON.stringify(newMember), {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          return;
        }
        objBooking.MemberID = newMember?.member?.ID || 0;
        if (newMember?.member) Members = { ...newMember?.member };
      }

      let newItemHistory = ArrayHelpers.transformHistory({
        CreateDate: moment().format("HH:mm DD-MM-YYYY"),
        Staff: {
          ID: window?.top?.Info?.User?.ID,
          FullName: window?.top?.Info?.User?.FullName,
        },
        Booking: {
          ...objBooking,
          Members,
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

      objBooking["InfoMore"] = {
        Member: {
          ID: Members?.ID || Members?.value || "",
          FullName:
            Members?.suffix === "0000000000"
              ? values?.FullName || ""
              : Members?.FullName || Members?.label || "",
          MobilePhone:
            Members?.suffix === "0000000000"
              ? values?.Phone || ""
              : Members?.MobilePhone || Members?.suffix || "",
        },
        Roots: values.RootIdS
          ? values.RootIdS.map((item) => ({
              ID: item.value,
              Title: item.label,
            }))
          : null,
      };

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

      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });

      if (
        rs?.data?.items &&
        rs?.data?.items.length > 0 &&
        rs?.data?.items[0].ID
      ) {
        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        await queryClient.invalidateQueries({
          queryKey: ["ListCalendarRooms"],
        });

        if (values.Status === "KHACH_KHONG_DEN") {
          if (GlobalConfig?.Admin?.kpiCancelFinish && values?.CreateBy) {
            let newData = {
              update: [
                {
                  BookId: values?.ID,
                  Status: GlobalConfig?.Admin?.kpiCancelFinish,
                },
              ],
            };
            await CalendarCrud.editTagsMember(newData);
          }
        }

        window?.top?.OnMemberBook &&
          window?.top?.OnMemberBook({
            Member: Members,
            booking: objBooking,
            action: "ADD_EDIT",
          });
        if (isMultipleMembers) {
          const newItem = { ...rs.data.items[0] };

          if (GlobalConfig?.debug) {
            let { books } = await CalendarCrud.getBookID(newItem?.ID);

            if (!books || books.length === 0) {
              let ErrorBooks = localStorage.getItem("ErrorBooks");
              ErrorBooks = ErrorBooks ? JSON.parse(ErrorBooks) : [];

              localStorage.setItem(
                "ErrorBooks",
                JSON.stringify([
                  ...ErrorBooks,
                  {
                    ID: newItem?.ID,
                    ClickDate: moment().format("HH:mm DD/MM/YYYY"),
                    JSON: objBooking,
                  },
                ]),
              );

              toast.error(
                `Lưu lịch không thành công. Bạn cần liên hệ hỗ trợ kiểm tra ngay. `,
                {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 3500,
                },
              );

              setBtnLoading((prevState) => ({
                ...prevState,
                isBtnBooking: false,
              }));

              return;
            }
          }

          ListCalendars.refetch().then(() => {
            toast.success(`${getTextToast(values.Status)}`, {
              position: toast.POSITION.TOP_RIGHT,
              autoClose: 1500,
            });
            setBtnLoading((prevState) => ({
              ...prevState,
              isBtnBooking: false,
            }));
            onHideModal();
          });
        } else {
          const newItem = { ...rs.data.items[0] };

          if (GlobalConfig?.debug) {
            let { books } = await CalendarCrud.getBookID(newItem?.ID);

            if (!books || books.length === 0) {
              let ErrorBooks = localStorage.getItem("ErrorBooks");
              ErrorBooks = ErrorBooks ? JSON.parse(ErrorBooks) : [];

              localStorage.setItem(
                "ErrorBooks",
                JSON.stringify([
                  ...ErrorBooks,
                  {
                    ID: newItem?.ID,
                    ClickDate: moment().format("HH:mm DD/MM/YYYY"),
                    JSON: objBooking,
                  },
                ]),
              );

              toast.error(
                `Lưu lịch không thành công. Bạn cần liên hệ hỗ trợ kiểm tra ngay. `,
                {
                  position: toast.POSITION.TOP_RIGHT,
                  autoClose: 3500,
                },
              );

              setBtnLoading((prevState) => ({
                ...prevState,
                isBtnBooking: false,
              }));

              return;
            }
          }

          toast.success(getTextToast(values.Status), {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });

          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnBooking: false,
          }));
          onHideModal();

          queryClient.setQueryData(
            ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
            (oldData) => {
              if (!Array.isArray(oldData)) return oldData;

              const isValidItem =
                Number(filters?.StockID) === Number(newItem.StockID) &&
                filters?.From === moment(newItem.BookDate).format("YYYY-MM-DD");

              // Lịch đã chuyển sang cơ sở khác hoặc ngày khác:
              // nếu đang có trong danh sách hiện tại thì loại bỏ
              if (!isValidItem) {
                return oldData.filter((item) => item.ID !== newItem.ID);
              }

              const allUsers =
                window?.top?.Info?.AllGroups?.flatMap((group) =>
                  Array.isArray(group.Users) ? group.Users : [],
                ) || [];

              if (newItem.UserServiceIDs) {
                const userServiceIDs = newItem.UserServiceIDs.split(",").map(
                  Number,
                );

                newItem.UserServices = allUsers.filter(
                  (user, index, users) =>
                    userServiceIDs.includes(user.ID) &&
                    users.findIndex((item) => item.ID === user.ID) === index,
                );
              }

              if (newItem.UserID) {
                newItem.UserName = allUsers
                  .filter(
                    (user, index, users) =>
                      user.ID === newItem.UserID &&
                      users.findIndex((item) => item.ID === user.ID) === index,
                  )
                  .map((user) => user.FullName)
                  .join(",");
              }

              newItem.RootMinutes = 0;

              if (RootsMinutes?.length > 0 && values.RootIdS?.length > 0) {
                const selectedRootIDs = values.RootIdS.map(
                  (item) => item.value,
                );

                newItem.RootMinutes = RootsMinutes.filter((item) =>
                  selectedRootIDs.includes(item.ID),
                ).reduce(
                  (total, item) => total + (Number(item.ServiceMinutes) || 0),
                  0,
                );
              }

              const TreatmentJson = newItem?.TreatmentJson
                ? JSON.parse(newItem.TreatmentJson)
                : {};

              const rootTitles = values?.RootIdS
                ? values?.RootIdS?.map((item) => item.label).join(",")
                : "";

              const formattedItem = {
                ...newItem,
                start: newItem.BookDate,
                end: moment(newItem.BookDate)
                  .add(getCalendarRootMinutes(newItem.RootMinutes), "minutes")
                  .add(bufferAfterMinutes, "minutes")
                  .toDate(),
                title: rootTitles,
                RootTitles: rootTitles,
                className: `fc-event-solid-${getStatusClss(
                  newItem.Status,
                  newItem,
                )}`,
                resourceIds:
                  topCalendar?.type?.value === "resourceTimelineDay"
                    ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                    : newItem.UserServices?.length > 0
                    ? newItem.UserServices.map((item) => item.ID)
                    : [0],
                MemberCurrent: {
                  FullName:
                    newItem?.IsAnonymous ||
                    newItem.Member?.MobilePhone === "0000000000"
                      ? newItem?.FullName
                      : newItem?.Member?.FullName,
                  MobilePhone:
                    newItem?.IsAnonymous ||
                    newItem.Member?.MobilePhone === "0000000000"
                      ? newItem?.Phone
                      : newItem?.Member?.MobilePhone,
                },
                Star: checkStar(newItem),
                isBook: true,
                CreateDate: initialValue?.ID
                  ? initialValue.CreateDate
                  : newItem.CreateDate,
              };

              const exists = oldData.some((item) => item.ID === newItem.ID);

              let updatedData = exists
                ? oldData.map((item) =>
                    item.ID === newItem.ID ? formattedItem : item,
                  )
                : [...oldData, formattedItem];

              if (filters?.Status?.length > 0) {
                updatedData = updatedData.filter((item) =>
                  filters.Status.includes(item.Status),
                );
              }

              return updatedData;
            },
          );
        }
      } else {
        toast.error(
          `Lưu lịch không thành công! (${JSON.stringify(
            rs?.error || rs?.data?.error || "Unknown error",
          )})`,
          {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 3500,
          },
        );
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnBooking: false,
        }));
      }
    } catch (error) {
      console.error("Lưu lịch thất bại:", error);

      toast.error(
        `Lưu lịch không thành công! (${error?.message || String(error)})`,
        {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 3500,
        },
      );
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onFinish = async (v) => {
    // if (isMultipleMembers) {
    //   pickerConfirmRef?.current?.open({
    //     ...v,
    //     MultipleMembers: v?.MultipleMembers || [],
    //   });
    //   return;
    // }

    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnGuestsArrive: true,
    }));
    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    let Desc = "";
    if (GlobalConfig?.APP?.SL_khach && values.AmountPeople) {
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

    const objBooking = {
      ...values,
      MemberID: values.MemberID.value,
      RootIdS:
        values.RootIdS && values.RootIdS.length > 0
          ? values.RootIdS.map((item) => item.value).toString()
          : null,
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
    }

    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    let Members = {
      ...values.MemberID,
    };

    try {
      if (values.IsMemberCurrent.IsAnonymous) {
        if (!values?.IsMemberCurrent?.MemberPhone) {
          const objCreate = {
            member: {
              MobilePhone: values?.IsMemberCurrent?.MemberCreate?.Phone,
              FullName: values?.IsMemberCurrent?.MemberCreate?.FullName,
              EmptyPhone: true,
              IsNoValidPhone: !GlobalConfig?.Admin?.valid_phone,
              IsAff: 1,
            },
          };
          if (GlobalConfig?.Admin?.BookAddMore) {
            objCreate.member["Source"] = values?.MemberID?.Source?.value || "";
            objCreate.member["Gender"] = values?.MemberID?.gender?.value || "";
            objCreate.member["HomeAddress"] = values?.MemberID?.Address || "";
            objCreate.member["BirthDate"] = values?.MemberID?.Birth
              ? moment(values?.MemberID?.Birth).format("YYYY-MM-DD")
              : null;
          }

          const newMember = await CalendarCrud.createMember(objCreate);
          if (newMember.error) {
            toast.error(newMember.error, {
              position: toast.POSITION.TOP_RIGHT,
              autoClose: 1500,
            });
            setBtnLoading((prevState) => ({
              ...prevState,
              isBtnGuestsArrive: false,
            }));
            return;
          }
          objBooking.MemberID = newMember?.member?.ID;
          Members = { ...newMember?.member };
        } else {
          objBooking.MemberID = values?.IsMemberCurrent?.MemberPhone.ID;
          Members = { ...values?.IsMemberCurrent?.MemberPhone };
        }

        objBooking.FullName = "";
        objBooking.Phone = "";
      }

      var bodyFormCheckIn = new FormData();
      bodyFormCheckIn.append("cmd", "checkin");
      bodyFormCheckIn.append("mid", objBooking.MemberID);
      bodyFormCheckIn.append("desc", "");
      let rsCheckIn = await CalendarCrud.checkinMember(bodyFormCheckIn);

      if (
        GlobalConfig?.Admin?.khachdenmuahangluon &&
        rsCheckIn?.mc?.ID &&
        values.RootIdS &&
        values.RootIdS.length > 0
      ) {
        var bodyFormOrder = new FormData();
        bodyFormOrder.append("CheckInID", rsCheckIn?.mc?.ID);
        bodyFormOrder.append(
          "arr",
          JSON.stringify(values.RootIdS.map((x) => ({ id: x.value, qty: 1 }))),
        );

        await CalendarCrud.addOrderCheckIn(bodyFormOrder);
      }

      let newItemHistory = ArrayHelpers.transformHistory({
        CreateDate: moment().format("HH:mm DD-MM-YYYY"),
        Staff: {
          ID: window?.top?.Info?.User?.ID,
          FullName: window?.top?.Info?.User?.FullName,
        },
        Booking: {
          ...objBooking,
          Members,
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

      objBooking["InfoMore"] = {
        Member: {
          ID: Members?.ID || Members?.value || "",
          FullName:
            Members?.suffix === "0000000000"
              ? values?.FullName || ""
              : Members?.FullName || Members?.label || "",
          MobilePhone:
            Members?.suffix === "0000000000"
              ? values?.Phone || ""
              : Members?.MobilePhone || Members?.suffix || "",
        },
        Roots:
          values.RootIdS && values.RootIdS.length > 0
            ? values.RootIdS.map((item) => ({
                ID: item.value,
                Title: item.label,
              }))
            : null,
      };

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

      objBooking.History = History;

      const dataPost = {
        booking: [objBooking],
      };

      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });

      if (
        rs?.data?.items &&
        rs?.data?.items.length > 0 &&
        rs?.data?.items[0].ID
      ) {
        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        await queryClient.invalidateQueries({
          queryKey: ["ListCalendarRooms"],
        });

        if (GlobalConfig?.Admin?.kpiFinish && values?.CreateBy) {
          let newData = {
            update: [
              {
                BookId: values?.ID,
                Status: GlobalConfig?.Admin?.kpiFinish,
                Insert: true,
              },
            ],
          };
          await CalendarCrud.editTagsMember(newData);
        }

        window?.top?.OnMemberBook &&
          window?.top?.OnMemberBook({
            Member: Members,
            booking: objBooking,
            action: "ADD_EDIT",
          });

        window.top.location.href = `/admin/?mdl=store&act=sell#mp:${objBooking.MemberID}`;
        toast.success(getTextToast(values.Status), {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 1500,
        });
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnGuestsArrive: false,
        }));
        onHideModal();

        queryClient.setQueryData(
          ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
          (oldData) => {
            if (!Array.isArray(oldData)) return oldData;

            if (rs?.data?.items?.length > 0) {
              let newItem = { ...rs.data.items[0] };

              if (newItem.UserServiceIDs) {
                let UserServiceIDsSplit = newItem.UserServiceIDs.split(
                  ",",
                ).map((x) => Number(x));

                if (
                  window?.top?.Info?.AllGroups &&
                  window?.top?.Info?.AllGroups.length > 0
                ) {
                  newItem.UserServices = window?.top?.Info?.AllGroups.flatMap(
                    (g) => (Array.isArray(g.Users) ? g.Users : []),
                  ) // gom tất cả user
                    .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
                    .reduce((acc, user) => {
                      // loại trừ trùng ID
                      if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                      return acc;
                    }, []);
                }
              }

              if (
                newItem.UserID &&
                window?.top?.Info?.AllGroups &&
                window?.top?.Info?.AllGroups.length > 0
              ) {
                newItem.UserName = window?.top?.Info?.AllGroups.flatMap((g) =>
                  Array.isArray(g.Users) ? g.Users : [],
                ) // gom tất cả user
                  .filter((u) => u.ID === newItem.UserID)
                  .reduce((acc, user) => {
                    // loại trừ trùng ID
                    if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                    return acc;
                  }, [])
                  .map((u) => u.FullName)
                  .toString();
              }

              newItem.RootMinutes = 0;

              if (
                RootsMinutes &&
                RootsMinutes.length > 0 &&
                values.RootIdS &&
                values.RootIdS.length > 0
              ) {
                let newRootMinutes = RootsMinutes.filter((x) =>
                  values.RootIdS.map((i) => i.value).includes(x.ID),
                );
                if (newRootMinutes && newRootMinutes.length > 0) {
                  newItem.RootMinutes = newRootMinutes.reduce(
                    (sum, item) => sum + (Number(item.ServiceMinutes) || 0),
                    0,
                  );
                }
              }

              return oldData
                .map((item) => {
                  let TreatmentJson = newItem?.TreatmentJson
                    ? JSON.parse(newItem?.TreatmentJson)
                    : "";

                  return item.ID === newItem.ID
                    ? {
                        ...item,
                        ...newItem,
                        Status: newItem.Status,
                        start: newItem.BookDate,
                        end: moment(newItem.BookDate)
                          .add(
                            getCalendarRootMinutes(newItem.RootMinutes),
                            "minutes",
                          )
                          .add(bufferAfterMinutes, "minutes")
                          .toDate(),
                        title:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        RootTitles:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        className: `fc-event-solid-${getStatusClss(
                          newItem.Status,
                          newItem,
                        )}`,
                        resourceIds:
                          topCalendar?.type?.value === "resourceTimelineDay"
                            ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                            : newItem.UserServices &&
                              Array.isArray(newItem.UserServices) &&
                              newItem.UserServices.length > 0
                            ? newItem.UserServices.map((x) => x.ID)
                            : [0],
                        MemberCurrent: {
                          FullName:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.FullName
                              : newItem?.Member?.FullName,
                          MobilePhone:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.Phone
                              : newItem?.Member?.MobilePhone,
                        },
                        Star: checkStar(newItem),
                        isBook: true,
                        CreateDate: initialValue?.ID
                          ? initialValue.CreateDate
                          : newItem.CreateDate,
                      }
                    : item;
                })
                .filter((x) =>
                  filters.Status && filters.Status.length > 0
                    ? filters.Status.includes(x.Status)
                    : x,
                );
            }
            return oldData;
          },
        );
      } else {
        toast.error(
          `Lưu lịch không thành công! (${JSON.stringify(
            rs?.error || rs?.data?.error || "Unknown error",
          )})`,
          {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 3500,
          },
        );
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnBooking: false,
        }));
      }
    } catch (error) {
      toast.error(`Lưu lịch không thành công! (${JSON.stringify(error)})`, {
        position: toast.POSITION.TOP_RIGHT,
        autoClose: 3500,
      });
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnBooking: false,
      }));
    }
  };

  const onDeleteBooking = async (v) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnDelete: true,
    }));
    let values = { ...v };
    const CurrentStockID = Cookies.get("StockID");
    const u_id_z4aDf2 = Cookies.get("u_id_z4aDf2");

    const dataPost = {
      booking: [
        {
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
          History: {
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
                      ...values,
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
                      ...values,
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
          },
        },
      ],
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
      let rs = await CalendarCrud.postBooking(dataPost, {
        CurrentStockID,
        u_id_z4aDf2,
      });
      await queryClient.invalidateQueries({ queryKey: ["ListCalendarRooms"] });

      let RootsMinutes = await CalendarCrud.getRootsMinutes();

      if (GlobalConfig?.Admin?.kpiCancel && values?.CreateBy) {
        let newData = {
          update: [
            {
              BookId: values?.ID,
              Status: GlobalConfig?.Admin?.kpiCancel,
            },
          ],
        };
        await CalendarCrud.editTagsMember(newData);
      }

      window?.top?.OnMemberBook &&
        window?.top?.OnMemberBook({
          Member: values.MemberID,
          booking: {
            ...values,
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
          },
          action: "DELETE",
        });

      if (isMultipleMembers) {
        ListCalendars.refetch().then(() => {
          toast.success("Hủy lịch thành công !", {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnDelete: false,
          }));
          onHideModal();
        });
      } else {
        toast.success("Hủy lịch thành công !", {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 1500,
        });
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnDelete: false,
        }));
        onHideModal();

        queryClient.setQueryData(
          ["ListCalendars", { ListLock, filters, bufferAfterMinutes }],
          (oldData) => {
            if (!Array.isArray(oldData)) return oldData;

            if (rs?.data?.items?.length > 0) {
              let newItem = { ...rs.data.items[0] };

              if (newItem.UserServiceIDs) {
                let UserServiceIDsSplit = newItem.UserServiceIDs.split(
                  ",",
                ).map((x) => Number(x));

                if (
                  window?.top?.Info?.AllGroups &&
                  window?.top?.Info?.AllGroups.length > 0
                ) {
                  newItem.UserServices = window?.top?.Info?.AllGroups.flatMap(
                    (g) => (Array.isArray(g.Users) ? g.Users : []),
                  ) // gom tất cả user
                    .filter((u) => UserServiceIDsSplit.includes(u.ID)) // lọc user có trong UserService
                    .reduce((acc, user) => {
                      // loại trừ trùng ID
                      if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                      return acc;
                    }, []);
                }
              }

              if (
                newItem.UserID &&
                window?.top?.Info?.AllGroups &&
                window?.top?.Info?.AllGroups.length > 0
              ) {
                newItem.UserName = window?.top?.Info?.AllGroups.flatMap((g) =>
                  Array.isArray(g.Users) ? g.Users : [],
                ) // gom tất cả user
                  .filter((u) => u.ID === newItem.UserID)
                  .reduce((acc, user) => {
                    // loại trừ trùng ID
                    if (!acc.some((u) => u.ID === user.ID)) acc.push(user);
                    return acc;
                  }, [])
                  .map((u) => u.FullName)
                  .toString();
              }

              newItem.RootMinutes = 0;

              if (
                RootsMinutes &&
                RootsMinutes.length > 0 &&
                values.RootIdS &&
                values.RootIdS.length > 0
              ) {
                let newRootMinutes = RootsMinutes.filter((x) =>
                  values.RootIdS.map((i) => i.value).includes(x.ID),
                );
                if (newRootMinutes && newRootMinutes.length > 0) {
                  newItem.RootMinutes = newRootMinutes.reduce(
                    (sum, item) => sum + (Number(item.ServiceMinutes) || 0),
                    0,
                  );
                }
              }

              return oldData
                .map((item) => {
                  let TreatmentJson = newItem?.TreatmentJson
                    ? JSON.parse(newItem?.TreatmentJson)
                    : "";

                  return item.ID === newItem.ID
                    ? {
                        ...item,
                        ...newItem,
                        Status: newItem.Status,
                        start: newItem.BookDate,
                        end: moment(newItem.BookDate)
                          .add(
                            getCalendarRootMinutes(newItem.RootMinutes),
                            "minutes",
                          )
                          .add(bufferAfterMinutes, "minutes")
                          .toDate(),
                        title:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        RootTitles:
                          values.RootIdS && values.RootIdS.length > 0
                            ? values.RootIdS.map(
                                (item) => item.label,
                              ).toString()
                            : "",
                        className: `fc-event-solid-${getStatusClss(
                          newItem.Status,
                          newItem,
                        )}`,
                        resourceIds:
                          topCalendar?.type?.value === "resourceTimelineDay"
                            ? [TreatmentJson?.ID || TreatmentJson?.value || 0]
                            : newItem.UserServices &&
                              Array.isArray(newItem.UserServices) &&
                              newItem.UserServices.length > 0
                            ? newItem.UserServices.map((x) => x.ID)
                            : [0],
                        MemberCurrent: {
                          FullName:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.FullName
                              : newItem?.Member?.FullName,
                          MobilePhone:
                            newItem?.IsAnonymous ||
                            newItem.Member?.MobilePhone === "0000000000"
                              ? newItem?.Phone
                              : newItem?.Member?.MobilePhone,
                        },
                        Star: checkStar(newItem),
                        isBook: true,
                      }
                    : item;
                })
                .filter((x) =>
                  filters.Status && filters.Status.length > 0
                    ? filters.Status.includes(x.Status)
                    : x,
                );
            }
            return oldData;
          },
        );
      }
    } catch (error) {
      console.log(error);
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnDelete: false,
      }));
    }
  };

  return { onSubmitBooking, onFinish, onDeleteBooking };
}
