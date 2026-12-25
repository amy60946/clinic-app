// expo-print (iOS) PrintIncompleteException: kullanıcı pencereyi yazdırmadan kapattı. Gerçek hatalar (yazıcı, dosya) buna girmez.
export const printClosed = (e: unknown): boolean => {
  const x = e as { code?: unknown; message?: unknown } | null | undefined;
  return x?.code === 'ERR_PRINT_INCOMPLETE' || /printing did not complete/i.test(String(x?.message ?? ''));
};
