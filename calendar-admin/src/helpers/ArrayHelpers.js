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

    if (data?.Booking?.Clients) {
      obj.Booking["Clients"] = data.Booking.Clients;
    }

    return obj;
  },
  convertMultipleMembers: (multipleMembers) => {
    const groupByQty = (key) => {
      const map = new Map();

      multipleMembers.forEach((item) => {
        const values =
          key === "RootIdS" ? (item[key] ? [item[key]] : []) : item[key] || [];

        values.forEach((x) => {
          if (map.has(x.value)) {
            map.get(x.value).Qty++;
          } else {
            map.set(x.value, {
              ...x,
              Qty: 1,
            });
          }
        });
      });

      return [...map.values()];
    };

    return {
      RootIdS: groupByQty("RootIdS"),
      UserServiceIDs: groupByQty("UserServiceIDs"),
    };
  },
  convertMultipleMembersRelations: (multipleMembers = []) => {
    const toArray = (value) =>
      Array.isArray(value) ? value : value ? [value] : [];

    const groupByQty = (key) => {
      const map = new Map();

      multipleMembers.forEach((item) => {
        toArray(item[key]).forEach((x) => {
          if (map.has(x.value)) {
            map.get(x.value).Qty += 1;
          } else {
            map.set(x.value, {
              ...x,
              Qty: 1,
            });
          }
        });
      });

      return [...map.values()];
    };

    const Relations = [];

    multipleMembers.forEach((item, memberIndex) => {
      const roots = toArray(item.RootIdS);
      const users = toArray(item.UserServiceIDs);

      roots.forEach((root) => {
        Relations.push({
          MemberIndex: memberIndex,
          RootID: root.value,
          Root: root,
          UserServiceIDs: users,
        });
      });
    });

    return {
      RootIdS: groupByQty("RootIdS"),
      UserServiceIDs: groupByQty("UserServiceIDs"),
      Relations,
    };
  },
};

export default ArrayHelpers;
