// React Native 0.86, yazılan alanın metnini her turda kendi kopyasıyla karşılaştırır. Harfler aynı olsa da paragraf biçimi farklı
// sayıldığı için metni alana baştan atıyor; iOS klavyesinin sıradaki tuşları o anda düşüyor, hızlı yazan kişinin harfleri
// kayboluyordu. Alan yazılırken harfler aynıysa metin baştan atılmaz. Bilinen hata: github.com/react/react-native/issues/58904;
// React Native düzeltince bu dosya kalkar.
#import <UIKit/UIKit.h>
#import <objc/runtime.h>

static BOOL (*originalEquals)(UIView *, SEL, NSAttributedString *, NSAttributedString *);
static Ivar inputIvar;

static BOOL equalsWhileTyping(UIView *self, SEL _cmd, NSAttributedString *next, NSAttributedString *current)
{
  if (originalEquals(self, _cmd, next, current)) return YES;
  UIView *input = object_getIvar(self, inputIvar);
  return input.isFirstResponder && [next.string isEqualToString:current.string];
}

@interface YaziKorumasi : NSObject
@end

@implementation YaziKorumasi
+ (void)load
{
  Class c = NSClassFromString(@"RCTTextInputComponentView");
  Method m = class_getInstanceMethod(c, NSSelectorFromString(@"_textOf:equals:"));
  inputIvar = class_getInstanceVariable(c, "_backedTextInputView");
  if (!m || !inputIvar) return;   // React Native adı değiştirirse eski davranış sürer
  originalEquals = (BOOL (*)(UIView *, SEL, NSAttributedString *, NSAttributedString *))method_getImplementation(m);
  method_setImplementation(m, (IMP)equalsWhileTyping);
}
@end
