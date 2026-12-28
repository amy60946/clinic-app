// Her şeyin (açık pencereler dahil) üstündeki katman: otomatik kilit burada çizilir. iPhone / iPad'de sistem penceresinin üstü;
// ayrı bir Modal açık pencerenin üstüne açılamaz.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

export default function TopLayer({ children }: { children: React.ReactNode }) {
  return <FullWindowOverlay><View style={StyleSheet.absoluteFill} accessibilityViewIsModal>{children}</View></FullWindowOverlay>;
}
