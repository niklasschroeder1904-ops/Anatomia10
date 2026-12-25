import StoreKit
import UIKit
import WebKit

/// Taler for real money: consumable in-app purchases (StoreKit 2). The page shows them, this class talks to the App Store.
///
/// The page asks { type: "load", ids: [...] } and gets { items: [...] }: the packages the App Store sells, with its prices.
/// As long as there are none (not set up in App Store Connect, no internet, purchases forbidden by Screen Time) the page
/// shows nothing of all this, and neither before its own switch is on (KASSE_LIVE in index.html). { type: "buy", id: ... } opens Apple's own purchase sheet; a purchase that brings nothing is
/// reported as { state: "cancelled" | "pending" | "failed", id: ... }.
///
/// Every purchase that was paid goes to the page as { credit: its number, id: ..., n: how many }. The page adds the Taler,
/// keeps them and answers { type: "done", tx: the number }; only then the App Store hears that it is finished. Whatever did
/// not get that far (the app was closed, parents allowed it later) comes again when the page asks for the packages at the
/// next start. So nothing that was paid gets lost, and the page counts each number once.
@MainActor
final class TalerStore: NSObject, WKScriptMessageHandler {
    static let name = "store"
    static let shared = TalerStore()

    weak var webView: WKWebView?
    /// What the page would get, for a test without a page.
    var listener: (([String: Any]) -> Void)?
    private var products: [String: Product] = [:]
    private var paid: [String: StoreKit.Transaction] = [:]
    private var updates: Task<Void, Never>?
    private var closing: Task<Void, Never>?

    /// From the start of the app on: purchases that come without a tap here, for example once parents allowed them.
    func start() {
        guard updates == nil else { return }
        updates = Task { [weak self] in
            for await result in StoreKit.Transaction.updates {
                self?.handOver(result)
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        Task {
            switch type {
            case "load": await load(body["ids"] as? [String] ?? [])
            case "buy": await buy(body["id"] as? String ?? "")
            case "done": await finish(body["tx"] as? String ?? "")
            default: break
            }
        }
    }

    /// The packages on sale, then the purchases the page has not got yet.
    func load(_ ids: [String]) async {
        let found = AppStore.canMakePayments ? (try? await Product.products(for: ids)) ?? [] : []
        products = Dictionary(found.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        var items: [[String: Any]] = []
        for id in ids {
            guard let product = products[id] else { continue }
            items.append(["id": id, "price": product.displayPrice, "currency": product.priceFormatStyle.currencyCode,
                          // (by way of its digits: 0.49 stays 0.49)
                          "value": Double("\(product.price)") ?? NSDecimalNumber(decimal: product.price).doubleValue])
        }
        #if DEBUG
        // run from Xcode: the packages come from Taler.storekit, a trial without money (the page says so)
        send(["items": items, "trial": true])
        #else
        send(["items": items])
        #endif
        for await result in StoreKit.Transaction.unfinished {
            handOver(result)
        }
    }

    func buy(_ id: String) async {
        guard let product = products[id] else { return send(["state": "failed", "id": id]) }
        // the purchase before this one is finished first: as long as one of the same package is open, the App Store hands
        // that one over again (without taking money) instead of selling another
        await closing?.value
        do {
            switch try await purchase(product) {
            case .success(.verified(let transaction)):
                handOver(.verified(transaction))
            case .pending:
                send(["state": "pending", "id": id])
            case .userCancelled:
                send(["state": "cancelled", "id": id])
            // (a purchase without Apple's signature brings nothing)
            default:
                send(["state": "failed", "id": id])
            }
        } catch {
            send(["state": "failed", "id": id])
        }
    }

    /// The page has kept the Taler: the purchase is finished.
    func finish(_ number: String) async {
        guard let transaction = paid.removeValue(forKey: number) else { return }
        let before = closing
        let task = Task {
            await before?.value
            await transaction.finish()
        }
        closing = task
        await task.value
    }

    private func purchase(_ product: Product) async throws -> Product.PurchaseResult {
        if #available(iOS 17.0, *),
           let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) {
            return try await product.purchase(confirmIn: scene)
        }
        return try await product.purchase()
    }

    private func handOver(_ result: VerificationResult<StoreKit.Transaction>) {
        guard case .verified(let transaction) = result else { return }
        guard transaction.revocationDate == nil else {
            // the money was given back
            Task { await transaction.finish() }
            return
        }
        let number = String(transaction.id)
        paid[number] = transaction
        send(["credit": number, "id": transaction.productID, "n": transaction.purchasedQuantity])
    }

    private func send(_ message: [String: Any]) {
        listener?(message)
        guard let webView = webView, let data = try? JSONSerialization.data(withJSONObject: message),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.__anaStore && window.__anaStore(\(json)); null", completionHandler: nil)
    }
}
