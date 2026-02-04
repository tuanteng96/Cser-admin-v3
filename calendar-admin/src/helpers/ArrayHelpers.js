const ArrayHelpers = {
  transformHistory: (data) => {
    let obj = { ...data };
    if (obj.Booking) {
      obj.Booking["AmountPeople"] = obj.Booking?.AmountPeople?.value || 1;
      obj.Booking["Members"] = obj.Booking?.Members
        ? {
            label: obj.Booking?.Members?.label,
            value: obj.Booking?.Members?.value,
            phone: obj.Booking?.Members?.suffix || "",
            StockID: obj.Booking?.Members?.StockID || "",
          }
        : null;
      obj.Booking["Roots"] = obj.Booking?.Roots
        ? obj.Booking?.Roots.map((x) => ({
            label: x.label,
            value: x.value,
          }))
        : null;
      obj.Booking["TagSetting"] = obj.Booking?.TagSetting
        ? obj.Booking?.TagSetting.map((x) => x.value).toString()
        : null;
      obj.Booking["UserServices"] = obj.Booking?.UserServices
        ? obj.Booking?.UserServices.map((x) => ({
            label: x.label,
            value: x.value,
            groupid: x.groupid,
          }))
        : null;
      if (obj.Booking["UserServiceIDs"]) delete obj.Booking["UserServiceIDs"];
      if (obj.Booking["History"]) delete obj.Booking["History"];
      if (obj.Booking["RootIdS"]) delete obj.Booking["RootIdS"];
    }
    return obj;
  },
};

export default ArrayHelpers;
