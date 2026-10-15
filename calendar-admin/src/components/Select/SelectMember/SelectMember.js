import React, { useMemo, useEffect } from "react";
import { useSelector } from "react-redux";
import AsyncSelect from "react-select/async";
import debounce from "lodash.debounce";
import CalendarCrud from "../../../App/modules/Calendar/_redux/CalendarCrud";
import { toUrlServer } from "../../../helpers/AssetsHelpers";

function SelectMember({ removeMembers, ...props }) {
  const { AuthCrStockID } = useSelector(({ Auth }) => ({
    AuthCrStockID: Auth.CrStockID,
  }));

  // Debounce 300ms
  const debouncedLoadOptions = useMemo(() => {
    const fetchMembers = async (inputValue) => {
      const { data } = await CalendarCrud.getMembers(inputValue, AuthCrStockID);

      const result = data
        .map((item) => ({
          value: item.id,
          label: item.text,
          phone: item.suffix,
          Thumbnail: toUrlServer("/images/user.png"),
        }))
        .filter((x) =>
          removeMembers && removeMembers.length > 0
            ? !removeMembers.includes(x.value)
            : true
        );

      return result;
    };

    return debounce((inputValue, callback) => {
      fetchMembers(inputValue).then(callback);
    }, 300);
  }, [removeMembers, AuthCrStockID]);

  // Cleanup để tránh memory leak
  useEffect(() => {
    return () => debouncedLoadOptions.cancel();
  }, [debouncedLoadOptions]);

  return (
    <AsyncSelect
      key={JSON.stringify(removeMembers)}
      cacheOptions
      defaultOptions
      loadOptions={debouncedLoadOptions}
      {...props}
    />
  );
}

export default SelectMember;
