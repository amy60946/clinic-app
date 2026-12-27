import { Platform } from 'react-native';

// Rapordaki düğmenin adı; ona yönlendiren ipucu ve tur metinleri de bunu yazar (telefonda paylaşım penceresi açılır)
export const PRINT_LABEL = Platform.OS === 'web' ? 'Yazdır / PDF' : 'Yazdır / paylaş';
