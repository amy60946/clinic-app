// Hedef davranış öneri kütüphanesi (ortak veri/hedef_davranis_kutuphanesi.json → src/data/behaviorLibrary.json; sync-behavior-library.mjs).
// Ayrı modül: hem hedef davranış formu (SuggestParts) hem öneri motorunu kullanan ekranlar (BehaviorsTab, SuggestionsTab) okur;
// SuggestParts → SuggestWindow → SuggestionsTab döngüsüne girmesin.
import libraryJson from '../data/behaviorLibrary.json';
import type { Library } from './behaviorSuggest';

export const LIBRARY = libraryJson as unknown as Library;
