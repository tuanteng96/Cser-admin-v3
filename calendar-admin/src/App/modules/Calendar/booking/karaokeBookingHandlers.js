import Cookies from "js-cookie";
import { toast } from "react-toastify";
import moment from "moment";
import { isEqual, omit } from "lodash";
import ArrayHelpers from "../../../../helpers/ArrayHelpers";
import CalendarCrud from "../_redux/CalendarCrud";
import { createSharedBookingHandlers } from "./sharedBookingHandlers";

export function createKaraokeBookingHandlers(context) {
  const {
    AuthCrStockID,
    GlobalConfig,
    getTextToast,
    isMultipleMembers,
    onHideModal,
    queryClient,
    setBtnLoading,
  } = context;

  const resolveWalkIn = async (values) => {
    const customer = values.MemberID;
    const isNewWalkIn =
      !values.ID &&
      (!customer ||
        customer.__type === "walkin" ||
        (!customer.value && customer.PassersBy));
    if (!isNewWalkIn) return values;

    const { Member: member } = (await CalendarCrud.getNextMember()) ?? {};
    if (!member?.ID) throw new Error("Không tạo được khách vãng lai.");

    const enteredName = values.FullName?.trim();
    const enteredPhone = values.Phone?.trim();

    const memberName = enteredName
      ? `KH - ${member.ID} - ${enteredName}`
      : `KH - ${member.ID}`;
    const memberPhone = enteredPhone || member.MobilePhone;

    const updated = await CalendarCrud.addEditMember({
      member: {
        ...member,
        Birth: member.BirthDate
          ? moment(member.BirthDate, "YYYY-MM-DD").format("DD/MM/YYYY")
          : "",
        FullName: memberName,
        MobilePhone: memberPhone,
      },
    });
    if (updated?.error || !updated?.Member) {
      throw new Error("Không cập nhật được thông tin khách vãng lai.");
    }

    return {
      ...values,
      FullName: enteredName || memberName,
      MemberID: {
        ...member,
        ...updated.Member,
        ID: member.ID,
        value: member.ID,
        label: memberName,
        FullName: memberName,
        MobilePhone: member.MobilePhone,
        suffix: member.MobilePhone,
        PassersBy: true,
      },
    };
  };

  const createSelectedMember = (customer) => {
    const member = {
      MobilePhone: customer.suffix,
      FullName: customer.text,
      EmptyPhone: true,
      IsAff: 1,
      IsNoValidPhone: !GlobalConfig?.Admin?.valid_phone,
    };

    if (GlobalConfig?.Admin?.BookAddMore) {
      member.Source = customer.Source?.value || "";
      member.Gender = customer.gender?.value || "";
      member.HomeAddress = customer.Address || "";
      member.BirthDate = customer.Birth
        ? moment(customer.Birth).format("YYYY-MM-DD")
        : null;
    }

    return CalendarCrud.createMember({ member }, AuthCrStockID);
  };

  const onSubmitBooking = async (v, formikHelpers) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnBooking: true,
    }));

    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    try {
      values = await resolveWalkIn(values);
    } catch (error) {
      formikHelpers.setFieldError(
        "MemberID",
        error?.message || "Xảy ra lỗi khi tạo khách hàng.",
      );
      setBtnLoading((prevState) => ({ ...prevState, isBtnBooking: false }));
      return;
    }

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

    try {
      if (values?.MemberID?.isCreate && !values.MemberID?.PassersBy) {
        const newMember = await createSelectedMember(values.MemberID);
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

      let rs = await CalendarCrud.postBooking(dataPost);

      if (
        rs?.data?.items &&
        rs?.data?.items.length > 0 &&
        rs?.data?.items[0].ID
      ) {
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

        toast.success(getTextToast(values.Status), {
          position: toast.POSITION.TOP_RIGHT,
          autoClose: 1500,
        });

        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnBooking: false,
        }));
        onHideModal();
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

  const onFinish = async (v, formikHelpers) => {
    setBtnLoading((prevState) => ({
      ...prevState,
      isBtnGuestsArrive: true,
    }));
    let values = {
      ...v,
      MultipleMembers: v?.MultipleMembers || [],
    };
    
    if (!values.ID) {
      try {
        values = await resolveWalkIn(values);
      } catch (error) {
        formikHelpers.setFieldError(
          "MemberID",
          error?.message || "Xảy ra lỗi khi tạo khách hàng.",
        );
        setBtnLoading((prevState) => ({
          ...prevState,
          isBtnGuestsArrive: false,
        }));
        return;
      }
    }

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
      ...(!values.ID && { IsAnonymous: values.MemberID?.PassersBy || false }),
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
      if (
        !values.ID &&
        values.MemberID?.isCreate &&
        !values.MemberID.PassersBy
      ) {
        const newMember = await createSelectedMember(values.MemberID);
        if (newMember?.error || !newMember?.member?.ID) {
          toast.error(newMember?.error || "Không tạo được khách hàng.", {
            position: toast.POSITION.TOP_RIGHT,
            autoClose: 1500,
          });
          setBtnLoading((prevState) => ({
            ...prevState,
            isBtnGuestsArrive: false,
          }));
          return;
        }
        objBooking.MemberID = newMember.member.ID;
        objBooking.FullName = values.MemberID.text;
        objBooking.Phone = values.MemberID.suffix;
        Members = newMember.member;
      } else if (values.ID && values.IsMemberCurrent?.IsAnonymous) {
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

      let isCheckIn = true;

      if (v?.TreatmentJson?.label) {
        let RootsMinutes = await CalendarCrud.getRootsMinutes();

        let RootsBuy = (RootsMinutes || []).filter(
          (x) => x.Rels && x.Rels.split(",").includes(v?.TreatmentJson?.label),
        );

        if (RootsBuy && RootsBuy.length > 0) {
          const session = await window.top?.appPOS?.orders(
            objBooking.MemberID,
            RootsBuy.map((x) => ({
              id: x?.ID,
              qty: 1,
            })),
          );
          const sessions = RootsBuy.map((x) => ({
            eq: {
              ProdServiceID: x.ID,
            },
            BookDate: moment().format("YYYY-MM-DD HH:mm"),
            status: "doing",
            users: [],
            room: {
              Title: v.TreatmentJson.label,
              ID: v.TreatmentJson.value,
            },
          }));
          if (session?.setStatus) {
            await session.setStatus(sessions);

            isCheckIn = false;
          }
        }
      }

      if (isCheckIn) {
        var bodyFormCheckIn = new FormData();
        bodyFormCheckIn.append("cmd", "checkin");
        bodyFormCheckIn.append("mid", objBooking.MemberID);
        bodyFormCheckIn.append("desc", "");
        await CalendarCrud.checkinMember(bodyFormCheckIn, AuthCrStockID);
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
          isBtnGuestsArrive: false,
        }));
      }
    } catch (error) {
      console.error("Lưu lịch thất bại:", error);
      const response = error?.response?.data;
      const detail = response?.error || error?.error;
      const message =
        (typeof detail === "string" ? detail : detail?.message) ||
        response?.message ||
        error?.message ||
        (typeof error === "string" && error) ||
        "Lỗi không xác định";

      toast.error(`Lưu lịch không thành công! (${message})`, {
        position: toast.POSITION.TOP_RIGHT,
        autoClose: 3500,
      });
      setBtnLoading((prevState) => ({
        ...prevState,
        isBtnGuestsArrive: false,
      }));
    }
  };

  const { onDeleteBooking } = createSharedBookingHandlers(context);
  return { onSubmitBooking, onFinish, onDeleteBooking };
}
