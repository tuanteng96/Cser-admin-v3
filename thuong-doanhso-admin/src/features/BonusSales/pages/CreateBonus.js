import React, { useEffect, useState } from "react";
import {
  Controller,
  FormProvider,
  useFieldArray,
  useForm,
} from "react-hook-form";
import Select from "react-select";

let getOiOrderGlobal = ({ Items }) => {
  let oiItems = Items || [];
  if (
    window.top?.GlobalConfig?.Admin?.cai_dat_phi?.visible &&
    window.top?.GlobalConfig?.Admin?.cai_dat_phi?.an_tinh_hs_ds
  ) {
    if (
      window.top?.GlobalConfig?.Admin?.cai_dat_phi?.visible &&
      window.top?.GlobalConfig?.Admin?.cai_dat_phi?.an_tinh_hs_ds
    ) {
      oiItems = oiItems.filter(
        (x) =>
          x.ProdTitle !==
            window.top?.GlobalConfig?.Admin?.cai_dat_phi?.TIP?.ProdTitle &&
          x.ProdTitle !==
            window.top?.GlobalConfig?.Admin?.cai_dat_phi?.PHIDICHVU
              ?.ProdTitle &&
          x.ProdTitle !==
            window.top?.GlobalConfig?.Admin?.cai_dat_phi?.PHIQUETTHE?.ProdTitle,
      );
    }
  }
  return oiItems.map((item) => {
    let obj = {
      ...item,
      label: item.ProdTitle,
      value: item.ID,
    };
    if (item.gia_tri_thanh_toan === "NaN") {
      obj.initialRose = item.prodBonus;
    }
    return obj;
  });
};

function CreateBonus({ OrderInfo, loading }) {
  const [isAdvanced, setIsAdvanced] = useState(false);
  const [isPreviewEdit, setIsPreviewEdit] = useState(false);

  const methods = useForm({
    defaultValues: {
      Basic: [], // Theo cài đặt
      Advanced: [], // Nâng cao
      Previews: [],
    },
  });

  const { control, handleSubmit, setValue, reset, watch } = methods;

  const { fields: fieldsBasic } = useFieldArray({
    control,
    name: "Basic",
  });

  const {
    fields: fieldsAdvanced,
    append: appendAdvanced,
    remove: removeAdvanced,
  } = useFieldArray({
    control,
    name: "Advanced",
  });

  const { fields: fieldsPreviews } = useFieldArray({
    control,
    name: "Previews",
  });

  useEffect(() => {
    console.log("OrderInfo changed", OrderInfo);
  }, [OrderInfo]);

  useEffect(() => {
    reset({
      Basic: getOiOrderGlobal({ Items: OrderInfo?.oiItems || [] }).map((x) => ({
        Product: x,
        Staffs: null,
      })),
    });
    setIsAdvanced(false);
  }, []);

  return (
    <FormProvider {...methods}>
      <div className="h-full w-100 d-flex px-3.5 pb-3.5 flex">
        <div className="w-[320px]">
          <div>Tạo hoa hồng, doanh số</div>
          <div>
            <div className="flex justify-between">
              <div>Loại</div>
              <div className="flex gap-4">
                <div className="flex gap-2">
                  <div className="w-5 h-5 bg-[#f4f4f4] rounded"></div>
                  <div>Mặc định</div>
                </div>
                <div className="flex gap-2">
                  <div className="w-5 h-5 bg-[#f4f4f4] rounded"></div>
                  <div>Nâng cao</div>
                </div>
              </div>
            </div>
            {!isAdvanced && (
              <div className="flex flex-col gap-4">
                {fieldsBasic.map((item, index) => (
                  <div key={item.id}>
                    <div className="mb-px">{item?.Product?.ProdTitle}</div>
                    <div>
                      <Controller
                        name={`Basic[${index}].Staffs`}
                        control={control}
                        render={({ field, fieldState }) => (
                          <>
                            <Select
                              classNamePrefix="select"
                              menuPortalTarget={document.body}
                              menuPosition="fixed"
                              styles={{
                                menuPortal: (base) => ({
                                  ...base,
                                  zIndex: 9999,
                                }),
                              }}
                              options={OrderInfo?.nhan_vien || []}
                              className="select-control"
                              placeholder="Chọn nhân viên"
                              value={field.value}
                              onChange={(val) => {
                                field.onChange(
                                  val
                                    ? val.map((k) => ({
                                        ...k,
                                        label: k?.Ratio
                                          ? `${k.Fn} (${k?.Ratio}%)`
                                          : k.Fn,
                                      }))
                                    : null,
                                );
                              }}
                              noOptionsMessage={() => "Không có dữ liệu"}
                            />
                          </>
                        )}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {isAdvanced && <div></div>}
          </div>
          <div>
            <button
              className="w-full font-semibold uppercase btn btn-primary"
              type="button"
            >
              Tiếp tục
            </button>
          </div>
        </div>
        <div className="flex">2</div>
      </div>
    </FormProvider>
  );
}

export default CreateBonus;
