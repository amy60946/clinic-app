// Apple ile giriş yalnız iPhone ve iPad'de (appleAuth.ios.ts); web ve Android'de düğme yok
export const appleAvailable = async (): Promise<boolean> => false;
export async function openApple(): Promise<{ code: string } | null> { return null; }
