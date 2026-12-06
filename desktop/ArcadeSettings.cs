using System.Text.Json;

namespace MiabubuArcade;

/// <summary>外殼設定：上次玩的遊戲、手把開關、鍵位綁定、視窗大小。存成 JSON。</summary>
public sealed class ArcadeSettings
{
    /// <summary>被停用的內建鍵在頁面裡會被改寫成這個鍵碼，遊戲就認不出來。</summary>
    public const string Inert = "Unidentified";

    static readonly JsonSerializerOptions Options = new() { WriteIndented = true, PropertyNameCaseInsensitive = true };

    public string? LastGame { get; set; } = "mario";

    public bool GamepadEnabled { get; set; } = true;

    /// <summary>遊戲 Id → 動作 Id → 使用者綁定的 DOM 鍵碼。沒有的項目代表沿用預設。</summary>
    public Dictionary<string, Dictionary<string, string>> Bindings { get; set; } = new(StringComparer.Ordinal);

    public double? WindowWidth { get; set; }

    public double? WindowHeight { get; set; }

    public bool WindowMaximized { get; set; }

    /// <summary>設定存檔後觸發，讓視窗即時把新設定送進頁面。</summary>
    public event EventHandler? Changed;

    public static string FilePath =>
        Environment.GetEnvironmentVariable("MIABUBU_SETTINGS")
        ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "MiabubuArcade", "settings.json");

    public static ArcadeSettings Load()
    {
        try
        {
            if (File.Exists(FilePath))
                return JsonSerializer.Deserialize<ArcadeSettings>(File.ReadAllText(FilePath), Options) ?? new ArcadeSettings();
        }
        catch (Exception)
        {
            // 設定檔壞掉就從預設值開始，不要讓遊戲開不起來。
        }

        return new ArcadeSettings();
    }

    public void Save()
    {
        try
        {
            var directory = Path.GetDirectoryName(FilePath);
            if (!string.IsNullOrEmpty(directory)) Directory.CreateDirectory(directory);
            File.WriteAllText(FilePath, JsonSerializer.Serialize(this, Options));
        }
        catch (Exception)
        {
            // 寫不進去只影響這一次的記憶，不擋遊戲。
        }

        Changed?.Invoke(this, EventArgs.Empty);
    }

    /// <summary>某個動作目前綁定的鍵碼（沒有自訂就是代表鍵）。</summary>
    public string BindingFor(GameDefinition game, GameAction action)
    {
        if (Bindings.TryGetValue(game.Id, out var map) &&
            map.TryGetValue(action.Id, out var code) &&
            !string.IsNullOrWhiteSpace(code))
            return code;

        return action.Codes[0];
    }

    /// <summary>
    /// 產生要注入頁面的重新綁定表：實體鍵碼 → 遊戲原生鍵碼。
    /// 全部沿用預設時回傳 null，頁面完全不做任何改寫。
    /// </summary>
    public Dictionary<string, string>? BuildRemap(GameDefinition game)
    {
        var chosen = game.Actions.ToDictionary(action => action.Id, action => BindingFor(game, action), StringComparer.Ordinal);
        if (game.Actions.All(action => chosen[action.Id] == action.Codes[0])) return null;

        var claimed = new HashSet<string>(chosen.Values, StringComparer.Ordinal);
        var remap = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var action in game.Actions)
        {
            // 使用者選的鍵 → 遊戲的代表鍵。
            remap[chosen[action.Id]] = action.Codes[0];
            // 沒被選用的內建鍵一律停用，免得自訂後還會誤觸。
            foreach (var builtin in action.Codes)
                if (!claimed.Contains(builtin))
                    remap[builtin] = Inert;
        }

        return remap;
    }
}
