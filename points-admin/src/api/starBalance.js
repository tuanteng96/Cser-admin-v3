import moment from "moment";
import AdminAPI from "./Admin.api";
import ConfigsAPI from "./Config.api";

export async function getStarBalance(MemberID, StockID) {
  const { data: config } = await ConfigsAPI.getValue("doisao");
  const value = config?.data?.[0]?.Value;
  const { Type, Items } = (value ? JSON.parse(value) : null) ?? {};
  if (!Items?.length) return 0;

  const period = Type === "QUARTER" ? "quarter" : Type === "YEAR" ? "year" : "month";
  const now = moment();
  const filters = {
    MemberID,
    from: now.clone().startOf(period).format("YYYY-MM-DD"),
    to: now.clone().endOf(period).format("YYYY-MM-DD"),
    key: "Đổi sao",
  };
  const [{ data: bookings }, { data: vouchers }] = await Promise.all([
    AdminAPI.completedMemberServices({ ...filters, StockID }),
    AdminAPI.memberVoucherExchanges(filters),
  ]);

  const starsByService = new Map(
    Items.map(({ ServiceID, Stars }) => [String(ServiceID), Number(Stars) || 0]),
  );
  const earned = (bookings?.osList ?? []).reduce((total, booking) => {
    const os = booking?.os;
    const serviceId = os?.ProdServiceID2 || os?.ProdServiceID;
    return total + (starsByService.get(String(serviceId)) || 0);
  }, 0);
  const redeemed = (vouchers?.data ?? []).reduce((total, voucher) => {
    const match = /^Đổi sao\s*\(\s*(\d+(?:\.\d+)?)\s*\)\s*$/.exec(voucher?.Desc);
    return total + (match ? Number(match[1]) : 0);
  }, 0);

  return Math.max(0, earned - redeemed);
}
