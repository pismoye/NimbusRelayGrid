const hre = require("hardhat");

async function main() {
  console.log("Deploying NimbusRelayGrid contract to Sepolia...");

  const NimbusRelayGrid = await hre.ethers.getContractFactory("NimbusRelayGrid");
  const contract = await NimbusRelayGrid.deploy();

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log("NimbusRelayGrid deployed to:", address);
  console.log("\nUpdate VITE_NIMBUS_RELAY_GRID_ADDRESS in frontend/.env with:");
  console.log(`VITE_NIMBUS_RELAY_GRID_ADDRESS=${address}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
