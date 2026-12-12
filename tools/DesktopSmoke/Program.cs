using System.Text.Json;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Themes.Fluent;
using MiabubuArcade;

/// <summary>
/// 桌面外殼的自動化驗證：真的開一個視窗、載入遊戲，逐一檢查外殼注入、橋接、
/// 鍵位改寫、手把合成按鍵、全螢幕往返、遊戲切換與設定持久化。
/// 失敗時以非 0 結束碼收場。
/// </summary>
sealed class Smoke : Application
{
    static int _failures;
    static string _settingsPath = string.Empty;

    [STAThread]
    public static int Main(string[] args)
    {
        // 用暫存設定檔，不要動到使用者自己的設定。
        _settingsPath = Path.Combine(Path.GetTempPath(), $"miabubu-smoke-{Guid.NewGuid():N}.json");
        Environment.SetEnvironmentVariable("MIABUBU_SETTINGS", _settingsPath);

        AppBuilder.Configure<Smoke>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);

        try
        {
            if (File.Exists(_settingsPath)) File.Delete(_settingsPath);
        }
        catch (Exception)
        {
            // 暫存檔清不掉無所謂。
        }

        Console.WriteLine(_failures == 0 ? "== 全部通過 ==" : $"== {_failures} 項失敗 ==");
        return _failures == 0 ? 0 : 1;
    }

    public override void Initialize() => Styles.Add(new FluentTheme());

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is not IClassicDesktopStyleApplicationLifetime desktop) return;

        var window = new GameWindow();
        desktop.MainWindow = window;
        window.Opened += async (_, _) =>
        {
            try
            {
                await RunAsync(window);
            }
            catch (Exception ex)
            {
                Console.WriteLine("FAIL  測試流程中斷：" + ex);
                _failures++;
            }
            finally
            {
                Console.WriteLine("---- 外殼訊息紀錄 ----");
                foreach (var line in window.ShellLog) Console.WriteLine("  " + line);
                desktop.Shutdown(_failures == 0 ? 0 : 1);
            }
        };

        base.OnFrameworkInitializationCompleted();
    }

    static async Task RunAsync(GameWindow window)
    {
        var view = window.GameView;

        // 自動化環境裡視窗很容易被其他程式搶走焦點；WebKit 會把被遮住的頁面當成不可見，
        // 連 requestAnimationFrame 都會停下來，所以測試期間把視窗置頂並隨時重新激活。
        window.Topmost = true;
        window.Activate();

        Check(await WaitFor(() => Task.FromResult(window.ShellReady), 20000), "外殼腳本注入完成");
        if (!window.ShellReady) return;

        var status = Json(await Script(view, "__arcadeShell.status()"));
        Check(status.GetProperty("game").GetString() == "mario", "起始遊戲是瑪利歐", status.GetProperty("href").GetString());
        Check(status.GetProperty("hosted").GetBoolean(), "頁面以原生外殼模式初始化");
        Check(window.ShellLog.Any(line => line.Contains("\"type\":\"ready\"")), "收到頁面的 ready 訊息");
        Check(window.Title?.Contains("喵布布") == true, "視窗標題取自頁面", window.Title);
        Check(NativeMenu.GetMenu(window) is not null || window.Content is Grid, "選單已建立");

        // ── 鍵位改寫 ──
        window.Settings.Bindings["mario"] = new Dictionary<string, string>(StringComparer.Ordinal) { ["jump"] = "KeyC" };
        window.Settings.Save();
        await Task.Delay(500);
        await Script(view, RemapProbe);
        Check(await Script(view, "window.__probe.code('KeyC')") == "Space", "自訂鍵 KeyC 改寫成跳躍的代表鍵 Space");
        Check(await Script(view, "window.__probe.code('Space')") == "Unidentified", "沒被選用的內建鍵 Space 被停用");
        Check(await Script(view, "window.__probe.code('ArrowLeft')") == "ArrowLeft", "沒綁定的方向鍵維持原樣");
        Check(await Script(view, "window.__probe.key('KeyC')") == " ", "key 屬性同步改寫");
        Check(await Script(view, "window.__probe.inSelect('KeyC')") == "KeyC", "下拉選單內的按鍵不被改寫");
        Check(await Script(view, "window.__probe.code('KeyP')") == "Escape", "外殼保留鍵 P 一律當作暫停");

        window.Settings.Bindings.Clear();
        window.Settings.Save();
        await Task.Delay(500);
        Check(await Script(view, "window.__probe.code('KeyC')") == "KeyC", "還原預設後不再改寫任何鍵");

        // ── 手把合成按鍵（瑪利歐） ──
        Check(await Script(view, FakePad) == "ok", "注入假手把");
        // 測試期間沒有人操作角色，1-1 的敵人會把玩家撞死，之後 Esc 就無法暫停／恢復了。
        Check(await EnableInvincibleAsync(view), "開啟測試無敵");
        Check(await WaitFor(async () => await Script(view, "document.getElementById('start').disabled") == "false", 20000),
            "瑪利歐載入完成（開始鈕可按）");

        await FocusBeforePlayAsync(window);
        await Script(view, "document.getElementById('start').click()");
        Check(await WaitFor(async () => (await Dom(view)).GetProperty("cover").GetBoolean(), 5000), "按下開始後進入遊戲");
        Check(await EnsurePlayingAsync(window), "遊戲處於進行中狀態");

        Check(await PadPressAsync(window, 9, dom => !dom.GetProperty("overlay").GetBoolean()),
            "手把 Start 讓遊戲暫停");
        Check(await PadPressAsync(window, 9, dom => dom.GetProperty("overlay").GetBoolean()),
            "再按一次 Start 恢復遊戲");

        Check(await EnsurePlayingAsync(window), "恢復後仍在進行中");
        var before = await KeydownCountAsync(view);
        await Script(view, "window.__fakePad.press(0)"); // A = 跳躍
        await Script(view, "__arcadeShell.poll()");
        await Task.Delay(300);
        await Script(view, "__arcadeShell.poll()");
        var after = await KeydownCountAsync(view);
        Check(after > before, "手把 A 送出跳躍鍵事件", $"keydown {before} → {after}");
        var focus = await Script(view, "document.activeElement?.id || document.activeElement?.tagName || 'none'");
        Check(focus == "screen", "遊戲畫面保有鍵盤焦點",
            focus == "screen" ? null : $"{focus}  {await Script(view, "__arcadeShell.status()")}");
        await Script(view, "window.__fakePad.release()");
        await Script(view, "__arcadeShell.poll()");
        await Task.Delay(200);

        // ── 全螢幕往返 ──
        await Script(view, "(document.getElementById('machine').requestFullscreen(), 0)");
        Check(await WaitFor(() => Task.FromResult(window.IsFullscreen), 6000), "頁面請求全螢幕後視窗進入全螢幕");
        Check(await Script(view, "document.getElementById('full').title") == "離開全螢幕", "頁面同步得知自己在全螢幕");
        await Script(view, "(document.exitFullscreen(), 0)");
        Check(await WaitFor(() => Task.FromResult(!window.IsFullscreen), 6000), "離開全螢幕後視窗恢復");
        Check(await Script(view, "document.getElementById('full').title") == "全螢幕", "頁面同步得知已離開全螢幕");

        // ── 切換到洛克人 ──
        window.SwitchGame("rockman");
        Check(await WaitFor(() => Task.FromResult(window.ShellReady), 20000), "切換到洛克人後外殼重新注入");
        status = Json(await Script(view, "__arcadeShell.status()"));
        Check(status.GetProperty("game").GetString() == "rockman", "頁面回報的遊戲是洛克人");
        Check(await Script(view, "document.getElementById('full').hidden") == "false", "洛克人的全螢幕按鈕沒有被藏起來");
        Check(await WaitFor(async () => await Script(view, "document.getElementById('play').disabled") == "false", 20000),
            "洛克人載入完成");
        Check(await Script(view, FakePad) == "ok", "在洛克人頁面重新注入假手把");
        Check(await EnableInvincibleAsync(view), "洛克人開啟測試無敵");

        await FocusBeforePlayAsync(window);
        await Script(view, "document.getElementById('play').click()");
        var entered = await WaitFor(async () =>
        {
            var dom = await Dom(view);
            return !dom.GetProperty("menu").GetBoolean() || !dom.GetProperty("arena").GetBoolean();
        }, 5000);
        Check(entered, "洛克人進入選關或關卡");

        if ((await Dom(view)).GetProperty("arena").GetBoolean())
        {
            // 還在選關：用手把 A 確認第一關。
            Check(await PadPressAsync(window, 0, dom => !dom.GetProperty("arena").GetBoolean()),
                "手把 A 從選關進入關卡");
        }

        Check(await PadPressAsync(window, 9, dom => !dom.GetProperty("overlay").GetBoolean()),
            "洛克人手把 Start 暫停");

        // ── 設定持久化 ──
        Check(File.Exists(_settingsPath), "設定檔已寫出");
        var reloaded = ArcadeSettings.Load();
        Check(reloaded.LastGame == "rockman", "設定檔記住最後玩的遊戲", reloaded.LastGame);

        window.SwitchGame("rockman2");
        Check(await WaitFor(() => Task.FromResult(window.ShellReady), 20000), "洛克人系列外殼就緒");
        Check(await Script(view, "__arcadeShell.game") == "rockman2", "系列頁使用獨立的按鍵配置");
        Check(await WaitFor(async () => await Script(view, "document.getElementById('play').disabled") == "false", 20000),
            "載入系列選單");
        await Script(view, "document.getElementById('play').click()");
        Check(await Script(view, "document.querySelectorAll('#stages button').length") == "9", "顯示八位頭目與要塞");
        await Script(view, "document.getElementById('play').click()");
        Check(await WaitFor(async () => await Script(view, "document.getElementById('arena').hidden") == "false", 5000),
            "系列頁進入關卡");
        Check(window.LastError is null, "過程中沒有錯誤", window.LastError);
    }

    // ───────── 小工具 ─────────

    static void Check(bool ok, string label, string? detail = null)
    {
        Console.WriteLine((ok ? "PASS  " : "FAIL  ") + label + (detail is null ? string.Empty : "  → " + detail));
        if (!ok) _failures++;
    }

    static async Task<string?> Script(NativeWebView view, string script)
    {
        try
        {
            return await view.InvokeScript(script);
        }
        catch (Exception ex)
        {
            Console.WriteLine("  （腳本失敗：" + ex.Message + "）");
            return null;
        }
    }

    static async Task<bool> HasFocusAsync(NativeWebView view) =>
        await Script(view, "String(!document.hidden && document.hasFocus())") == "true";

    // 失焦時外殼會忽略手把。只在開始前取得原生焦點，避免遊戲中途因切換焦點而暫停。
    static async Task FocusBeforePlayAsync(GameWindow window)
    {
        var view = window.GameView;
        if (await HasFocusAsync(view)) return;
        window.Activate();
        view.Focus();
        if (!await WaitFor(() => HasFocusAsync(view), 5000))
            throw new InvalidOperationException($"無法取得 {window.CurrentGame.Id} 視窗焦點，無法驗證手把輸入。");
    }

    /// <summary>打開遊戲內建的「測試無敵」，避免無人操作時角色死亡。</summary>
    static async Task<bool> EnableInvincibleAsync(NativeWebView view) =>
        await Script(view, """
            (() => {
              const toggle = document.getElementById('invincible');
              if (!toggle) return 'missing';
              toggle.checked = true;
              toggle.dispatchEvent(new Event('change'));
              return String(toggle.checked);
            })()
            """) == "true";

    static async Task<bool> IsPlayingAsync(GameWindow window)
    {
        var dom = await Dom(window.GameView);
        // 這幾個欄位都是「hidden 為 true」的意思：封面隱藏、對話框隱藏、HUD 顯示。
        if (window.CurrentGame.Id == "mario")
            return dom.GetProperty("cover").GetBoolean() &&
                   dom.GetProperty("overlay").GetBoolean() &&
                   !dom.GetProperty("hud").GetBoolean();

        return !dom.GetProperty("arena").GetBoolean() && dom.GetProperty("overlay").GetBoolean();
    }

    /// <summary>
    /// 確認遊戲真的在進行中。視窗失焦時遊戲會自動暫停，這裡按對話框按鈕回到遊戲。
    /// 刻意不呼叫 Activate()：重新激活視窗本身會讓頁面失焦，反而造成暫停。
    /// </summary>
    static async Task<bool> EnsurePlayingAsync(GameWindow window)
    {
        var view = window.GameView;
        for (var attempt = 0; attempt < 6; attempt++)
        {
            if (await IsPlayingAsync(window)) return true;
            await Script(view, "((document.getElementById('action') || document.getElementById('resume'))?.click(), 0)");
            await Task.Delay(350);
        }

        return await IsPlayingAsync(window);
    }

    static async Task<int> KeydownCountAsync(NativeWebView view) =>
        Json(await Script(view, "__arcadeShell.status()")).GetProperty("stats").GetProperty("keydown").GetInt32();

    /// <summary>
    /// 選關時 A 會直接點擊按鈕，Start 則送出鍵盤事件。分別檢查兩者，
    /// 避免把失焦造成的自動暫停或多送的跳躍鍵當成成功。
    /// 輪詢不依賴 requestAnimationFrame：頁面被其他視窗遮住時系統會暫停畫面更新。
    /// </summary>
    static async Task<bool> PadPressAsync(GameWindow window, int button, Func<JsonElement, bool> predicate)
    {
        var view = window.GameView;
        var counter = button == 0 ? "activate" : "keydown";
        async Task<int> CountAsync() =>
            Json(await Script(view, "__arcadeShell.status()")).GetProperty("stats").GetProperty(counter).GetInt32();

        for (var attempt = 0; attempt < 3; attempt++)
        {
            var before = await CountAsync();
            await Script(view, $"window.__fakePad.press({button})");
            var ok = await WaitFor(async () =>
            {
                await Script(view, "__arcadeShell.poll()");
                return predicate(await Dom(view));
            }, 4000);
            var after = await CountAsync();
            await Script(view, "window.__fakePad.release()");
            await Script(view, "__arcadeShell.poll()");
            await Task.Delay(250);
            if (ok && after > before) return true;
            await EnsurePlayingAsync(window);
        }

        return false;
    }

    static async Task<JsonElement> Dom(NativeWebView view) =>
        Json(await Script(view, """
            JSON.stringify({
              cover: !!document.getElementById('cover')?.hidden,
              hud: !!document.getElementById('hud')?.hidden,
              overlay: !!document.getElementById('overlay')?.hidden,
              title: !!document.getElementById('title')?.hidden,
              menu: !!document.getElementById('menu')?.hidden,
              arena: !!document.getElementById('arena')?.hidden,
            })
            """));

    static JsonElement Json(string? text) =>
        JsonDocument.Parse(string.IsNullOrWhiteSpace(text) ? "{}" : text).RootElement.Clone();

    static async Task<bool> WaitFor(Func<Task<bool>> condition, int timeoutMs)
    {
        var deadline = Environment.TickCount64 + timeoutMs;
        while (Environment.TickCount64 < deadline)
        {
            if (await condition()) return true;
            await Task.Delay(150);
        }

        return false;
    }

    const string RemapProbe = """
        (() => {
          const ev = (code, target) => {
            const e = new KeyboardEvent('keydown', { code, key: code, bubbles: true });
            (target || document.body).dispatchEvent(e);
            return e;
          };
          window.__probe = {
            code: (c) => ev(c).code,
            key: (c) => ev(c).key,
            inSelect: (c) => {
              const select = document.querySelector('select');
              let seen = null;
              const listener = (e) => { seen = e.code; };
              select.addEventListener('keydown', listener, true);
              ev(c, select);
              select.removeEventListener('keydown', listener, true);
              return seen;
            },
          };
          return 'ok';
        })()
        """;

    const string FakePad = """
        (() => {
          const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
          const pad = { index: 0, connected: true, id: 'Smoke Fake Pad', mapping: 'standard', buttons, axes: [0, 0, 0, 0], timestamp: 0 };
          window.__fakePad = {
            press(i) { buttons[i].pressed = true; buttons[i].value = 1; },
            release() { buttons.forEach((b) => { b.pressed = false; b.value = 0; }); pad.axes = [0, 0, 0, 0]; },
          };
          navigator.getGamepads = () => [pad];
          return 'ok';
        })()
        """;
}
