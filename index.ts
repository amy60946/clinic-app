import { registerRootComponent } from 'expo';

import App from './App';
import { watchUncaught } from './src/lib/errorLog';
import { hideIconsFromReaders } from './src/lib/iconA11y';

watchUncaught();
hideIconsFromReaders();

// Expo Go'da da derlenmiş uygulamada da App'i başlatır
registerRootComponent(App);
