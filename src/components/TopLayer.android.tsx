import React from 'react';
import { Modal } from './KeyboardSpace';

// Android'de sonra açılan pencere öncekilerin üstündedir; geri tuşu kilidi kapatmaz
export default function TopLayer({ children }: { children: React.ReactNode }) {
  return <Modal visible animationType="none" onRequestClose={() => {}} statusBarTranslucent navigationBarTranslucent>{children}</Modal>;
}
