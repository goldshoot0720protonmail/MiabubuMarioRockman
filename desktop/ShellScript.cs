using System.Text.Json;

namespace MiabubuArcade;

/// <summary>把內嵌的 arcade-shell.js 與設定組成要送進頁面的腳本。</summary>
internal static class ShellScript
{
    const string ResourceName = "MiabubuArcade.Resources.arcade-shell.js";

    static readonly Lazy<string> Source = new(() =>
    {
        using var stream = typeof(ShellScript).Assembly.GetManifestResourceStream(ResourceName)
                           ?? throw new InvalidOperationException($"找不到內嵌資源 {ResourceName}");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    });

    /// <summary>注入頁面的外殼腳本本體。</summary>
    public static string Injection => Source.Value;

    /// <summary>把目前設定（手把、鍵位、全螢幕狀態）交給頁面裡的外殼腳本。</summary>
    public static string Configure(ArcadeSettings settings, GameDefinition game, bool fullscreen)
    {
        var table = new Dictionary<string, object>(StringComparer.Ordinal);
        if (settings.BuildRemap(game) is { } remap)
            foreach (var (physical, target) in remap)
                table[physical] = new { code = target, key = KeyCodes.DomKey(target) };

        // 外殼固定加一個 P → Esc：macOS 全螢幕時 Esc 會被系統攔截拿來離開全螢幕。
        if (!table.ContainsKey("KeyP"))
            table["KeyP"] = new { code = "Escape", key = "Escape" };

        var payload = new { gamepad = settings.GamepadEnabled, remap = table, fullscreen };
        return "__arcadeShell.configure(" + JsonSerializer.Serialize(payload) + ")";
    }
}
