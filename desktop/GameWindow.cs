using System.Diagnostics;
using System.Text.Json;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Platform;

namespace MiabubuArcade;

/// <summary>
/// 喵布布遊戲機的桌面外殼：用系統原生 WebView 載入原本的網頁遊戲，
/// 補上選單、全螢幕、手把、鍵位綁定與設定。
/// </summary>
public sealed class GameWindow : Window
{
    /// <summary>固定 WebView 的資料存放區，讓最高分與設定在開發版與打包版之間共用。</summary>
    static readonly Guid DataStoreId = new("7a1f0f2c-6b8d-4f3a-9c55-2f0b6a1d9e77");

    static readonly string AppRoot = Path.GetFullPath(AppContext.BaseDirectory);

    static readonly KeyModifiers Command = OperatingSystem.IsMacOS() ? KeyModifiers.Meta : KeyModifiers.Control;

    readonly NativeWebView _view = new();
    readonly ArcadeSettings _settings;
    readonly bool _managedMenu;
    readonly List<string> _log = [];
    readonly TextBlock _fallbackText = new() { TextWrapping = TextWrapping.Wrap, Foreground = Brushes.White };
    readonly Border _fallback;

    NativeMenuItem? _nativeGamepadItem;
    MenuItem? _managedGamepadItem;
    Window? _settingsWindow;
    Window? _infoWindow;
    GameDefinition _game;
    bool _borderless;
    bool _closing;
    PixelPoint _restorePosition;
    Size _restoreSize = new(1160, 840);
    WindowDecorations _restoreDecorations = WindowDecorations.Full;
    bool _restoreCanResize = true;
    string? _lastShortcut;
    long _lastShortcutAt;

    public GameWindow(ArcadeSettings? settings = null)
    {
        _settings = settings ?? ArcadeSettings.Load();
        _game = GameCatalog.Find(_settings.LastGame);
        _managedMenu = !OperatingSystem.IsMacOS() || Environment.GetEnvironmentVariable("MIABUBU_MANAGED_MENU") == "1";

        _fallback = new Border
        {
            IsVisible = false,
            Background = new SolidColorBrush(Color.FromRgb(0x1c, 0x1c, 0x22)),
            Padding = new Thickness(32),
            Child = new StackPanel
            {
                Spacing = 16,
                VerticalAlignment = VerticalAlignment.Center,
                HorizontalAlignment = HorizontalAlignment.Center,
                Children =
                {
                    _fallbackText,
                    new Button
                    {
                        Content = "重新載入",
                        HorizontalAlignment = HorizontalAlignment.Center,
                        Command = new RelayCommand(Reload),
                    },
                },
            },
        };

        Title = _game.Title;
        Width = _settings.WindowWidth is > 320 ? _settings.WindowWidth.Value : 1160;
        Height = _settings.WindowHeight is > 240 ? _settings.WindowHeight.Value : 840;
        MinWidth = 480;
        MinHeight = 360;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Icon = LoadIcon();

        _view.EnvironmentRequested += OnEnvironmentRequested;
        _view.NavigationStarted += OnNavigationStarted;
        _view.NavigationCompleted += OnNavigationCompleted;
        _view.NewWindowRequested += OnNewWindowRequested;
        _view.WebMessageReceived += OnWebMessageReceived;
        _view.ProcessTerminated += OnProcessTerminated;

        Content = BuildContent();
        if (!_managedMenu) BuildNativeMenu();

        _settings.Changed += (_, _) => ApplySettings();
        PropertyChanged += (_, e) =>
        {
            if (e.Property == WindowStateProperty) SyncFullscreenToPage();
        };
        Closing += OnClosing;
        Opened += (_, _) =>
        {
            if (_settings.WindowMaximized) WindowState = WindowState.Maximized;
            _view.Focus();
        };

        _view.Source = _game.ResolveUri();
    }

    // ───────── 對外介面（設定視窗與自動化測試會用到） ─────────

    public NativeWebView GameView => _view;

    public ArcadeSettings Settings => _settings;

    public GameDefinition CurrentGame => _game;

    public bool IsFullscreen => WindowState == WindowState.FullScreen || _borderless;

    /// <summary>頁面裡的外殼腳本是否已經注入完成。</summary>
    public bool ShellReady { get; private set; }

    /// <summary>最近一次需要讓使用者看到的錯誤。</summary>
    public string? LastError { get; private set; }

    /// <summary>外殼收到過的訊息紀錄。</summary>
    public IReadOnlyList<string> ShellLog => _log;

    public void SwitchGame(string id)
    {
        var game = GameCatalog.Find(id);
        if (game.Id == _game.Id) return;

        _game = game;
        ShellReady = false;
        Title = game.Title;
        _settings.LastGame = game.Id;
        _settings.Save();
        _view.Source = game.ResolveUri();
    }

    public void Reload()
    {
        ShellReady = false;
        _fallback.IsVisible = false;
        if (!_view.Refresh()) _view.Source = _game.ResolveUri();
    }

    public void ToggleFullscreen() => SetFullscreen(!IsFullscreen);

    public void SetFullscreen(bool on)
    {
        if (on == IsFullscreen) return;

        if (on)
        {
            if (OperatingSystem.IsMacOS())
            {
                // macOS 用系統原生全螢幕：唯一能完整蓋掉選單列與瀏海的做法。
                // 代價是 Esc 會被系統拿去離開全螢幕，所以外殼另外把 P 綁成暫停。
                WindowState = WindowState.FullScreen;
            }
            else
            {
                _restorePosition = Position;
                _restoreSize = ClientSize;
                _restoreDecorations = WindowDecorations;
                _restoreCanResize = CanResize;

                var screen = Screens.ScreenFromWindow(this) ?? Screens.Primary;
                _borderless = true;
                WindowDecorations = WindowDecorations.None;
                CanResize = false;
                WindowState = WindowState.Normal;
                if (screen is not null)
                {
                    Position = screen.Bounds.Position;
                    ClientSize = new Size(screen.Bounds.Width / RenderScaling, screen.Bounds.Height / RenderScaling);
                }
            }
        }
        else
        {
            if (WindowState == WindowState.FullScreen) WindowState = WindowState.Normal;
            if (_borderless)
            {
                _borderless = false;
                WindowDecorations = _restoreDecorations;
                CanResize = _restoreCanResize;
                ClientSize = _restoreSize;
                Position = _restorePosition;
            }
        }

        SyncFullscreenToPage();
    }

    public void SetGamepadEnabled(bool enabled)
    {
        _settings.GamepadEnabled = enabled;
        _settings.Save();
        UpdateMenuChecks();
    }

    public void OpenSettings()
    {
        if (_settingsWindow is { IsVisible: true })
        {
            _settingsWindow.Activate();
            return;
        }

        _settingsWindow = new SettingsWindow(_settings);
        _settingsWindow.Closed += (_, _) => _settingsWindow = null;
        _settingsWindow.Show(this);
    }

    // ───────── 版面與選單 ─────────

    Control BuildContent()
    {
        var grid = new Grid();
        var row = 0;
        if (_managedMenu)
        {
            grid.RowDefinitions.Add(new RowDefinition(GridLength.Auto));
            grid.RowDefinitions.Add(new RowDefinition(GridLength.Star));
            var menu = BuildManagedMenu();
            Grid.SetRow(menu, 0);
            grid.Children.Add(menu);
            row = 1;
        }

        Grid.SetRow(_view, row);
        Grid.SetRow(_fallback, row);
        grid.Children.Add(_view);
        grid.Children.Add(_fallback);
        return grid;
    }

    void BuildNativeMenu()
    {
        var games = new NativeMenu
        {
            NativeItem("喵布布大冒險", new KeyGesture(Key.D1, Command), "mario"),
            NativeItem("喵布布洛克人", new KeyGesture(Key.D2, Command), "rockman"),
            NativeItem("忍者喵 2", new KeyGesture(Key.D3, Command), "ninja"),
            NativeItem("喵布布洛克人系列", new KeyGesture(Key.D4, Command), "rockman2"),
            new NativeMenuItemSeparator(),
            NativeItem("重新載入", new KeyGesture(Key.R, Command), "reload"),
            NativeItem("設定…", new KeyGesture(Key.OemComma, Command), "settings"),
            new NativeMenuItemSeparator(),
            NativeItem("結束", new KeyGesture(Key.Q, Command), "quit"),
        };

        _nativeGamepadItem = NativeItem("啟用手把", new KeyGesture(Key.G, Command), "gamepad");
        _nativeGamepadItem.ToggleType = MenuItemToggleType.CheckBox;
        var view = new NativeMenu
        {
            _nativeGamepadItem,
            new NativeMenuItemSeparator(),
            NativeItem("全螢幕", new KeyGesture(Key.F, Command), "fullscreen"),
        };

        var help = new NativeMenu
        {
            NativeItem("操作說明", null, "controls"),
            NativeItem("關於 Miabubu Arcade", null, "about"),
        };

        var root = new NativeMenu
        {
            new NativeMenuItem { Header = "遊戲", Menu = games },
            new NativeMenuItem { Header = "檢視", Menu = view },
            new NativeMenuItem { Header = "說明", Menu = help },
        };

        NativeMenu.SetMenu(this, root);
        UpdateMenuChecks();
    }

    NativeMenuItem NativeItem(string header, KeyGesture? gesture, string shortcut) => new()
    {
        Header = header,
        Gesture = gesture,
        Command = new RelayCommand(() => RunShortcut(shortcut)),
    };

    Menu BuildManagedMenu()
    {
        var games = new MenuItem { Header = "遊戲" };
        games.Items.Add(ManagedItem("喵布布大冒險", new KeyGesture(Key.D1, Command), "mario"));
        games.Items.Add(ManagedItem("喵布布洛克人", new KeyGesture(Key.D2, Command), "rockman"));
        games.Items.Add(ManagedItem("忍者喵 2", new KeyGesture(Key.D3, Command), "ninja"));
        games.Items.Add(ManagedItem("喵布布洛克人系列", new KeyGesture(Key.D4, Command), "rockman2"));
        games.Items.Add(new Separator());
        games.Items.Add(ManagedItem("重新載入", new KeyGesture(Key.R, Command), "reload"));
        games.Items.Add(ManagedItem("設定…", new KeyGesture(Key.OemComma, Command), "settings"));
        games.Items.Add(new Separator());
        games.Items.Add(ManagedItem("結束", new KeyGesture(Key.Q, Command), "quit"));

        _managedGamepadItem = ManagedItem("啟用手把", new KeyGesture(Key.G, Command), "gamepad");
        _managedGamepadItem.ToggleType = MenuItemToggleType.CheckBox;
        var view = new MenuItem { Header = "檢視" };
        view.Items.Add(_managedGamepadItem);
        view.Items.Add(new Separator());
        view.Items.Add(ManagedItem("全螢幕", new KeyGesture(Key.F, Command), "fullscreen"));

        var help = new MenuItem { Header = "說明" };
        help.Items.Add(ManagedItem("操作說明", null, "controls"));
        help.Items.Add(ManagedItem("關於 Miabubu Arcade", null, "about"));

        var menu = new Menu();
        menu.Items.Add(games);
        menu.Items.Add(view);
        menu.Items.Add(help);
        UpdateMenuChecks();
        return menu;
    }

    MenuItem ManagedItem(string header, KeyGesture? gesture, string shortcut) => new()
    {
        Header = header,
        InputGesture = gesture,
        HotKey = gesture,
        Command = new RelayCommand(() => RunShortcut(shortcut)),
    };

    void UpdateMenuChecks()
    {
        if (_nativeGamepadItem is not null) _nativeGamepadItem.IsChecked = _settings.GamepadEnabled;
        if (_managedGamepadItem is not null) _managedGamepadItem.IsChecked = _settings.GamepadEnabled;
    }

    /// <summary>
    /// 選單、頁面轉發的快捷鍵都走這裡。同一個快捷鍵在極短時間內只執行一次，
    /// 避免選單熱鍵與頁面轉發同時生效而觸發兩次。
    /// </summary>
    void RunShortcut(string name)
    {
        var now = Environment.TickCount64;
        if (name == _lastShortcut && now - _lastShortcutAt < 250) return;
        _lastShortcut = name;
        _lastShortcutAt = now;

        switch (name)
        {
            case "mario": SwitchGame("mario"); break;
            case "rockman": SwitchGame("rockman"); break;
            case "ninja": SwitchGame("ninja"); break;
            case "rockman2": SwitchGame("rockman2"); break;
            case "reload": Reload(); break;
            case "settings": OpenSettings(); break;
            case "fullscreen": ToggleFullscreen(); break;
            case "gamepad": SetGamepadEnabled(!_settings.GamepadEnabled); break;
            case "quit": Close(); break;
            case "controls": ShowInfo("操作說明", ControlsHelp); break;
            case "about": ShowInfo("關於 Miabubu Arcade", AboutText); break;
        }
    }

    void ShowInfo(string title, string body)
    {
        if (_infoWindow is { IsVisible: true })
        {
            _infoWindow.Activate();
            return;
        }

        _infoWindow = new InfoWindow(title, body);
        _infoWindow.Closed += (_, _) => _infoWindow = null;
        _infoWindow.Show(this);
    }

    const string ControlsHelp =
        "喵布布大冒險\n" +
        "　← → 移動　↓ 蹲下／進入水管　Space 跳躍　Shift 衝刺／火球　Esc 暫停\n\n" +
        "喵布布洛克人\n" +
        "　← → ↑ ↓ 移動　Space 跳躍　X 射擊　E／Q 切換武器　Esc 暫停\n\n" +
        "洛克人系列　方向鍵選關　Enter 確認　Z 二段跳　X 攻擊　C 特技　Q／E 換能力\n\n" +
        "忍者喵 2　方向鍵移動　Space 跳躍　X 連擊　C 忍術　Q／E 換角　Esc 暫停\n2P　WASD 移動　G 跳躍　F 連擊　H 忍術　R 換角\n\n" +
        "手把（可在設定裡關閉）\n" +
        "　十字鍵或左搖桿移動　A 跳躍／確認　X 動作　Start 暫停\n\n" +
        "外殼快捷鍵\n" +
        "　Cmd／Ctrl + 1 瑪利歐　+ 2 洛克人　+ 3 忍者喵 2　+ 4 洛克人系列　+ R 重新載入　+ F 全螢幕　+ G 開關手把　+ , 設定\n" +
        "　全螢幕時按 P 一樣可以暫停（macOS 的 Esc 會被系統拿去離開全螢幕）";

    static string AboutText =>
        $"Miabubu Arcade {typeof(GameWindow).Assembly.GetName().Version?.ToString(3) ?? "1.0.0"}\n\n" +
        "以 Avalonia 與系統原生 WebView 包裝的喵布布遊戲機。\n" +
        "收錄喵布布大冒險（1-1 至 8-4）、喵布布洛克人（六大頭目與威利城堡）、洛克人系列與忍者喵 2。";

    // ───────── WebView 事件 ─────────

    void OnEnvironmentRequested(object? sender, WebViewEnvironmentRequestedEventArgs e)
    {
        switch (e)
        {
            case AppleWKWebViewEnvironmentRequestedEventArgs apple:
                apple.DataStoreIdentifier = DataStoreId;
                apple.ApplicationNameForUserAgent = "MiabubuArcade";
                break;
            case WindowsWebView2EnvironmentRequestedEventArgs windows:
                // 程式若裝在 Program Files，預設資料夾會寫不進去。
                windows.UserDataFolder = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MiabubuArcade", "WebView2");
                break;
        }

        e.EnableDevTools = Debugger.IsAttached;
    }

    void OnNavigationStarted(object? sender, WebViewNavigationStartingEventArgs e)
    {
        var uri = e.Request;
        if (uri is null) return;

        if (uri.Scheme is "about" or "data" or "javascript") return;
        if (uri.IsFile && IsInsideApp(uri)) return;

        // 遊戲以外的連結交給系統預設程式開啟，不要把遊戲頁面換掉。
        e.Cancel = true;
        OpenExternally(uri);
    }

    async void OnNavigationCompleted(object? sender, WebViewNavigationCompletedEventArgs e)
    {
        if (!e.IsSuccess)
        {
            ShowFallback($"遊戲頁面載入失敗。\n{e.Request}");
            return;
        }

        if (GameCatalog.FromUri(e.Request) is { } loaded && loaded.Id != _game.Id)
        {
            // 使用者從頁面裡的連結切換遊戲，讓原生端的狀態跟上。
            _game = loaded;
            _settings.LastGame = loaded.Id;
            _settings.Save();
        }

        try
        {
            await _view.InvokeScript(ShellScript.Injection);
            await _view.InvokeScript(ShellScript.Configure(_settings, _game, IsFullscreen));
            var title = await _view.InvokeScript("document.title");
            if (!string.IsNullOrWhiteSpace(title)) Title = title!;

            ShellReady = true;
            _fallback.IsVisible = false;
            _view.Focus();
        }
        catch (Exception ex)
        {
            Record($"外殼腳本注入失敗：{ex.Message}");
            ShowFallback($"外殼腳本注入失敗。\n{ex.Message}");
        }
    }

    void OnNewWindowRequested(object? sender, WebViewNewWindowRequestedEventArgs e)
    {
        // 例如「1-1 地圖」會開新分頁；桌面版直接用系統預設程式開。
        e.Handled = true;
        if (e.Request is { } uri) OpenExternally(uri);
    }

    void OnWebMessageReceived(object? sender, WebMessageReceivedEventArgs e)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(e.Body)) return;
            using var document = JsonDocument.Parse(e.Body);
            var root = document.RootElement;
            if (!root.TryGetProperty("type", out var type)) return;
            Record(e.Body);

            switch (type.GetString())
            {
                case "fullscreen":
                    SetFullscreen(root.GetProperty("on").GetBoolean());
                    break;
                case "shortcut":
                    RunShortcut(root.GetProperty("name").GetString() ?? string.Empty);
                    break;
                case "error":
                    Record($"頁面回報錯誤：{root.GetProperty("message").GetString()}");
                    break;
            }
        }
        catch (Exception ex)
        {
            Record($"訊息解析失敗：{ex.Message}");
        }
    }

    void OnProcessTerminated(object? sender, WebViewProcessTerminatedEventArgs e)
    {
        ShellReady = false;
        ShowFallback($"遊戲的網頁檢視程序結束了。\n{e.Reason}");
    }

    void OnClosing(object? sender, WindowClosingEventArgs e)
    {
        _closing = true;
        if (WindowState == WindowState.Normal && !_borderless)
        {
            _settings.WindowWidth = ClientSize.Width;
            _settings.WindowHeight = ClientSize.Height;
        }

        _settings.WindowMaximized = WindowState == WindowState.Maximized;
        _settings.Save();
    }

    // ───────── 與頁面同步 ─────────

    void ApplySettings()
    {
        UpdateMenuChecks();
        if (_closing || !ShellReady) return;
        _ = RunScriptAsync(ShellScript.Configure(_settings, _game, IsFullscreen));
    }

    void SyncFullscreenToPage()
    {
        if (_closing || !ShellReady) return;
        _ = RunScriptAsync($"__arcadeShell.syncFullscreen({(IsFullscreen ? "true" : "false")})");
    }

    async Task<string?> RunScriptAsync(string script)
    {
        try
        {
            return await _view.InvokeScript(script);
        }
        catch (Exception ex)
        {
            Record($"腳本執行失敗：{ex.Message}");
            return null;
        }
    }

    // ───────── 小工具 ─────────

    void ShowFallback(string message)
    {
        LastError = message;
        _fallbackText.Text = message;
        _fallback.IsVisible = true;
    }

    void Record(string message)
    {
        _log.Add(message);
        if (_log.Count > 200) _log.RemoveAt(0);
        Debug.WriteLine($"[MiabubuArcade] {message}");
    }

    static bool IsInsideApp(Uri uri)
    {
        try
        {
            var path = Path.GetFullPath(uri.LocalPath);
            // /private/tmp 這類符號連結會讓路徑對不上，所以再放寬一層 Game/ 判斷。
            return path.StartsWith(AppRoot, StringComparison.Ordinal) ||
                   path.Contains($"{Path.DirectorySeparatorChar}Game{Path.DirectorySeparatorChar}", StringComparison.Ordinal);
        }
        catch (Exception)
        {
            return false;
        }
    }

    static void OpenExternally(Uri uri)
    {
        try
        {
            Process.Start(new ProcessStartInfo(uri.IsFile ? uri.LocalPath : uri.ToString()) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"[MiabubuArcade] 無法開啟外部連結：{ex.Message}");
        }
    }

    static WindowIcon? LoadIcon()
    {
        try
        {
            var path = Path.Combine(AppContext.BaseDirectory, "Game", "assets", "miabubu-icon.png");
            return File.Exists(path) ? new WindowIcon(path) : null;
        }
        catch (Exception)
        {
            return null;
        }
    }
}
