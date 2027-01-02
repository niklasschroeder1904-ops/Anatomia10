import UIKit
import XCTest
@testable import Anatomia

/// The picture that the page shares (ShareBridge): read from base64, written as a file with its name, what the targets get, the
/// answer for the page, and the text with which iOS asks whether the app may add it to the photos.
@MainActor
final class ShareTests: XCTestCase {
    private let renderer = UIGraphicsImageRenderer(size: CGSize(width: 8, height: 10))

    private func png() -> Data {
        renderer.pngData { $0.fill(CGRect(x: 0, y: 0, width: 4, height: 10)) }
    }

    private func jpeg() -> Data {
        renderer.jpegData(withCompressionQuality: 0.8) { $0.fill(CGRect(x: 0, y: 0, width: 4, height: 10)) }
    }

    func testAPictureIsReadWithAndWithoutTheWordsBeforeIt() throws {
        for (picture, type, ending) in [(png(), "image/png", "png"), (jpeg(), "image/jpeg", "jpg")] {
            let text = picture.base64EncodedString()
            for given in [text, "data:\(type);base64," + text] {
                let read = try XCTUnwrap(SharedPicture(given), "\(type) is not read")
                XCTAssertEqual(read.data, picture)
                XCTAssertEqual(read.ending, ending)
            }
        }
    }

    func testWhatIsNoPictureIsRefused() {
        let text = png().base64EncodedString()
        let wrong = [
            // a canvas that could not be drawn gives "data:,"
            "", "data:,", "data:image/png;base64,", "data:image/png;base64",
            // broken on its way
            String(text.dropLast()), "?" + text, text + "%%%%",
            // something else, and the first bytes of a PNG without the rest
            Data("a text".utf8).base64EncodedString(), Data("GIF89a".utf8).base64EncodedString(), png().prefix(8).base64EncodedString(),
            "https://example.com/picture.png",
        ]
        for given in wrong {
            XCTAssertNil(SharedPicture(given), "read: \(given.prefix(40))")
        }
    }

    func testATooLargePictureIsRefused() {
        let picture = png()
        for text in [picture.base64EncodedString(), "data:image/png;base64," + picture.base64EncodedString()] {
            XCTAssertNotNil(SharedPicture(text, most: picture.count + 2))
            XCTAssertNil(SharedPicture(text, most: picture.count - 3))
        }
    }

    func testTheFileHasTheNameFromThePage() throws {
        let picture = try XCTUnwrap(SharedPicture(png().base64EncodedString()))
        XCTAssertEqual(picture.fileName("anatomin-serie-12.png"), "anatomin-serie-12.png")
        XCTAssertEqual(picture.fileName("a/../Serie 12 Tage.PNG"), "Serie-12-Tage.png")
        XCTAssertEqual(picture.fileName("serie-für-dich"), "serie-f-r-dich.png")
        for given in ["", "/", "..", "ä.png"] {
            XCTAssertEqual(picture.fileName(given), "anatomin.png")
        }
        XCTAssertEqual(picture.fileName(String(repeating: "a", count: 300)).count, 64)
        // the ending follows the picture, not the page
        XCTAssertEqual(try XCTUnwrap(SharedPicture(jpeg().base64EncodedString())).fileName("anatomin-serie-12.png"), "anatomin-serie-12.jpg")
    }

    func testTwoPicturesOfOneNameDoNotMeet() throws {
        let picture = try XCTUnwrap(SharedPicture(png().base64EncodedString()))
        let files = [try picture.write(named: "serie.png"), try picture.write(named: "serie.png")]
        defer { files.forEach { try? FileManager.default.removeItem(at: $0.deletingLastPathComponent()) } }
        XCTAssertNotEqual(files[0], files[1])
        for file in files {
            XCTAssertEqual(file.lastPathComponent, "serie.png")
            XCTAssertEqual(try Data(contentsOf: file), picture.data)
        }
    }

    func testTheTargetsGetTheFileOrThePictureItself() throws {
        let file = try XCTUnwrap(SharedPicture(png().base64EncodedString())).write(named: "serie.png")
        defer { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
        let item = PictureItem(file, title: "")
        let sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
        for name in ["com.apple.UIKit.activity.SaveToCameraRoll", "com.apple.UIKit.activity.Mail", "net.whatsapp.WhatsApp.ShareExtension"] {
            let given = item.activityViewController(sheet, itemForActivityType: UIActivity.ActivityType(rawValue: name))
            XCTAssertEqual(given as? URL, file, name)
        }
        for name in ["com.apple.UIKit.activity.CopyToPasteboard", "com.burbn.barcelona.ShareExtension", "xyz.blueskyweb.app.Share-with-Bluesky"] {
            let given = item.activityViewController(sheet, itemForActivityType: UIActivity.ActivityType(rawValue: name))
            XCTAssertTrue(given is UIImage, name)
        }
    }

    func testThePageHearsWhatBecameOfIt() {
        let chat = UIActivity.ActivityType(rawValue: "net.whatsapp.WhatsApp.ShareExtension")
        XCTAssertEqual(ShareBridge.report(true, chat), #"window.__anaShared && window.__anaShared({"ok":true,"type":"net.whatsapp.WhatsApp.ShareExtension"}); null"#)
        XCTAssertEqual(ShareBridge.report(false, nil), #"window.__anaShared && window.__anaShared({"ok":false,"type":""}); null"#)
    }

    func testIOSAsksForThePhotosInEveryLanguage() throws {
        let key = "NSPhotoLibraryAddUsageDescription"
        var texts = Set<String>()
        for language in ["de", "en", "es", "sv", "nb", "fr", "it", "pl"] {
            let file = try XCTUnwrap(Bundle.main.url(forResource: "InfoPlist", withExtension: "strings", subdirectory: nil, localization: language), language)
            let words = try PropertyListSerialization.propertyList(from: Data(contentsOf: file), format: nil) as? [String: String]
            let text = try XCTUnwrap(words?[key], language)
            XCTAssertTrue(text.contains("Anatomin"), text)
            texts.insert(text)
        }
        XCTAssertEqual(texts.count, 8)
        // in every other language of the iPhone, the German
        XCTAssertTrue(texts.contains(Bundle.main.infoDictionary?[key] as? String ?? ""))
    }
}
