import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, Modal as RNModal, Platform, View, type ModalProps } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

// Android'de uygulama ekranın kenarına kadar çizilir; sistem bu düzende pencereyi klavyeye göre küçültmez ve klavye
// yazı kutusunun üstüne biner (Expo "Keyboard handling"). Bu sarmalayıcı bütün ekranları klavye kadar kısaltır:
// kaydırılan sayfa odaktaki kutuyu kendisi görünür yere getirir. iOS'ta hiçbir şey yapmaz, orada ekranlar kendi ayarlar.
const Height = createContext(0);

export function KeyboardSpace({ children }: { children: React.ReactNode }) {
  return Platform.OS === 'android' ? <AndroidSpace>{children}</AndroidSpace> : <>{children}</>;
}

function AndroidSpace({ children }: { children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const space = kb > 0 ? kb + bottom : 0; // bildirilen yükseklik alttaki sistem çubuğunu içermez
  return (
    <Height.Provider value={space}>
      <View style={{ flex: 1, marginBottom: space }}>
        {/* İçerideki ekranlar alt boşluğu kısalan alana göre yeniden ölçer (klavye açıkken 0). */}
        <SafeAreaProvider>{children}</SafeAreaProvider>
      </View>
    </Height.Provider>
  );
}

// Açık klavyenin Android'de kapladığı yükseklik (kapalıyken ve öteki platformlarda 0).
export const useAndroidKeyboard = () => useContext(Height);

// Pencerenin (RN Modal) içi ayrı bir Android penceresidir, yukarıdaki kısaltma oraya ulaşmaz; burada yeniden yapılır.
// Uygulamada RN'nin Modal'ı yerine bu kullanılır.
// React Native'in Modal'ı her dokunuşu başlangıçta kendisi alır; içindeki sürükleme (PanResponder), dokunuşu baştan istemezse
// boş yerden başlayan harekette hiç sorulmaz. Sürükleme dinleyen parça pencere içinde olduğunu buradan anlar.
const InModal = createContext(false);
export const useInModal = () => useContext(InModal);

// Otomatik kilit açıkken true (LockGate). Telefonda sonra açılan pencere kilidin üstüne çıkar: kilitliyken açılmak isteyen pencere
// (ör. bildirime dokununca açılan seans) kilit kalkınca görünür. Kilitten önce açılmış pencere kapanmaz, içindeki yazı kaybolmaz.
export const UnderLock = createContext(false);

export function Modal({ children: inner, ...given }: ModalProps) {
  const wait = useContext(UnderLock) && Platform.OS !== 'web';
  const wanted = given.visible !== false;
  const shown = useRef(false);
  shown.current = wanted && (shown.current || !wait);
  const props = { ...given, visible: shown.current };
  const children = <InModal.Provider value>{inner}</InModal.Provider>;
  const space = useAndroidKeyboard();
  // iOS'ta pencere, uygulamanın güvenli alan sağlayıcısının dışındadır: SafeAreaView ölçüyü yalnız bir kez, pencere yerleşmeden
  // okur ve tam ekran / saydam pencerede 0 bulur (başlık saatin altına, alttaki düğme ana ekran çizgisine girer). Kendi sağlayıcısı ölçer.
  if (Platform.OS === 'ios') return <RNModal {...props}><SafeAreaProvider>{children}</SafeAreaProvider></RNModal>;
  if (Platform.OS !== 'android') return <RNModal {...props}>{children}</RNModal>;
  return <RNModal {...props}><View style={{ flex: 1, marginBottom: space }}>{children}</View></RNModal>;
}
