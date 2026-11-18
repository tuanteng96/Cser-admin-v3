import { XMarkIcon } from "@heroicons/react/24/outline";
import StarIcon from "@heroicons/react/24/solid/StarIcon";
import { AnimatePresence, motion } from "framer-motion";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Swal from "sweetalert2";
import AdminAPI from "../api/Admin.api";
import AssetsHelpers from "../helpers/AssetsHelpers";
import StringHelpers from "../helpers/StringHelpers";

function serializeVoucherIds(value) {
  if (Array.isArray(value)) return value.map((item) => item.ID).join(",");
  return typeof value === "string" ? value : "";
}

function PickerExchangePointVoucherView({
  children,
  MemberID,
  data,
  disabled,
  balanceAvailable,
  rewardType,
  refreshBalance,
  onClose,
}) {
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);
  const titleId = useId();
  const trigger = useRef(null);
  const isStars = rewardType === "stars";
  const unit = isStars ? "sao" : "điểm";

  const changeMutation = useMutation({
    mutationFn: async () => {
      if (isStars) {
        let balance;
        try {
          balance = await refreshBalance();
        } catch {
          throw new Error("Không tải được số sao. Vui lòng thử lại.");
        }
        if (balance == null || Number(data.Point) > balance) {
          throw new Error("Không đủ sao để đổi quà.");
        }
      }

      const body = {
        MemberID,
        GiftID: data.ID,
        Voucher: data.Data
          ? {
              ...data.Data,
              ...(isStars && { Desc: `Đổi sao (${data.Point || 0})` }),
              ForCates: serializeVoucherIds(data.Data.ForCates),
              ForProds: serializeVoucherIds(data.Data.ForProds),
            }
          : null,
      };
      const { data: result } = await AdminAPI.clientChangePointVoucher({
        data: body,
      });
      if (isStars && !result?.mp)
        throw new Error("Không đổi được quà. Vui lòng thử lại.");
    },
    onSettled: (_, error) => {
      if (!isStars) {
        if (!error)
          return queryClient.invalidateQueries({ queryKey: ["Points"] });
        return;
      }

      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["StarBalance", MemberID] }),
        queryClient.invalidateQueries({ queryKey: ["Points"] }),
        queryClient.invalidateQueries({
          queryKey: ["PointsChange", MemberID, rewardType],
        }),
      ]);
    },
  });

  const open = (event) => {
    trigger.current = event.currentTarget;
    setVisible(true);
  };
  const close = () => {
    if (changeMutation.isPending) return;
    setVisible(false);
    trigger.current?.focus();
  };

  const onChangePoint = async () => {
    if (disabled || changeMutation.isPending) return;

    if (isStars) {
      const confirmation = await Swal.fire({
        customClass: {
          container: "!z-[125002]",
          confirmButton: "!bg-primary",
        },
        heightAuto: false,
        title: "Xác nhận đổi sao?",
        text: `Đổi ${data.Title} với ${data.Point} sao?`,
        showCancelButton: true,
        confirmButtonText: "Đổi sao",
        cancelButtonText: "Đóng",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        allowEscapeKey: () => !Swal.isLoading(),
        preConfirm: async () => {
          try {
            await changeMutation.mutateAsync();
            return true;
          } catch (error) {
            Swal.showValidationMessage(
              error.name === "AxiosError"
                ? "Không đổi được quà. Vui lòng thử lại."
                : error.message,
            );
            return false;
          }
        },
      });
      if (!confirmation.isConfirmed) return;
    } else {
      try {
        await changeMutation.mutateAsync();
      } catch {
        window.top?.toastr?.error(
          "",
          "Đã có lỗi xảy ra, vui lòng thử lại sau!",
          { timeOut: 1000 },
        );
        return;
      }
    }

    setVisible(false);
    onClose?.();
    window.top?.top?.UpdatePresents?.({ forceReload: true });
    if (window.top?.toastr) {
      window.top.toastr.success("", "Đổi quà tặng thành công!", {
        timeOut: 1000,
      });
    } else if (isStars) {
      void Swal.fire({
        customClass: {
          popup: "!w-full !max-w-sm !rounded-xl !px-5 !py-6",
          icon: "!my-0 !text-[11px]",
          title: "!px-0 !pt-3 !text-balance !text-xl !font-semibold !leading-snug !text-gray-700",
          actions: "!mt-5",
          confirmButton: "!m-0 !min-h-[44px] !rounded-md !bg-primary !px-5",
        },
        icon: "success",
        title: "Đổi quà tặng thành công!",
        confirmButtonText: "Đóng",
        heightAuto: false,
      });
    }
  };

  return (
    <AnimatePresence initial={false}>
      <>
        {children({ open, close })}
        {visible &&
          createPortal(
            <div className="fixed z-[125001] inset-0 flex justify-end flex-col">
              <motion.div
                key={visible}
                className="absolute inset-0 bg-black/[.2] dark:bg-black/[.4] z-10"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={close}
              ></motion.div>
              <motion.div
                role="dialog"
                aria-labelledby={titleId}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.stopPropagation();
                    close();
                  }
                }}
                className="relative flex flex-col z-20 bg-white rounded-t-[var(--f7-sheet-border-radius)] h-[90%]"
                initial={{ opacity: 0, translateY: "100%" }}
                animate={{ opacity: 1, translateY: "0%" }}
                exit={{ opacity: 0, translateY: "100%" }}
              >
                <div className="relative px-4 py-5 text-xl font-semibold text-left">
                  <h2 id={titleId}>Thông tin quà tặng</h2>
                  <button
                    type="button"
                    aria-label="Đóng thông tin quà"
                    className="absolute top-0 right-0 flex items-center justify-center w-12 h-full"
                    onClick={close}
                    disabled={changeMutation.isPending}
                    autoFocus
                  >
                    <XMarkIcon className="w-6" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-col h-full px-4 overflow-auto overscroll-contain">
                  <div>
                    <img
                      alt=""
                      className="rounded-lg w-100"
                      src={AssetsHelpers.toAbsoluteUrl(data?.Photo)}
                      onError={(e) => {
                        e.currentTarget.src = AssetsHelpers.toAbsoluteUrl(
                          "no-product.png",
                          "/images/",
                        );
                      }}
                    />
                  </div>
                  <div className="pt-4">
                    <div className="pb-4 mb-4 border-b border-gray-200">
                      <div className="mb-1 text-base font-semibold">
                        {data?.Title}
                      </div>
                      <div className="flex items-center gap-1 font-semibold text-danger">
                        <span>
                          {data?.Point}
                          {!isStars && " điểm"}
                        </span>
                        {isStars && (
                          <>
                            <StarIcon
                              className="size-5 shrink-0 text-warning"
                              aria-hidden="true"
                            />
                            <span className="sr-only">sao</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div
                      className="text-gray-700"
                      dangerouslySetInnerHTML={{
                        __html: StringHelpers.fixedContentDomain(data?.Desc),
                      }}
                    ></div>
                    <div
                      className="text-gray-700"
                      dangerouslySetInnerHTML={{
                        __html: StringHelpers.fixedContentDomain(data.Detail),
                      }}
                    ></div>
                  </div>
                </div>
                <div className="p-4">
                  <button
                    onClick={onChangePoint}
                    type="button"
                    className="w-full h-12 px-5 text-white rounded bg-success disabled:opacity-40"
                    disabled={disabled || changeMutation.isPending}
                  >
                    {changeMutation.isPending && "Đang thực hiện…"}
                    {!changeMutation.isPending && !disabled && "Đổi quà"}
                    {!changeMutation.isPending &&
                      disabled &&
                      (balanceAvailable
                        ? `Không đủ ${unit}`
                        : "Chưa có số sao khả dụng")}
                  </button>
                </div>
              </motion.div>
            </div>,
            document.getElementById("root"),
          )}
      </>
    </AnimatePresence>
  );
}

export default PickerExchangePointVoucherView;
