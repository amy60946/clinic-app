// Telefonda Alert.alert yerleşik çalışır; web sürümü için bkz. webAlert.web.ts
import { Alert, Platform } from 'react-native';

// Düğmesi verilmeyen uyarıda Android'in "OK" yazısı React Native'in içinde sabittir; iPhone telefonun dilini kullanır
if (Platform.OS === 'android') {
  const native = Alert.alert.bind(Alert);
  Alert.alert = (title, message, buttons, options) => native(title, message, buttons?.length ? buttons : [{ text: 'Tamam' }], options);
}
