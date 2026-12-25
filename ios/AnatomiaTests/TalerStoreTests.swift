import StoreKitTest
import XCTest
@testable import Anatomia

/// Buying Taler against Apple's stand-in for the App Store (SKTestSession with Taler.storekit): no money, no App Store
/// Connect. GitHub runs it on a Mac ("Taler-Kasse prüfen"), in Xcode it is Product > Test.
@MainActor
final class TalerStoreTests: XCTestCase {
    private let ids = ["anatomigo.taler.200", "anatomigo.taler.500", "anatomigo.taler.1200", "anatomigo.taler.3500"]
    private var session: SKTestSession!
    private var messages: [[String: Any]] = []

    override func setUp() async throws {
        // the app's own page would take the purchases before the test sees them
        TalerStore.shared.webView?.load(URLRequest(url: URL(string: "about:blank")!))
        session = try SKTestSession(configurationFileNamed: "Taler")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
        messages = []
    }

    override func tearDown() async throws {
        session.clearTransactions()
    }

    private func store() -> TalerStore {
        let store = TalerStore()
        store.listener = { [weak self] in self?.messages.append($0) }
        return store
    }

    private func credits() -> [String] {
        messages.compactMap { $0["credit"] as? String }
    }

    func testThePackagesWithTheirPrices() async throws {
        await store().load(ids + ["anatomigo.taler.77"])
        let items = try XCTUnwrap(messages.first?["items"] as? [[String: Any]])
        XCTAssertEqual(items.compactMap { $0["id"] as? String }, ids)
        XCTAssertEqual(items.compactMap { $0["value"] as? Double }, [0.49, 0.99, 1.99, 4.99])
        XCTAssertTrue(items.allSatisfy { ($0["price"] as? String)?.isEmpty == false && ($0["currency"] as? String)?.count == 3 })
    }

    func testAPurchaseIsHandedOverUntilThePageHasKeptIt() async throws {
        let first = store()
        await first.load(ids)
        await first.buy("anatomigo.taler.500")
        let number = try XCTUnwrap(credits().last)
        XCTAssertEqual(messages.last?["id"] as? String, "anatomigo.taler.500")
        XCTAssertEqual(messages.last?["n"] as? Int, 1)
        // the page did not answer (the app was closed): it comes again at the next start
        messages = []
        let second = store()
        await second.load(ids)
        XCTAssertEqual(credits(), [number])
        // kept now: finished, and never again
        await second.finish(number)
        messages = []
        await store().load(ids)
        XCTAssertEqual(credits(), [])
    }

    func testTwoPurchasesOfTheSamePackageHaveTwoNumbers() async throws {
        let store = store()
        await store.load(ids)
        await store.buy("anatomigo.taler.200")
        await store.finish(try XCTUnwrap(credits().last))
        await store.buy("anatomigo.taler.200")
        XCTAssertEqual(Set(credits()).count, 2)
        XCTAssertEqual(session.allTransactions().count, 2)
    }

    func testEveryPaymentCountsOnceAlsoWhenThePageHasNotKeptTheFirst() async throws {
        let store = store()
        await store.load(ids)
        await store.buy("anatomigo.taler.200")
        // not kept yet: the App Store hands over the same purchase again, without another payment
        await store.buy("anatomigo.taler.200")
        XCTAssertEqual(Set(credits()).count, session.allTransactions().count)
    }

    func testAPurchaseThatFailsBringsNothing() async throws {
        let store = store()
        await store.load(ids)
        session.failTransactionsEnabled = true
        await store.buy("anatomigo.taler.200")
        XCTAssertEqual(messages.last?["state"] as? String, "failed")
        XCTAssertEqual(credits(), [])
        await store.buy("anatomigo.taler.99999")
        XCTAssertEqual(messages.last?["state"] as? String, "failed")
    }

    func testParentsAllowItLater() async throws {
        let store = store()
        store.start()
        await store.load(ids)
        session.askToBuyEnabled = true
        await store.buy("anatomigo.taler.1200")
        XCTAssertEqual(messages.last?["state"] as? String, "pending")
        XCTAssertEqual(credits(), [])
        let request = try XCTUnwrap(session.allTransactions().first { $0.pendingAskToBuyConfirmation })
        try session.approveAskToBuyTransaction(identifier: request.identifier)
        for _ in 0 ..< 50 where credits().isEmpty {
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        // at once, or at the next start at the latest
        if credits().isEmpty {
            await store.load(ids)
        }
        XCTAssertEqual(Set(credits()).count, 1)
    }
}
