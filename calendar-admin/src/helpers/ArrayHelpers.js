const ArrayHelpers = {
  transformHistory: (data) => {
    let obj = {
      ...data,
      Booking: {
        AmountPeople: data?.Booking?.AmountPeople?.value || 1,
        AtHome: data?.Booking?.AtHome,
        BookDate: data?.Booking?.BookDate,
        Desc: data?.Booking?.Desc || "",
        FullName: data?.Booking?.FullName || "",
        Phone: data?.Booking?.Phone || "",
        ID: data?.Booking?.ID || 0,
        IsAnonymous: data?.Booking?.IsAnonymous,
        Members: data?.Booking?.Members
          ? {
              FullName: data?.Booking?.Members?.label,
              ID: data?.Booking?.Members?.value,
              MobilePhone: data?.Booking?.Members?.suffix || "",
            }
          : "",
        Roots:
          data?.Booking?.Roots && data?.Booking?.Roots.length > 0
            ? data.Booking?.Roots.map((x) => ({
                label: x.label,
                value: x.value,
              }))
            : null,
        Status: data?.Booking?.Status,
        StockID: data?.Booking?.StockID,
        TagSetting: data?.Booking?.TagSetting
          ? data.Booking?.TagSetting.map((x) => x.value).toString()
          : "",
        TreatmentJson: data?.Booking?.TreatmentJson || "",
        UserServices:
          data?.Booking?.UserServices && data?.Booking?.UserServices.length > 0
            ? data.Booking?.UserServices.map((x) => ({
                label: x.label,
                value: x.value,
              }))
            : null,
      },
    };
    return obj;
  },
};

export default ArrayHelpers;
