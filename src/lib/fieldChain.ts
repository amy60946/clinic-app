import { useCallback, useRef } from 'react';
import type { TextInput } from 'react-native';

// Klavyenin "sonraki" tuşu formda sıradaki alana geçer (klavye kapanmaz). Kullanım: `const alan = useFieldChain();`
// `<Input {...alan(0)} />`, `<Input {...alan(1)} />`; son alan `{...alan(2, submit)}` ("bitti": işi yapar) ya da `{...alan(2, null)}`
// (yalnız klavyeyi kapatır). O an ekranda olmayan alan atlanır.
export function useFieldChain() {
  const refs = useRef(new Map<number, TextInput>());
  return useCallback((i: number, done?: (() => void) | null) => ({
    inputRef: (r: TextInput | null) => { if (r) refs.current.set(i, r); else refs.current.delete(i); },
    returnKeyType: done === undefined ? 'next' as const : 'done' as const,
    submitBehavior: done === undefined ? 'submit' as const : 'blurAndSubmit' as const,
    onSubmitEditing: () => {
      if (done !== undefined) { done?.(); return; }
      const next = [...refs.current.keys()].filter((k) => k > i).sort((a, b) => a - b)[0];
      if (next !== undefined) refs.current.get(next)?.focus();
    },
  }), []);
}
