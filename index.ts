import { registerRootComponent } from 'expo';

import App from './App';
import { watchUncaught } from './src/lib/errorLog';

watchUncaught();

// Expo Go'da da derlenmiş uygulamada da App'i başlatır
registerRootComponent(App);
