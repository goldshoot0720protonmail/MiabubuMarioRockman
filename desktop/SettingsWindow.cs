using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Media;

namespace MiabubuArcade;

/// <summary>
/// 設定視窗：手把開關與鍵盤重新綁定。變更會立刻寫回設定並送進遊戲頁面。
/// </summary>
public sealed class SettingsWindow : Window
{
    /// <summary>外殼自己保留的鍵，不能拿來綁定。</summary>
    static readonly HashSet<string> Reserved = new(StringComparer.Ordinal) { "Enter", "Escape", "KeyP", "F11" };

    readonly ArcadeSettings _settings;
    readonly Dictionary<string, Dictionary<string, string>> _draft = new(StringComparer.Ordinal);
    readonly Dictionary<(string Game, string Action), Button> _buttons = [];
    readonly CheckBox _gamepad;
    readonly TextBlock _message = new() { Foreground = Brushes.Red, TextWrapping = TextWrapping.Wrap, IsVisible = false };

    (string Game, string Action)? _capture;

    public SettingsWindow(ArcadeSettings settings)
    {
        _settings = settings;
        foreach (var (game, map) in settings.Bindings)
            _draft[game] = new Dictionary<string, string>(map, StringComparer.Ordinal);

        _gamepad = new CheckBox
        {
            Content = "啟用手把（十字鍵或左搖桿移動、A 跳躍／確認、X 衝刺或射擊、Start 暫停）",
            IsChecked = settings.GamepadEnabled,
        };
        _gamepad.IsCheckedChanged += (_, _) => Apply();

        Title = "設定";
        Width = 600;
        SizeToContent = SizeToContent.Height;
        CanResize = false;
        ShowInTaskbar = false;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Content = Build();

        // 用 tunnel 階段攔截，綁定按鍵時不要讓按鈕或選單先吃掉按鍵。
        AddHandler(KeyDownEvent, OnKeyDown, RoutingStrategies.Tunnel);
        Refresh();
    }

    Control Build()
    {
        var root = new StackPanel { Margin = new Thickness(22), Spacing = 12 };

        root.Children.Add(Heading("手把"));
        root.Children.Add(_gamepad);

        root.Children.Add(Heading("鍵盤重新綁定"));
        root.Children.Add(new TextBlock
        {
            Text = "點一下右邊的按鍵，再按下想綁定的鍵。只要自訂過任何一個動作，該款遊戲就只認你綁定的鍵，"
                   + "其餘內建鍵會停用。Enter、Esc、P 與 F11 由外殼保留。",
            TextWrapping = TextWrapping.Wrap,
            Opacity = 0.75,
            FontSize = 12,
        });

        var tabs = new TabControl();
        foreach (var game in GameCatalog.All)
        {
            var panel = new StackPanel { Spacing = 6, Margin = new Thickness(0, 12, 0, 0) };
            foreach (var action in game.Actions)
            {
                var button = new Button { MinWidth = 170, HorizontalAlignment = HorizontalAlignment.Right };
                button.Click += (_, _) => BeginCapture(game.Id, action.Id);
                _buttons[(game.Id, action.Id)] = button;

                var label = new TextBlock { Text = action.Label, VerticalAlignment = VerticalAlignment.Center };
                var row = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
                Grid.SetColumn(label, 0);
                Grid.SetColumn(button, 1);
                row.Children.Add(label);
                row.Children.Add(button);
                panel.Children.Add(row);
            }

            tabs.Items.Add(new TabItem { Header = game.Title, Content = panel });
        }

        root.Children.Add(tabs);
        root.Children.Add(_message);

        var buttons = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            HorizontalAlignment = HorizontalAlignment.Right,
            Spacing = 8,
        };

        var reset = new Button { Content = "還原預設", MinWidth = 96 };
        reset.Click += (_, _) => ResetDefaults();
        var done = new Button { Content = "完成", MinWidth = 96 };
        done.Click += (_, _) => Close();
        buttons.Children.Add(reset);
        buttons.Children.Add(done);
        root.Children.Add(buttons);

        return root;
    }

    static TextBlock Heading(string text) => new() { Text = text, FontWeight = FontWeight.SemiBold, FontSize = 14 };

    void BeginCapture(string gameId, string actionId)
    {
        _capture = (gameId, actionId);
        SetMessage(null);
        Refresh();
    }

    void OnKeyDown(object? sender, KeyEventArgs e)
    {
        if (_capture is not { } capture) return;
        e.Handled = true;

        if (e.Key == Key.Escape)
        {
            _capture = null;
            SetMessage(null);
            Refresh();
            return;
        }

        if ((e.KeyModifiers & (KeyModifiers.Control | KeyModifiers.Alt | KeyModifiers.Meta)) != 0)
        {
            SetMessage("無法綁定含 Ctrl／Alt／Cmd 的組合鍵。");
            return;
        }

        var code = KeyCodes.ToDomCode(e.Key);
        if (code is null)
        {
            SetMessage("這個按鍵無法綁定。");
            return;
        }

        if (Reserved.Contains(code))
        {
            SetMessage($"{KeyCodes.Display(code)} 由外殼保留，不能綁定。");
            return;
        }

        var game = GameCatalog.Find(capture.Game);
        var conflict = game.Actions.FirstOrDefault(action => action.Id != capture.Action && BindingFor(game, action) == code);
        if (conflict is not null)
        {
            SetMessage($"「{KeyCodes.Display(code)}」已經綁定給「{conflict.Label}」。");
            return;
        }

        if (!_draft.TryGetValue(capture.Game, out var map))
            _draft[capture.Game] = map = new Dictionary<string, string>(StringComparer.Ordinal);

        map[capture.Action] = code;
        _capture = null;
        SetMessage(null);
        Apply();
        Refresh();
    }

    string BindingFor(GameDefinition game, GameAction action) =>
        _draft.TryGetValue(game.Id, out var map) &&
        map.TryGetValue(action.Id, out var code) &&
        !string.IsNullOrWhiteSpace(code)
            ? code
            : action.Codes[0];

    void Refresh()
    {
        foreach (var game in GameCatalog.All)
            foreach (var action in game.Actions)
            {
                if (!_buttons.TryGetValue((game.Id, action.Id), out var button)) continue;
                var capturing = _capture is { } capture && capture.Game == game.Id && capture.Action == action.Id;
                button.Content = capturing ? "請按下按鍵…" : KeyCodes.Display(BindingFor(game, action));
            }
    }

    void ResetDefaults()
    {
        _draft.Clear();
        _capture = null;
        SetMessage(null);
        Apply();
        Refresh();
    }

    void Apply()
    {
        _settings.Bindings = _draft.ToDictionary(
            entry => entry.Key,
            entry => new Dictionary<string, string>(entry.Value, StringComparer.Ordinal),
            StringComparer.Ordinal);
        _settings.GamepadEnabled = _gamepad.IsChecked == true;
        _settings.Save();
    }

    void SetMessage(string? text)
    {
        _message.Text = text ?? string.Empty;
        _message.IsVisible = !string.IsNullOrEmpty(text);
    }
}
