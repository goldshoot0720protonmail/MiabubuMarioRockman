# MiabubuRockman

喵布布的瑪利歐與洛克人瀏覽器遊戲。瑪利歐收錄 1-1 至 8-4，洛克人收錄六大頭目和四個威利城堡關卡。

在專案目錄執行 `python3 -m http.server 8000 --bind 127.0.0.1`，即可開啟[瑪利歐](http://127.0.0.1:8000/)或[洛克人](http://127.0.0.1:8000/rockman/)。

在上方切換「大冒險」和「洛克人」，點選頭像即可更換出戰角色。兩款遊戲會分別記住選擇。大冒險可直接選起始關卡，洛克人則按「選擇關卡」再挑戰頭目。

「自動遊玩」可選「單一關卡」或「連續關卡」，關閉開關即可接手。點齒輪可調整遊戲構圖、手把與「測試無敵」，其中「測試無敵」預設關閉。

[下載四支全程自動遊玩影片](https://github.com/goldshoot0720protonmail/MiabubuRockman/releases/tag/autoplay-2026-12-06)。檔名含 `_new` 的影片使用新版構圖。

## 電腦、手機、平板、網頁

同一份遊戲支援四種形態：

| 形態 | 怎麼用 |
| --- | --- |
| 網頁 | 用瀏覽器開啟即可，桌面與行動版皆可 |
| 手機／平板 | 用瀏覽器開啟後「加入主畫面／安裝應用程式」，會以獨立全螢幕 App 的形式啟動 |
| 電腦 | 用 Avalonia 桌面外殼（見下節），或直接用瀏覽器 |

安裝成 App 需要以 `http://` 或 `https://` 開啟（本機的 `127.0.0.1` 也算）。安裝後可離線遊玩：Service Worker 會把玩過的頁面與圖片留在裝置上。

操作方式：

- 鍵盤：方向鍵移動、Space 跳躍、Shift 衝刺（瑪利歐）／X 射擊（洛克人）、Esc 暫停。**按 P 一律可以暫停**，方便沒有 Esc 的手機與平板外接鍵盤。
- 觸控：遊戲畫面下方會出現虛擬手把。
- 手把：十字鍵或左搖桿移動、A 跳躍／確認、X 衝刺或射擊、Start 暫停。遊戲會記住手把開關的狀態。

## 桌面 App（Avalonia）

`desktop/` 是用 Avalonia 與系統原生 WebView 包裝的桌面版，遊戲內容與網頁版完全相同，額外提供：

- 原生選單與快捷鍵：`Cmd/Ctrl + 1` 瑪利歐、`+ 2` 洛克人、`+ R` 重新載入、`+ F` 全螢幕、`+ G` 開關手把、`+ ,` 設定。
- 設定視窗：手把開關、鍵盤重新綁定（自訂後該款遊戲只認你綁定的鍵）、視窗大小與上次玩的遊戲。
- 全螢幕：macOS 使用系統原生全螢幕，其他平台使用無邊框全螢幕。

執行方式：

```bash
dotnet run --project desktop/MiabubuArcade.csproj
```

Windows 需要先安裝 Microsoft Edge WebView2 Runtime，macOS 使用系統內建的 WKWebView。

## 回歸測試

使用 Node.js 驗證手把、鍵盤映射，以及一般和無敵模式的 42 關自動遊玩。

```bash
node tools/check_shell.cjs
node tools/check_autoplay.cjs
```

瀏覽器測試需安裝 Playwright 和 Chromium。先啟動上方的本機伺服器，再執行下列指令。可用 `ARCADE_URL` 指定伺服器網址，或用 `CHROME_BIN` 指定瀏覽器執行檔。

```bash
node tools/check_controls.cjs
node tools/check_mario_route.cjs
node tools/check_rockman_route.cjs
```

`check_controls.cjs` 會檢查鍵盤、模擬手把和螢幕按鈕的混合操作，以及不同視窗尺寸的全螢幕切換、暫停選單和狀態顯示。

桌面版可執行 `dotnet run --project tools/DesktopSmoke/DesktopSmoke.csproj`。測試會開啟視窗，使用暫存設定執行 39 項檢查。
