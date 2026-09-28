import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import CalendarCrud from "../../App/modules/Calendar/_redux/CalendarCrud";
import ModalRoomAdv from "./ModalRoomAdv";

jest.mock("../../App/modules/Calendar/_redux/CalendarCrud", () => ({
  getConfigName: jest.fn()
}));
jest.mock("react-redux", () => ({
  useSelector: selector =>
    selector({
      Auth: {
        Stocks: [
          { ID: 1, Title: "Cơ sở A", ParentID: 10 },
          { ID: 2, Title: "Cơ sở B", ParentID: 10 }
        ]
      }
    })
}));

async function openForm(config) {
  CalendarCrud.getConfigName.mockResolvedValue({
    data: config
      ? [{ Name: "room_nang_Cao", Value: JSON.stringify(config) }]
      : []
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, cacheTime: 0 } }
  });
  render(
    <QueryClientProvider client={client}>
      <ModalRoomAdv>
        {({ open }) => <button onClick={open}>Mở</button>}
      </ModalRoomAdv>
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByText("Mở"));
  await screen.findByText("Thêm loại");
}

afterEach(() => jest.restoreAllMocks());

test("đồng bộ cơ sở, thêm và xoá loại giường mà vẫn giữ số lượng", async () => {
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  await openForm({
    BedTypes: ["Giường đơn", "Giường đôi"],
    Stocks: [
      {
        StockID: 1,
        BedTypes: [
          { Title: "Giường đơn", Qty: 3 },
          { Title: "Giường đôi", Qty: 5 }
        ]
      },
      { StockID: 99, BedTypes: [{ Title: "Giường đơn", Qty: 9 }] }
    ]
  });
  expect(screen.getByLabelText("Số lượng Giường đơn tại Cơ sở A")).toHaveValue(
    3
  );
  expect(screen.getByLabelText("Số lượng Giường đơn tại Cơ sở B")).toHaveValue(
    null
  );
  fireEvent.change(screen.getByLabelText("Tên loại giường"), {
    target: { value: "  Giường tầng  " }
  });
  fireEvent.click(screen.getByText("Thêm loại"));
  expect(screen.getByLabelText("Tên loại giường")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Số lượng Giường tầng tại Cơ sở B"), {
    target: { value: "2" }
  });
  fireEvent.click(screen.getByLabelText("Xoá loại giường Giường đôi"));
  fireEvent.click(screen.getByText("Cập nhật"));
  await waitFor(() =>
    expect(log).toHaveBeenCalledWith({
      BedTypes: ["Giường đơn", "Giường tầng"],
      Stocks: [
        {
          StockID: 1,
          StockTitle: "Cơ sở A",
          BedTypes: [
            { Title: "Giường đơn", Qty: 3 },
            { Title: "Giường tầng", Qty: "" }
          ]
        },
        {
          StockID: 2,
          StockTitle: "Cơ sở B",
          BedTypes: [
            { Title: "Giường đơn", Qty: "" },
            { Title: "Giường tầng", Qty: 2 }
          ]
        }
      ]
    })
  );
});

test("khởi tạo cấu hình trống và chặn tên giường trống hoặc trùng", async () => {
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  await openForm();
  fireEvent.click(screen.getByText("Thêm loại"));
  await screen.findByText("Vui lòng nhập tên loại giường.");
  expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Tên loại giường"), {
    target: { value: "Giường đơn" }
  });
  fireEvent.keyDown(screen.getByLabelText("Tên loại giường"), { key: "Enter" });
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByLabelText("Số lượng Giường đơn tại Cơ sở A")).toHaveValue(
    null
  );
  expect(screen.getByLabelText("Số lượng Giường đơn tại Cơ sở B")).toHaveValue(
    null
  );
  fireEvent.change(screen.getByLabelText("Tên loại giường"), {
    target: { value: "giường đơn" }
  });
  fireEvent.click(screen.getByText("Thêm loại"));
  await screen.findByText("Tên loại giường không được trùng nhau.");
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(log).not.toHaveBeenCalled();
});


test("bấm loại giường để sửa tên, giữ số lượng và không kích hoạt sửa khi xoá", async () => {
  await openForm({
    BedTypes: ["Giường đơn", "Giường đôi"],
    Stocks: [{ StockID: 1, BedTypes: [{ Title: "Giường đơn", Qty: 3 }, { Title: "Giường đôi", Qty: 5 }] }]
  });
  fireEvent.click(screen.getByLabelText("Sửa loại giường Giường đôi"));
  const input = screen.getByLabelText("Tên loại giường");
  expect(input).toHaveValue("Giường đôi");
  expect(input).toHaveFocus();
  expect(screen.getAllByRole("listitem")[1]).toHaveClass("border-primary");
  expect(screen.getByText("Huỷ")).toBeInTheDocument();
  fireEvent.change(input, { target: { value: "Giường đơn" } });
  fireEvent.click(screen.getAllByRole("button", { name: "Cập nhật" }).find(button => button.type === "button"));
  await screen.findByText("Tên loại giường không được trùng nhau.");
  fireEvent.change(input, { target: { value: "Giường VIP" } });
  fireEvent.click(screen.getByLabelText("Xoá loại giường Giường đơn"));
  expect(input).toHaveValue("Giường VIP");
  fireEvent.click(screen.getAllByRole("button", { name: "Cập nhật" }).find(button => button.type === "button"));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByLabelText("Số lượng Giường VIP tại Cơ sở A")).toHaveValue(5);
  expect(screen.getByLabelText("Số lượng Giường VIP tại Cơ sở B")).toHaveValue(null);
  fireEvent.click(screen.getByLabelText("Sửa loại giường Giường VIP"));
  fireEvent.change(input, { target: { value: "Tên chưa lưu" } });
  fireEvent.click(screen.getByText("Huỷ"));
  expect(screen.getByLabelText("Sửa loại giường Giường VIP")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Xoá loại giường Giường VIP"));
  expect(input).toHaveValue("");
  expect(screen.getByText("Thêm loại")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("listitem")).not.toBeInTheDocument());
});
