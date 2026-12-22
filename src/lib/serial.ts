// Saf eşzamanlılık yardımcıları (testi tests/serial.test.mjs)
// İşleri verildikleri sırayla, teker teker çalıştırır; biri hata verirse sıradaki yine çalışır.
export function createSerial() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T,>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job, job);
    tail = run.catch(() => {});
    return run;
  };
}
// Yalnız son başlatılan işin sonucu geçerlidir: `const mine = turn(); …; if (!mine()) return;`
export function createTurn() {
  let n = 0;
  return () => { const k = ++n; return () => k === n; };
}
