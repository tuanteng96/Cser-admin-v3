import moment from "moment";
import AdminAPI from "./Admin.api";
import ConfigsAPI from "./Config.api";

export function getRedeemedStars(desc) {
  const match = /^\s*Đổi sao\s*\(\s*(\d+(?:\.\d+)?)\s*\)\s*$/.exec(desc);
  return match ? Number(match[1]) : null;
}

export async function getStarBalance(MemberID, StockID) {
  const { data: config } = await ConfigsAPI.getValue("doisao");
  const value = config?.data?.[0]?.Value;
  const { Type, Items } = (value ? JSON.parse(value) : null) ?? {};

  const period = Type === "QUARTER" ? "quarter" : Type === "YEAR" ? "year" : "month";
  const now = moment();
  const filters = {
    MemberID,
    from: now.clone().startOf(period).format("YYYY-MM-DD"),
    to: now.clone().endOf(period).format("YYYY-MM-DD"),
    key: "Đổi sao",
  };
  const [bookingsResponse, { data: vouchers }] = await Promise.all([
    Items?.length ? AdminAPI.completedMemberServices({ ...filters, StockID }) : null,
    AdminAPI.memberVoucherExchanges(filters),
  ]);

  const starsByService = new Map(
    (Items ?? []).map(({ ServiceID, Stars }) => [String(ServiceID), Number(Stars) || 0]),
  );
  const earned = (bookingsResponse?.data?.osList ?? []).reduce((total, booking) => {
    const os = booking?.os;
    const serviceId = os?.ProdServiceID2 || os?.ProdServiceID;
    return total + (starsByService.get(String(serviceId)) || 0);
  }, 0);
  const history = vouchers?.data ?? [];
  const redeemed = history.reduce(
    (total, voucher) => total + (getRedeemedStars(voucher?.Desc) ?? 0),
    0,
  );

  return { balance: Math.max(0, earned - redeemed), history };
}
