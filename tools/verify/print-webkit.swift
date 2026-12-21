// macOS only. Run "pnpm dev:web" locally, then:
// swift tools/verify/print-webkit.swift [port]
// Playwright's WebKit can emulate print CSS but cannot run the native paginator.
import AppKit
import PDFKit
import WebKit

let app = NSApplication.shared
let port = CommandLine.arguments.dropFirst().first.flatMap(UInt16.init) ?? 5173
let origin = URL(string: "http://127.0.0.1:\(port)/")!
let mm = 72.0 / 25.4

final class PrintAudit: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    // Tall and short windows exposed the old dependency on viewport height.
    let sizes = [(1440, 500, 10), (390, 844, 10), (1980, 1400, 24)]
    let window = NSWindow(contentRect: .zero, styleMask: [.titled], backing: .buffered, defer: false)
    let output = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    var web: WKWebView!
    var operation: NSPrintOperation?
    var index = 0
    var locale: String { index < sizes.count ? "ru" : "en" }
    var file: URL { output.appendingPathComponent("\(locale)-\(index).pdf") }

    func applicationDidFinishLaunching(_ notification: Notification) {
        do { try FileManager.default.createDirectory(at: output, withIntermediateDirectories: false) }
        catch { fail(error.localizedDescription) }
        print("PDFs: \(output.path)")
        DispatchQueue.main.asyncAfter(deadline: .now() + 120) { self.fail("Timed out loading \(origin)") }
        load()
    }

    func fail(_ message: String) -> Never {
        print("FAIL \(locale) #\(index): \(message)")
        exit(1)
    }

    func load() {
        let (width, height, _) = sizes[index % sizes.count]
        let size = NSSize(width: width, height: height)
        window.setContentSize(size)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let prefs = "localStorage.setItem('jyotish_ui_prefs_v1', JSON.stringify({locale:'\(locale)'}))"
        config.userContentController.addUserScript(WKUserScript(
            source: prefs, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: config)
        window.contentView = web
        web.navigationDelegate = self
        web.load(URLRequest(url: origin))
    }

    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        waitForSheets()
    }

    func waitForSheets() {
        let name = locale == "ru" ? "Альберт Эйнштейн" : "Albert Einstein"
        let check = "document.querySelector('[data-print-ready] .print-title')?.textContent === '\(name)'"
        web.evaluateJavaScript(check) { ready, error in
            if let error { self.fail(error.localizedDescription) }
            if ready as? Bool == true { self.savePDF() }
            else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.waitForSheets() } }
        }
    }

    func savePDF() {
        let info = NSPrintInfo.shared.copy() as! NSPrintInfo
        info.paperSize = NSSize(width: 210 * mm, height: 297 * mm)
        info.orientation = .portrait
        info.leftMargin = 10 * mm
        info.rightMargin = info.leftMargin
        info.topMargin = Double(sizes[index % sizes.count].2) * mm
        info.bottomMargin = info.topMargin
        info.jobDisposition = .save
        info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = file
        let job = web.printOperation(with: info)
        operation = job
        job.showsPrintPanel = false
        job.showsProgressPanel = false
        job.runModal(for: window, delegate: self, didRun: #selector(saved), contextInfo: nil)
    }

    @objc func saved(_ job: NSPrintOperation, success: Bool, context: UnsafeMutableRawPointer?) {
        guard success, let pdf = PDFDocument(url: file) else { fail("PDF save failed") }
        guard pdf.pageCount == 3 else { fail("Expected 3 pages, found \(pdf.pageCount)") }
        for i in 0..<3 {
            let prefix = locale == "ru" ? "Стр." : "Page"
            guard let page = pdf.page(at: i), let text = page.string,
                  text.contains("\(prefix) \(i + 1) / 3"), text.contains("1879-03-14"),
                  abs(page.bounds(for: .mediaBox).width - 210 * mm) < 1,
                  abs(page.bounds(for: .mediaBox).height - 297 * mm) < 1
            else { fail("Missing date, footer or A4 geometry on page \(i + 1)") }
        }
        print("PASS \(locale) \(sizes[index % sizes.count])")
        index += 1
        if index == 2 * sizes.count { exit(0) }
        DispatchQueue.main.async { self.load() }
    }
}

let audit = PrintAudit()
app.delegate = audit
app.setActivationPolicy(.accessory)
app.run()
