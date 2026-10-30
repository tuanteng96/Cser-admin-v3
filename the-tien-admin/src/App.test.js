import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import App from "./App";
import axiosClient from "./axios/axiosClient";

jest.mock("./axios/axiosClient", () => ({ get: jest.fn() }));
jest.mock("./helpers/GlobalHelpers", () => ({
  getMember: () => ({ Member: { ID: 45698 } }),
}));

const card = {
  id: 83618,
  ten: "Thẻ tiền kiểm tra",
  gia_tri_chi_tieu: 0,
  su_dung: 0,
  gia_tri_chi_tieu_sp: 0,
  su_dung_sp: 0,
  gia_tri_chi_tieu_dv: 0,
  su_dung_dv: 0,
  gioi_han_sp: 0,
  gioi_han_dv: 0,
};

beforeEach(() => {
  axiosClient.get.mockImplementation((url) =>
    Promise.resolve({ data: { data: url.includes("cmd=get") ? [card] : [] } }),
  );
  window.history.replaceState(null, "", "/");
  Element.prototype.scrollIntoView = jest.fn();
  jest.spyOn(Element.prototype, "getClientRects").mockImplementation(function () {
    // jsdom has no layout; simulate which responsive container is visible.
    /* eslint-disable testing-library/no-node-access */
    const hidden = window.innerWidth < 768
      ? this.closest(".hidden")
      : this.closest(".md\\:hidden");
    /* eslint-enable testing-library/no-node-access */
    return hidden ? [] : [{}];
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

const renderApp = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <App />
  </QueryClientProvider>,
);

test.each([390, 1024])("shows compact edit history below status only when enabled at width %s", async (width) => {
  window.innerWidth = width;
  window.top.GlobalConfig = { Admin: { hien_thi_lich_su_chinh_sua_the_tien: true } };
  const edit = { date: "2026-10-30T16:48:08", UserName: "Administrator", desc: "Khách hàng:Khách thử; Id Thẻ tiền: 83934. Giá trị thẻ tiền:10000000 -> 15000000" };
  axiosClient.get.mockImplementation((url) => Promise.resolve({ data: { data:
    url.includes("cmd=get") ? [{ ...card, Lich_su_chinh_sua: [edit] }] : [{ ngay: edit.date, gia_tri: 1000 }],
  } }));
  window.history.replaceState(null, "", "/#mp:45698:event:moneycards:83618");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const app = () => <QueryClientProvider client={client}><App /></QueryClientProvider>;
  const { rerender } = render(app());
  await screen.findByText("1,000");
  const statuses = screen.getAllByText("Đang sử dụng");
  screen.getAllByText("Administrator").forEach((history, idx) => {
    expect(statuses[idx].compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  expect(screen.getAllByText("Administrator")).toHaveLength(2);
  screen.getAllByText("- Giá trị thẻ tiền:10000000 -> 15000000").forEach((description) => {
    expect(description).toHaveClass("font-normal");
  });
  expect(screen.queryByText(/Khách thử|Id Thẻ tiền:/)).not.toBeInTheDocument();
  expect(screen.queryByText("Lịch sử sử dụng")).not.toBeInTheDocument();
  expect(screen.getAllByText("16:48 30/10/2026")).toHaveLength(3);

  window.top.GlobalConfig.Admin.hien_thi_lich_su_chinh_sua_the_tien = false;
  rerender(app());
  expect(screen.getByText("1,000")).toBeInTheDocument();
  expect(screen.queryByText("Administrator")).not.toBeInTheDocument();
  delete window.top.GlobalConfig;
});

test.each([390, 1024])("opens and scrolls to the linked card after loading at width %s", async (width) => {
  window.innerWidth = width;
  window.history.replaceState(null, "", "/#mp:45698:event:moneycards:83618");
  renderApp();
  await waitFor(() => expect(screen.getAllByText("Giá trị thẻ tiền")).toHaveLength(1));
  await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
    behavior: "smooth", block: "start",
  }));
  expect(axiosClient.get).toHaveBeenCalledWith("/api/v3/moneycard?cmd=detail&id_the_tien=83618");
  expect(window.location.hash).toBe("#mp:45698");
  expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
});

test.each([{ cards: [] }, { cards: [card] }])("cleans the parent URL only after data loads, including a missing card (%j)", async ({ cards }) => {
  let resolveCards;
  axiosClient.get.mockReturnValueOnce(new Promise((resolve) => {
    resolveCards = resolve;
  }));
  const path = "/admin/?mdl=store&act=sell";
  window.history.replaceState({ keep: true }, "", `${path}#mp:45698:event:moneycards:123`);
  renderApp();
  expect(screen.getByText("Đang tải ...")).toBeInTheDocument();
  expect(window.location.hash).toBe("#mp:45698:event:moneycards:123");

  await act(async () => resolveCards({ data: { data: cards } }));
  await waitFor(() => expect(window.location.hash).toBe("#mp:45698"));
  expect(window.location.pathname + window.location.search).toBe(path);
  expect(window.history.state).toEqual({ keep: true });
  expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  expect(screen.queryByText(card.ten)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
});

test("ignores other events and card IDs, then handles a parent hash change", async () => {
  window.innerWidth = 1024;
  window.history.replaceState(null, "", "/#mp:45698:event:orders:83618");
  renderApp();
  await screen.findAllByText(card.ten);
  expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
  expect(screen.queryByText("Giá trị thẻ tiền")).not.toBeInTheDocument();
  act(() => {
    window.history.replaceState(null, "", "/#mp:45698:event:moneycards:123");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(screen.queryByText("Giá trị thẻ tiền")).not.toBeInTheDocument();
  act(() => {
    window.history.replaceState(null, "", "/#mp:45698:event:moneycards:83618");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  await waitFor(() => expect(screen.getAllByText("Giá trị thẻ tiền")).toHaveLength(1));
});

test.each([390, 1024])("filters the linked card and restores all cards at width %s", async (width) => {
  window.innerWidth = width;
  const otherCard = { ...card, id: 123, ten: "Thẻ tiền khác" };
  axiosClient.get.mockResolvedValueOnce({ data: { data: [otherCard, { ...card, id: String(card.id) }] } });
  window.history.replaceState(null, "", "/#mp:45698:event:moneycards:83618");
  renderApp();

  await screen.findAllByText(card.ten);
  expect(screen.queryByText(otherCard.ten)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
  expect(screen.getAllByText(otherCard.ten)).toHaveLength(2);
  expect(screen.getAllByText(card.ten)).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();

  act(() => {
    window.history.replaceState(null, "", "/#mp:45698:event:moneycards:123");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(screen.queryByText(card.ten)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Xem thêm" })).toBeInTheDocument();
});
