import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

// Kayan sayfa ekranın alt kenarına kadar uzanır: içerik, ana ekran çizgisinin bulunduğu bölgede keskin bir çizgiyle kesilmez.
// Son satır o bölgenin üstünde kalsın diye kaydırma içeriğine `usePageBottom` payı eklenir ya da sonuna `<PageEnd />` konur
// (pencereler). Altında yapışık çubuk ya da düğme olan sayfa alt kenarı kendisi bırakır, bunu kullanmaz.
export const PAGE_EDGES: Edge[] = ['top', 'left', 'right'];

export function usePageBottom(base: number): { paddingBottom: number } {
  return { paddingBottom: base + useSafeAreaInsets().bottom };
}

export function PageEnd() {
  return <View style={{ height: useSafeAreaInsets().bottom }} />;
}

/** Pencere içeriğinin sütunu. Kaydırma alanı ve içerik kabı pencere boyunca uzanır; sütun, kabın içindeki View'a verilir.
 *  Böylece geniş ekranda kenar boşluğundan sürüklemek (iPad) ve fare tekerleği (web) de sayfayı kaydırır. */
export const inColumn = (max: number) => ({ width: '100%', maxWidth: max, alignSelf: 'center' } as const);
