import React, { useEffect, useState } from "react";
import axiosClient from "./axios/axiosClient";
import { getMember } from "./helpers/GlobalHelpers";
import ItemCard from "./ItemCard";
import { useQuery } from "react-query";

if (!process.env.NODE_ENV || process.env.NODE_ENV === "development") {
  window.top.Info = {
    Stocks: [
      {
        ID: 778,
        Title: "Quản lý cơ sở",
        ParentID: 0,
      },
      {
        ID: 12748,
        Title: "Cser Hà Nội",
        ParentID: 778,
      },
      {
        ID: 10053,
        Title: "Cser Hồ Chí Minh",
        ParentID: 778,
      },
    ],
    rightTree: {
      groups: [
        {
          group: "Chức năng khác",
          rights: [
            {
              IsAllStock: true,
              hasRight: true,
              name: "adminTools",
              text: "Công cụ hệ thống",
              subs: [
                {
                  name: "adminTools_byStock",
                  IsAllStock: true,
                  hasRight: true,
                },
              ],
            },
          ],
        },
      ],
    },
    User: {
      ID: 1,
    },
    CrStockID: 12748,
  };

  window.top.token =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBdXRoMlR5cGUiOiJVc2VyRW50IiwiSUQiOiIxIiwiVG9rZW5JZCI6IjEyMjk0MTAyMTE3MDA5OTYiLCJuYmYiOjE3OTMxMTc3NjMsImV4cCI6MTg3OTUxNzc2MywiaWF0IjoxNzkzMTE3NzYzfQ.X997TJUv_AqFv6dNFIKcuejGosXgzdL_Phpf4ZqZTRQ";

  window.top.GlobalConfig = {
    Admin: {
      thuong_ds_nang_cao: false,
      hien_thi_lich_su_chinh_sua_the_tien: true
    },
  };
}

function App() {
  const [targetCardId, setTargetCardId] = useState(null);

  useEffect(() => {
    const parentWindow = window.top;
    const readHash = () => {
      const match = parentWindow.location.hash.match(
        /(?:^#|:)event:moneycards:(\d+)(?=:|$)/,
      );
      setTargetCardId(match ? Number(match[1]) : null);
    };

    try {
      readHash();
      parentWindow.addEventListener("hashchange", readHash);
      return () => parentWindow.removeEventListener("hashchange", readHash);
    } catch {
      // The parent URL is only accessible when the iframe is on the same origin.
    }
  }, []);

  const { Member } = getMember();
  const MoneyCards = useQuery({
    queryKey: ["MoneyCards", Member?.ID],
    queryFn: async () => {
      let { data } = await axiosClient.get(
        `/api/v3/moneycard?cmd=get&memberid=${Member.ID}`
      );
      return data?.data || [];
    },
  });

  useEffect(() => {
    if (!MoneyCards.isSuccess || targetCardId === null) return;

    try {
      const parentWindow = window.top;
      const url = new URL(parentWindow.location.href);
      const hash = url.hash.replace(/:event:moneycards:\d+(?=:|$).*$/, "");
      if (hash === url.hash) return;

      url.hash = hash;
      parentWindow.history.replaceState(parentWindow.history.state, "", url.href);
    } catch {
      // The parent URL is only accessible when the iframe is on the same origin.
    }
  }, [MoneyCards.isSuccess, targetCardId]);

  const visibleCards = (MoneyCards.data || []).filter(
    (item) => targetCardId === null || Number(item.id) === targetCardId,
  );

  return (
    <div className="iframe-cardmoney h-100">
      {MoneyCards.isLoading && (
        <div className="p-15px m-h-100 d-flex align-items-center justify-content-center">
          Đang tải ...
        </div>
      )}
      {!MoneyCards.isLoading && (
        <>
          {visibleCards.length > 0 ? (
            <>
              <div className="hidden p-3 md:block">
                <div className="relative overflow-x-auto">
                  <table className="w-full text-sm border rounded">
                    <thead>
                      <tr>
                        <th
                          className="px-4 py-3 border min-w-[230px] text-left"
                          scope="col"
                        >
                          Tên thẻ tiền
                        </th>
                        {/* <th className="px-4 py-3 border min-w-[230px] max-w-[230px]" scope="col">Giá trị</th> */}
                        {/* <th className="px-4 py-3 border min-w-[230px] max-w-[230px]" scope="col">Giá trị chi tiêu</th> */}
                        <th
                          className="px-4 py-3 border min-w-[230px] text-left"
                          scope="col"
                        >
                          Giá trị còn lại
                        </th>
                        {window.top?.GlobalConfig?.Admin?.the_tien_nang_cao ? (
                          window.top?.Info?.User?.ID === 1 && (
                            <th className="text-center px-4 py-3 border min-w-[160px] max-w-[160px] w-[160px]">
                              #
                            </th>
                          )
                        ) : (
                          <th className="text-center px-4 py-3 border min-w-[170px] max-w-[170px] w-[170px]">
                            #
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleCards.map((item, index) => (
                        <ItemCard
                          item={item}
                          targetCardId={targetCardId}
                          key={item.id}
                          index={index}
                          onRefetch={MoneyCards.refetch}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="p-3 md:hidden">
                {visibleCards.map((item, index) => (
                  <ItemCard
                    item={item}
                    targetCardId={targetCardId}
                    key={item.id}
                    index={index}
                    onRefetch={MoneyCards.refetch}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="text-sm p-15px m-h-100 d-flex align-items-center justify-content-center">
              Chưa có thẻ tiền
            </div>
          )}
          {targetCardId !== null && MoneyCards.data?.length > 1 && (
            <div className="px-3 pb-3 text-center">
              <button
                type="button"
                className="btn btn-primary text-[14px] inline-flex items-center gap-2"
                onClick={() => setTargetCardId(null)}
              >
                Xem thêm
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default App;
