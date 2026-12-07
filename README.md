# 行政會議與計畫績效管理系統

專為行政人員設計的會議紀錄與 USR 計畫管考前端系統，採用 React 19 + Vite 6 + TypeScript + Tailwind CSS，並支援 Cloud Firestore 雲端即時同步與本機示範模式。

## 功能模組

1. 總覽儀表板：年度會議場次、總參與人次、KPI 平均達成率與參與人員結構分布。
2. 會議紀錄管理：
   * 所有日期、時間皆透過開窗選擇器（Modal Picker）點選，免手動輸入格式。
   * 依年度自動切換人數統計欄位（2025 年舊制 5 欄 / 2026 年起新制四大分區 10 欄）並即時加總。
   * 內建會議參與人員明細，直接從在職職員名冊下拉選取並指定會議角色。
   * 支援日期區間開窗篩選、關鍵字搜尋與 Excel 相容 CSV 報表匯出。
3. KPI 與會議性質設定：設定年度計畫 KPI 目標與會議性質對應關聯（最多 10 項），系統自動依會議性質統計 KPI 達成場次。
4. 職員名冊管理：維護職員姓名、所屬單位、職稱與在職狀態，一鍵切換在職 / 離職。
5. 獲獎與教師社群紀錄：整合 USR 服務優良獎項（學年度開窗）、校外競賽獲獎與教師社群（關聯職員主持人）三項紀錄表。

## Firestore 統一集合架構

本系統已將原設計之 2025 與 2026 分表整併為統一 Collections（搭配 `year` 欄位，未來 2027 年起免改程式即可擴充）：

| Firestore Collection | 對應原資料表 | 說明 |
| :--- | :--- | :--- |
| `staff` | `ps001` | 職員基本資料 |
| `meetings` | `mt001`、`mt001_2026` | 年度會議紀錄（含 `year` 欄位） |
| `meeting_participants` | `mt002`、`mt002_2026` | 會議參與人員明細（含 `year` 欄位） |
| `kpis` | `kpi001`、`kpi001_2026` | KPI 目標與量化指標（含 `year` 欄位） |
| `meeting_types` | `kpi002`、`kpi002_2026` | 會議性質與 KPI 關聯（`kpi_ids` 陣列，上限 10 項） |
| `usr_awards` | `rec001` | USR 服務優良獎項紀錄表 |
| `competitions` | `rec002` | 校外競賽獲獎紀錄表 |
| `teacher_communities` | `rec003` | 教師社群紀錄表 |

## 啟動方式

```bash
npm install
npm run dev
```

## 串接 Firebase Cloud Firestore

1. 方法 A（環境變數）：複製 `.env.example` 為 `.env`，填入 Firebase Console 的 Web App 設定值後重新啟動。
2. 方法 B（介面快速連線）：啟動系統後，點選左側邊欄底部的「本機示範模式」設定卡片，直接貼上 `firebaseConfig` 欄位即可連線，並可一鍵將示範資料寫入 Firestore。
