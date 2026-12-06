using Avalonia;

namespace MiabubuArcade;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args) =>
        AppBuilder.Configure<ArcadeApp>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);
}
