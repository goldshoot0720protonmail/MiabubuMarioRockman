using Avalonia.Input;

namespace MiabubuArcade;

/// <summary>Avalonia 按鍵與 DOM 鍵碼（KeyboardEvent.code / key）之間的對應。</summary>
public static class KeyCodes
{
    /// <summary>把 Avalonia 的按鍵轉成 DOM 的 code；無法對應時回傳 null。</summary>
    public static string? ToDomCode(Key key)
    {
        var value = (int)key;
        if (value >= (int)Key.A && value <= (int)Key.Z) return "Key" + (char)('A' + (value - (int)Key.A));
        if (value >= (int)Key.D0 && value <= (int)Key.D9) return "Digit" + (value - (int)Key.D0);
        if (value >= (int)Key.F1 && value <= (int)Key.F12) return "F" + (value - (int)Key.F1 + 1);
        if (value >= (int)Key.NumPad0 && value <= (int)Key.NumPad9) return "Numpad" + (value - (int)Key.NumPad0);

        return key switch
        {
            Key.Left => "ArrowLeft",
            Key.Right => "ArrowRight",
            Key.Up => "ArrowUp",
            Key.Down => "ArrowDown",
            Key.Space => "Space",
            Key.Enter => "Enter",
            Key.Escape => "Escape",
            Key.Tab => "Tab",
            Key.Back => "Backspace",
            Key.LeftShift => "ShiftLeft",
            Key.RightShift => "ShiftRight",
            Key.LeftCtrl => "ControlLeft",
            Key.RightCtrl => "ControlRight",
            Key.LeftAlt => "AltLeft",
            Key.RightAlt => "AltRight",
            _ => null,
        };
    }

    /// <summary>DOM 鍵碼對應的 KeyboardEvent.key。</summary>
    public static string DomKey(string code) => code switch
    {
        "Space" => " ",
        "ShiftLeft" or "ShiftRight" => "Shift",
        "ControlLeft" or "ControlRight" => "Control",
        "AltLeft" or "AltRight" => "Alt",
        _ when IsLetter(code) => code[3..].ToLowerInvariant(),
        _ when code.Length == 6 && code.StartsWith("Digit", StringComparison.Ordinal) => code[5..],
        _ => code,
    };

    /// <summary>設定視窗上顯示用的按鍵名稱。</summary>
    public static string Display(string code) => code switch
    {
        "ArrowLeft" => "←",
        "ArrowRight" => "→",
        "ArrowUp" => "↑",
        "ArrowDown" => "↓",
        "ShiftLeft" => "左 Shift",
        "ShiftRight" => "右 Shift",
        "ControlLeft" => "左 Ctrl",
        "ControlRight" => "右 Ctrl",
        "AltLeft" => "左 Alt",
        "AltRight" => "右 Alt",
        "Escape" => "Esc",
        _ when IsLetter(code) => code[3..],
        _ when code.Length == 6 && code.StartsWith("Digit", StringComparison.Ordinal) => code[5..],
        _ => code,
    };

    static bool IsLetter(string code) =>
        code.Length == 4 && code.StartsWith("Key", StringComparison.Ordinal) && char.IsAsciiLetter(code[3]);
}
