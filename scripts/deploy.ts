import * as hre from "hardhat";

// Deploys ConfidentialRummy. Sepolia: `npx hardhat run scripts/deploy.ts --network sepolia`
// Needs MNEMONIC + INFURA_API_KEY via `npx hardhat vars set ...` (see DEPLOY.md).
async function main() {
  const factory = await hre.ethers.getContractFactory("ConfidentialRummy");
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log("ConfidentialRummy deployed to:", address);
  console.log("Network:", hre.network.name, "chainId:", (await hre.ethers.provider.getNetwork()).chainId);
  console.log("Verify: npx hardhat verify --network sepolia", address);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
