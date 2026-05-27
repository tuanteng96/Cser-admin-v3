import { XMarkIcon } from "@heroicons/react/24/outline";
import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Controller, useForm } from "react-hook-form";
import {
  useMutation,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { NumericFormat } from "react-number-format";
import clsx from "clsx";
import { AdminAPI, ConfigsAPI } from "../api";
import { AssetsHelpers, StringHelpers } from "../helpers";

function PickerExchangePointVoucher({
  children,
  MemberID,
  Points,
  data,
  disabled,
  onClose,
}) {
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);

  let open = () => {
    setVisible(true);
  };

  let close = () => {
    setVisible(false);
  };

  const changeMutation = useMutation({
    mutationFn: async (body) => {
      let rs = await AdminAPI.clientChangePointVoucher(body);
      await queryClient.invalidateQueries(["Points"]);

      return rs;
    },
  });

  const onChangePoint = () => {
    let dataPost = {
      MemberID: MemberID,
      GiftID: data?.ID,
      Voucher: null,
    };
    if (data?.Data) {
      dataPost.Voucher = {
        ...data.Data,
        ForCates: data.Data?.ForCates
          ? data.Data?.ForCates.map((x) => x.ID).toString()
          : "",
        ForProds: data.Data?.ForProds
          ? data.Data?.ForProds.map((x) => x.ID).toString()
          : "",
      };
    }
    changeMutation.mutate(
      {
        data: dataPost,
      },
      {
        onSuccess: (rs) => {
          window?.top?.top?.UpdatePresents &&
            window?.top?.top?.UpdatePresents({ forceReload: true });

          window.top?.toastr &&
            window.top?.toastr.success("", "Đổi quà tặng thành công!", {
              timeOut: 1000,
            });
          close();

          setTimeout(() => {
            onClose?.();
          }, 50);
        },
        onError: (err) => {
          window.top?.toastr &&
            window.top?.toastr.error(
              "",
              "Đã có lỗi xảy ra, vui lòng thử lại sau!",
              {
                timeOut: 1000,
              },
            );
        },
      },
    );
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
                className="relative flex flex-col z-20 bg-white rounded-t-[var(--f7-sheet-border-radius)] h-[90%]"
                initial={{ opacity: 0, translateY: "100%" }}
                animate={{ opacity: 1, translateY: "0%" }}
                exit={{ opacity: 0, translateY: "100%" }}
              >
                <div className="relative px-4 py-5 text-xl font-semibold text-left">
                  Thông tin quà tặng
                  <div
                    className="absolute top-0 right-0 flex items-center justify-center w-12 h-full"
                    onClick={close}
                  >
                    <XMarkIcon className="w-6" />
                  </div>
                </div>
                <div className="flex flex-col h-full px-4 overflow-auto">
                  <div>
                    <img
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
                      <div className="font-semibold text-danger">
                        {data?.Point} điểm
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
                    {changeMutation.isPending ? (
                      "Đang thực hiện ..."
                    ) : (
                      <>{disabled ? "Không đủ điểm" : "Đổi Quà"}</>
                    )}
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

export default PickerExchangePointVoucher;
