// Apple ile giriş yalnız iPhone ve iPad'de (appleAuth.ios.ts); web ve Android'de düğme yok
export const appleAvailable = async (): Promise<boolean> => false;
export async function openApple(_opening?: <T>(f: () => Promise<T>) => Promise<T>): Promise<{ code: string } | null> { return null; }
