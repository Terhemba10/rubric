export const CHAIN_LENGTH: number;
export function sha256hex(text: string): string;
export function drawChain(mnemonic: string, length?: number): string[];
export function nextSecret(chain: string[], anchor: string): string | null;
