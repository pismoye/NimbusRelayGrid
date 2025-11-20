/**
 * Seed NimbusRelayGrid with demo racing grids.
 */

const hre = require("hardhat");

async function main() {
  const contractAddress = process.env.NIMBUS_RELAY_GRID_ADDRESS;
  if (!contractAddress) {
    console.error("Missing NIMBUS_RELAY_GRID_ADDRESS env var.");
    process.exit(1);
  }

  console.log("🌱 Seeding NimbusRelayGrid demo grids...");
  console.log("Contract address:", contractAddress);

  const contract = await hre.ethers.getContractAt("NimbusRelayGrid", contractAddress);

  const grids = [
    {
      gridId: "sprint-relay-001",
      trackLabel: "Neon Sprint Championship",
      entryFee: hre.ethers.parseEther("0.001"),
      duration: 24 * 60 * 60, // 24 hours
    },
    {
      gridId: "anchor-dash-002",
      trackLabel: "Cyber Anchor Dash",
      entryFee: hre.ethers.parseEther("0.002"),
      duration: 12 * 60 * 60, // 12 hours
    },
    {
      gridId: "photo-finish-003",
      trackLabel: "Photo Finish Masters",
      entryFee: hre.ethers.parseEther("0.0015"),
      duration: 6 * 60 * 60, // 6 hours
    },
    {
      gridId: "blaze-relay-004",
      trackLabel: "Blaze Relay Classic",
      entryFee: hre.ethers.parseEther("0.0025"),
      duration: 48 * 60 * 60, // 48 hours
    },
    {
      gridId: "nimbus-grand-prix-005",
      trackLabel: "Nimbus Grand Prix",
      entryFee: hre.ethers.parseEther("0.005"),
      duration: 3 * 24 * 60 * 60, // 3 days
    },
  ];

  console.log("\n🏁 Creating racing grids...");
  for (const grid of grids) {
    try {
      const tx = await contract.createReplicaGrid(
        grid.gridId,
        grid.trackLabel,
        grid.entryFee,
        grid.duration
      );
      console.log(`Transaction hash: ${tx.hash}`);
      await tx.wait();
      console.log(`✓ Grid ${grid.gridId} created`);
    } catch (error) {
      if (error.message.includes("GridExists")) {
        console.log(`⚠ Grid ${grid.gridId} already exists, skipping...`);
      } else {
        console.error(`✗ Failed to create grid ${grid.gridId}:`, error.message);
      }
    }
  }

  console.log("\n📊 Grid Summary:");
  const ids = await contract.listGridIds();
  for (const gridId of ids) {
    try {
      const grid = await contract.getGrid(gridId);
      const now = Math.floor(Date.now() / 1000);
      const timeLeft = Number(grid.lockTime) - now;
      const status = grid.settled
        ? "🏆 Settled"
        : grid.exposuresReady
        ? "📊 Exposures Ready"
        : grid.revealPending
        ? "🔄 Reveal Pending"
        : timeLeft > 0
        ? `⏳ Locks in ${Math.max(0, Math.floor(timeLeft / 3600))}h`
        : "🔒 Locked - Awaiting reveal";

      console.log(`\n  ${gridId}:`);
      console.log(`    Track: ${grid.trackLabel}`);
      console.log(`    Entry Fee: ${hre.ethers.formatEther(grid.entryFee)} ETH`);
      console.log(`    Prize Pool: ${hre.ethers.formatEther(grid.prizePool)} ETH`);
      console.log(`    Status: ${status}`);
      console.log(`    Entrants: ${grid.entrants.length}`);
      console.log(`    Lane picks: Blaze=${grid.picks[0]}, Anchor=${grid.picks[1]}, Photo=${grid.picks[2]}`);
    } catch (error) {
      console.log(`  ❌ Error reading ${gridId}:`, error.message);
    }
  }

  console.log("\n=== Seed Complete ===");
  console.log("Check your frontend to see the racing grids!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
