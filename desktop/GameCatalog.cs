namespace MiabubuArcade;

/// <summary>
/// 一個可綁定的遊戲動作。<paramref name="Codes"/> 是遊戲自己認得的 DOM 鍵碼，
/// 第一個是代表鍵，後面是遊戲內建的替代鍵。
/// </summary>
public sealed record GameAction(string Id, string Label, string[] Codes);

public sealed record GameDefinition(string Id, string Title, string RelativePath, GameAction[] Actions)
{
    public Uri ResolveUri() =>
        new(Path.Combine(AppContext.BaseDirectory, "Game", RelativePath.Replace('/', Path.DirectorySeparatorChar)));
}

public static class GameCatalog
{
    public static GameDefinition Mario { get; } = new(
        "mario",
        "喵布布大冒險",
        "index.html",
        [
            new("left", "向左", ["ArrowLeft", "KeyA"]),
            new("right", "向右", ["ArrowRight", "KeyD"]),
            new("down", "蹲下／進入水管", ["ArrowDown", "KeyS"]),
            new("jump", "跳躍", ["Space", "ArrowUp", "KeyW", "KeyZ"]),
            new("run", "衝刺／火球", ["ShiftLeft", "ShiftRight", "KeyX"]),
        ]);

    public static GameDefinition Rockman { get; } = new(
        "rockman",
        "喵布布洛克人",
        Path.Combine("rockman", "index.html"),
        [
            new("left", "向左", ["ArrowLeft", "KeyA"]),
            new("right", "向右", ["ArrowRight", "KeyD"]),
            new("up", "向上", ["ArrowUp", "KeyW"]),
            new("down", "向下", ["ArrowDown", "KeyS"]),
            new("jump", "跳躍", ["Space", "KeyZ", "KeyK"]),
            new("fire", "射擊", ["KeyX", "KeyJ"]),
            new("next", "下一個武器", ["KeyE", "ShiftLeft", "ShiftRight"]),
            new("prev", "上一個武器", ["KeyQ"]),
        ]);

    public static GameDefinition RockmanSeries { get; } = new(
        "rockman2",
        "喵布布洛克人系列",
        Path.Combine("rockman2", "index.html"),
        [.. Rockman.Actions, new("tech", "滑壘／噴射／衝刺", ["KeyC"])]);

    public static IReadOnlyList<GameDefinition> All { get; } = [Mario, Rockman, RockmanSeries];

    public static GameDefinition Find(string? id) =>
        All.FirstOrDefault(game => game.Id == id) ?? Mario;

    /// <summary>依載入的網址判斷現在是哪一款遊戲，頁面內的連結切換也能跟上。</summary>
    public static GameDefinition? FromUri(Uri? uri)
    {
        if (uri is not { IsFile: true }) return null;
        var path = uri.LocalPath.Replace('\\', '/');
        if (path.Contains("/rockman2/", StringComparison.OrdinalIgnoreCase)) return RockmanSeries;
        return path.Contains("/rockman/", StringComparison.OrdinalIgnoreCase) ? Rockman : Mario;
    }
}
