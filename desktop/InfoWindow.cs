using Avalonia;
using Avalonia.Controls;
using Avalonia.Layout;
using Avalonia.Media;

namespace MiabubuArcade;

/// <summary>操作說明與關於用的單純訊息視窗。</summary>
public sealed class InfoWindow : Window
{
    public InfoWindow(string title, string body)
    {
        Title = title;
        Width = 520;
        SizeToContent = SizeToContent.Height;
        CanResize = false;
        ShowInTaskbar = false;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;

        var close = new Button { Content = "關閉", HorizontalAlignment = HorizontalAlignment.Right, MinWidth = 88 };
        close.Click += (_, _) => Close();

        Content = new StackPanel
        {
            Margin = new Thickness(22),
            Spacing = 16,
            Children =
            {
                new TextBlock { Text = body, TextWrapping = TextWrapping.Wrap, FontSize = 13, LineHeight = 20 },
                close,
            },
        };
    }
}
