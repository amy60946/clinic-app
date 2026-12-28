import ExpoModulesCore
import UIKit

// Uygulama arka plana geçerken (geçiş ekranı görüntüsünden önce) bütün pencerelerin üstüne düz bir kapak konur;
// açık pencereler (Modal) aynı UIWindow'da olduğu için onlar da örtülür. Kilitten bağımsızdır, dönünce kalkar.
public class GizliKapakSubscriber: ExpoAppDelegateSubscriber {
  private var covers: [UIView] = []

  public func subscriberDidRegister() {
    let c = NotificationCenter.default
    c.addObserver(self, selector: #selector(cover), name: UIScene.willDeactivateNotification, object: nil)
    c.addObserver(self, selector: #selector(uncover), name: UIScene.didActivateNotification, object: nil)
  }

  @objc private func cover() {
    guard covers.isEmpty else { return }
    for scene in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) {
      for window in scene.windows where !window.isHidden && window.windowLevel == .normal {
        let v = UIView(frame: window.bounds)
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        v.backgroundColor = .systemBackground
        let name = UILabel()
        name.text = "Leikki Mercek"
        name.font = .systemFont(ofSize: 20, weight: .semibold)
        name.textColor = .label
        name.sizeToFit()
        name.center = v.center
        name.autoresizingMask = [.flexibleTopMargin, .flexibleBottomMargin, .flexibleLeftMargin, .flexibleRightMargin]
        v.addSubview(name)
        window.addSubview(v)
        covers.append(v)
      }
    }
  }

  @objc private func uncover() {
    covers.forEach { $0.removeFromSuperview() }
    covers = []
  }
}
