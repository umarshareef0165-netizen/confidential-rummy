import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-verify";
import { HardhatUserConfig, vars } from "hardhat/config";

// Secrets: prefer `npx hardhat vars set MNEMONIC` / `INFURA_API_KEY`
// (Hardhat-managed keystore, never a committed .env). Env vars are a fallback.
const MNEMONIC = (() => {
  try {
    return vars.get("MNEMONIC", "");
  } catch {
    return process.env.MNEMONIC || "";
  }
})();
const INFURA_API_KEY = (() => {
  try {
    return vars.get("INFURA_API_KEY", "");
  } catch {
    return process.env.INFURA_API_KEY || "";
  }
})();
const ETHERSCAN_API_KEY = (() => {
  try {
    return vars.get("ETHERSCAN_API_KEY", "");
  } catch {
    return process.env.ETHERSCAN_API_KEY || "";
  }
})();

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.27",
    settings: {
      evmVersion: "cancun", // FHEVM requires Cancun or later
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    sepolia: {
      url: INFURA_API_KEY
        ? `https://sepolia.infura.io/v3/${INFURA_API_KEY}`
        : "https://ethereum-sepolia-rpc.publicnode.com",
      accounts: MNEMONIC ? { mnemonic: MNEMONIC } : [],
      chainId: 11155111,
    },
  },
  etherscan: { apiKey: ETHERSCAN_API_KEY || undefined },
};

export default config;
