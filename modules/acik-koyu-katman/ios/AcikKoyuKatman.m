// React Native degrade ve gölge renklerini `UIColor.CGColor` ile okur; bu da görünümün değil o anki iş parçacığının açık / koyu
// değerini verir. iPhone koyu, uygulama "Açık" seçiliyken sayfa zemini koyu çiziliyordu. Katman, görünümün kendi değeriyle çizilir.
#import <UIKit/UIKit.h>
#import <objc/runtime.h>

static void (*originalInvalidate)(UIView *, SEL);

static void invalidateWithOwnTraits(UIView *self, SEL _cmd)
{
  [self.traitCollection performAsCurrentTraitCollection:^{
    originalInvalidate(self, _cmd);
  }];
}

@interface AcikKoyuKatman : NSObject
@end

@implementation AcikKoyuKatman
+ (void)load
{
  Method m = class_getInstanceMethod(NSClassFromString(@"RCTViewComponentView"), NSSelectorFromString(@"invalidateLayer"));
  if (!m) return;   // React Native adı değiştirirse eski davranış sürer
  originalInvalidate = (void (*)(UIView *, SEL))method_getImplementation(m);
  method_setImplementation(m, (IMP)invalidateWithOwnTraits);
}
@end
