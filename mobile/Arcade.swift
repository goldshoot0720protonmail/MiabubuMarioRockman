import UIKit
import WebKit

@main
final class Arcade: UIResponder, UIApplicationDelegate, WKNavigationDelegate {
    var window: UIWindow?
    private let root = Bundle.main.bundleURL.appendingPathComponent("Game", isDirectory: true)

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let controller = UIViewController()
        let game = WKWebView()
        game.navigationDelegate = self
        game.scrollView.contentInsetAdjustmentBehavior = .never
        controller.view.addSubview(game)
        game.translatesAutoresizingMaskIntoConstraints = false
        let safe = controller.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            game.topAnchor.constraint(equalTo: safe.topAnchor),
            game.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            game.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            game.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = controller
        self.window = window
        window.makeKeyAndVisible()
        game.loadFileURL(root.appendingPathComponent("index.html"), allowingReadAccessTo: root)
        return true
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.isFileURL,
              url.standardizedFileURL.path.hasPrefix(root.path + "/") else {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
}
