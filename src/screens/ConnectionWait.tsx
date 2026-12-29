// Açılışta internet yok: hesap cihazda duruyor, giriş istenmez. Bağlantı gelince ekran kendiliğinden kapanır (auth.tsx `offline`)
import React from 'react';
import { useAuth } from '../lib/auth';
import { Cta } from '../components/ui';
import { Layout } from './AuthScreens';

export default function ConnectionWait() {
  const { retryOpen, reopening } = useAuth();
  return (
    <Layout title="Şu an bağlanılamıyor" subtitle="İnternet bağlantını kontrol et. Bağlantı gelince hesabın kendiliğinden açılır.">
      <Cta label="Tekrar dene" onPress={retryOpen} busy={reopening} />
    </Layout>
  );
}
