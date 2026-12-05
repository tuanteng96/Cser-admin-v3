import getClassSalaryByStartTime from "./getClassSalaryByStartTime";

const toAmount = value => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
};

export default function getClassSalary(data, timeBegin = data?.TimeBegin) {
  let salary = data?.Class?.SalaryJSON;
  if (typeof salary === "string") {
    try {
      salary = JSON.parse(salary);
    } catch {
      return null;
    }
  }

  const teacherLevel = data?.Teacher?.Level;
  switch (salary?.Type) {
    case "LUONG_CO_DINH":
      return toAmount(salary.Value);
    case "LUONG_THEO_SO_HOC_VIEN": {
      const students = data?.Member?.Lists || [];
      const studentCount = window.top?.GlobalConfig?.Admin
        ?.lop_hoc_pt_luong_hv_diem_danh
        ? students.filter(student => student.Status === "DIEM_DANH_DEN").length
        : students.length;
      const amount = toAmount(salary.Value) * studentCount;
      return salary.MaxValue == null || salary.MaxValue === ""
        ? amount
        : Math.min(amount, toAmount(salary.MaxValue));
    }
    case "LUONG_THEO_GIO":
    case "LUONG_THEO_CAP_BAC_THEO_GIO":
      return Math.round(
        toAmount(getClassSalaryByStartTime(timeBegin, salary, teacherLevel))
      );
    case "LUONG_THEO_CAP_BAC":
      return toAmount(
        salary.Levels?.find(
          level => teacherLevel && level?.Name === teacherLevel
        )?.Value
      );
    default:
      return salary?.Type ? 0 : null;
  }
}
