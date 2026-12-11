// Real Sepolia wiring for Confidential Rummy, using @zama-fhe/relayer-sdk 0.4.1
// (the SDK version pinned by the Zama S5 starter template).
// Pattern per Zama docs: initSDK() once, createInstance(SepoliaConfig), then
// createEncryptedInput / userDecrypt / publicDecrypt through the instance.
// NOTE: this file is written from the documented SDK pattern and the contract
// ABI — it has NOT yet been run against Sepolia (that needs Umar's wallet).
// Verify live on Sepolia per DEPLOY.md before recording the demo video.
import { initSDK, createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk/web";
import { BrowserProvider, Contract, ethers } from "ethers";

export const CONTRACT_ABI = [
  "function createGame() returns (uint256)",
  "function joinGame(uint256 gameId)",
  "function startGame(uint256 gameId)",
  "function drawCard(uint256 gameId)",
  "function claimMeld(uint256 gameId, uint8 i, uint8 j, uint8 k)",
  "function finalizeMeld(uint256 gameId, uint8 i, uint8 j, uint8 k, bool wasValid)",
  "function revealHands(uint256 gameId)",
  "function getGame(uint256) view returns (address,address,uint8,address,address,uint8,uint8,bool)",
  "function getHandHandles(uint256,address) view returns (bytes32[],bytes32[],bool[],uint8)",
  "function lastMeldHandle(uint256) view returns (bytes32)",
  "function gameCount() view returns (uint256)",
];

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "";
export const SEPOLIA_CHAIN_ID = 11155111;

let sdkReady = false;
let fheInstance: Awaited<ReturnType<typeof createInstance>> | null = null;

export async function getFheInstance(provider?: ethers.Eip1193Provider) {
  if (!sdkReady) {
    await initSDK();
    sdkReady = true;
  }
  if (!fheInstance) {
    const network =
      provider ?? (window as unknown as { ethereum?: ethers.Eip1193Provider }).ethereum;
    if (!network) throw new Error("No wallet provider — connect MetaMask first.");
    fheInstance = await createInstance({ ...SepoliaConfig, network });
  }
  return fheInstance;
}

export async function connectWallet(): Promise<{ provider: BrowserProvider; address: string }> {
  const eth = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!eth) throw new Error("No wallet found — install MetaMask and switch to Sepolia.");
  const provider = new BrowserProvider(eth as ethers.Eip1193Provider);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
    throw new Error("Please switch your wallet to Sepolia (chainId 11155111).");
  }
  const signer = await provider.getSigner();
  return { provider, address: await signer.getAddress() };
}

export function getContract(signerOrProvider: ethers.Signer | ethers.Provider) {
  if (!CONTRACT_ADDRESS) throw new Error("Contract not deployed yet — set NEXT_PUBLIC_CONTRACT_ADDRESS.");
  return new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signerOrProvider);
}

export type Card = { rank: number; suit: number; melded: boolean };

export const SUITS = ["♠", "♥", "♦", "♣"];
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const cardLabel = (c: Card) => `${RANKS[c.rank]}${SUITS[c.suit]}`;

/** Decrypt your own hand (user decryption, EIP-712 signed — only you can).
 *  Verified against the installed @zama-fhe/relayer-sdk 0.4.1 types:
 *  generateKeypair -> createEIP712 -> wallet signTypedData -> userDecrypt. */
export async function decryptMyHand(
  contractAddress: string,
  userAddress: string,
  rankHandles: string[],
  suitHandles: string[],
  melded: boolean[],
  signer: ethers.Signer,
): Promise<Card[]> {
  const instance = await getFheInstance();
  const pairs = [...rankHandles, ...suitHandles].map((handle) => ({ handle, contractAddress }));
  const keypair = instance.generateKeypair();
  const startTimestamp = Math.floor(Date.now() / 1000);
  const durationDays = 1;
  const eip712 = instance.createEIP712(keypair.publicKey, [contractAddress], startTimestamp, durationDays);
  const signature = await signer.signTypedData(
    eip712.domain as unknown as ethers.TypedDataDomain,
    eip712.types as unknown as Record<string, ethers.TypedDataField[]>,
    eip712.message as unknown as Record<string, unknown>,
  );
  const result = await instance.userDecrypt(
    pairs,
    keypair.privateKey,
    keypair.publicKey,
    signature.replace("0x", ""),
    [contractAddress],
    userAddress,
    startTimestamp,
    durationDays,
  );
  const clear = result as unknown as Record<string, number | bigint>;
  return rankHandles.map((h, s) => ({
    rank: Number(clear[h]),
    suit: Number(clear[suitHandles[s]]),
    melded: melded[s] ?? false,
  }));
}

/** Publicly decrypt one handle (meld verdicts, revealed hands) — anyone can. */
export async function publicDecryptBool(handle: string): Promise<boolean> {
  const instance = await getFheInstance();
  const result = await instance.publicDecrypt([handle]);
  const v = (result as unknown as Record<string, number | bigint>)[handle];
  return Number(v) === 1;
}

export async function publicDecryptCards(handles: string[]): Promise<number[]> {
  const instance = await getFheInstance();
  const result = await instance.publicDecrypt(handles);
  const clear = result as unknown as Record<string, number | bigint>;
  return handles.map((h) => Number(clear[h]));
}
