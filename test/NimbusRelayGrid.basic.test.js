const { expect } = require("chai");
const { ethers, fhevm } = require("hardhat");

describe("NimbusRelayGrid - Basic Grid Operations", function () {
  let contract;
  let owner, user1, user2, user3;

  beforeEach(async function () {
    if (!fhevm.isMock) {
      throw new Error("This test must run in FHEVM mock environment");
    }

    await fhevm.initializeCLIApi();
    [owner, user1, user2, user3] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("NimbusRelayGrid");
    const deployed = await Factory.deploy();
    await deployed.waitForDeployment();
    contract = deployed;

    console.log(`✅ NimbusRelayGrid deployed at: ${await contract.getAddress()}`);
  });

  it("should deploy contract successfully", async function () {
    expect(await contract.getAddress()).to.be.properAddress;
    console.log("✅ Contract deployed successfully");
  });

  it("should create a grid with valid parameters", async function () {
    const gridId = "test-grid-001";
    const trackLabel = "Test Sprint Race";
    const entryFee = ethers.parseEther("0.001");
    const duration = 3600; // 1 hour

    const tx = await contract.connect(owner).createReplicaGrid(
      gridId,
      trackLabel,
      entryFee,
      duration
    );
    await tx.wait();

    // Verify grid was created
    const gridIds = await contract.listGridIds();
    expect(gridIds).to.include(gridId);

    const grid = await contract.getGrid(gridId);
    expect(grid.exists).to.equal(true);
    expect(grid.gridId).to.equal(gridId);
    expect(grid.trackLabel).to.equal(trackLabel);
    expect(grid.entryFee).to.equal(entryFee);

    console.log("✅ Grid created successfully");
  });

  it("should prevent duplicate grid IDs", async function () {
    const gridId = "duplicate-test";
    const trackLabel = "Test Race";
    const entryFee = ethers.parseEther("0.001");
    const duration = 3600;

    await contract.connect(owner).createReplicaGrid(
      gridId,
      trackLabel,
      entryFee,
      duration
    );

    // Try to create duplicate
    await expect(
      contract.connect(owner).createReplicaGrid(
        gridId,
        "Another Race",
        entryFee,
        duration
      )
    ).to.be.revertedWith("Grid ID already exists");

    console.log("✅ Duplicate grid ID prevention works");
  });

  it("should list all grid IDs correctly", async function () {
    const grids = [
      { id: "grid-001", label: "Race 1", fee: ethers.parseEther("0.001"), duration: 3600 },
      { id: "grid-002", label: "Race 2", fee: ethers.parseEther("0.002"), duration: 7200 },
      { id: "grid-003", label: "Race 3", fee: ethers.parseEther("0.0015"), duration: 1800 },
    ];

    for (const grid of grids) {
      await contract.connect(owner).createReplicaGrid(
        grid.id,
        grid.label,
        grid.fee,
        grid.duration
      );
    }

    const gridIds = await contract.listGridIds();
    expect(gridIds.length).to.equal(3);
    expect(gridIds).to.include("grid-001");
    expect(gridIds).to.include("grid-002");
    expect(gridIds).to.include("grid-003");

    console.log("✅ All grids listed correctly");
  });

  it("should allow users to enter grid with encrypted weight", async function () {
    const gridId = "entry-test-grid";
    await contract.connect(owner).createReplicaGrid(
      gridId,
      "Entry Test Race",
      ethers.parseEther("0.001"),
      3600
    );

    // Create encrypted weight for lane (0=Blaze, 1=Anchor, 2=Photo)
    const lane = 0; // Blaze
    const weight = 100;

    const encrypted = await fhevm
      .createEncryptedInput(await contract.getAddress(), user1.address)
      .add64(BigInt(weight))
      .encrypt();

    // Enter grid with entry fee
    await contract.connect(user1).enterReplicaGrid(
      gridId,
      lane,
      encrypted.handles[0],
      encrypted.inputProof,
      { value: ethers.parseEther("0.001") }
    );

    const grid = await contract.getGrid(gridId);
    expect(grid.entrants.length).to.equal(1);
    expect(grid.entrants[0]).to.equal(user1.address);
    expect(grid.picks[lane]).to.equal(1); // One entry for Blaze lane

    console.log("✅ User entered grid successfully with encrypted weight");
  });

  it("should prevent double entry from same user", async function () {
    const gridId = "double-entry-test";
    await contract.connect(owner).createReplicaGrid(
      gridId,
      "Double Entry Test",
      ethers.parseEther("0.001"),
      3600
    );

    const encrypted = await fhevm
      .createEncryptedInput(await contract.getAddress(), user1.address)
      .add64(100n)
      .encrypt();

    // First entry
    await contract.connect(user1).enterReplicaGrid(
      gridId,
      0,
      encrypted.handles[0],
      encrypted.inputProof,
      { value: ethers.parseEther("0.001") }
    );

    // Second entry attempt
    await expect(
      contract.connect(user1).enterReplicaGrid(
        gridId,
        1,
        encrypted.handles[0],
        encrypted.inputProof,
        { value: ethers.parseEther("0.001") }
      )
    ).to.be.revertedWith("Already entered");

    console.log("✅ Double entry prevention works");
  });

  it("should require correct entry fee", async function () {
    const gridId = "fee-test-grid";
    const entryFee = ethers.parseEther("0.001");

    await contract.connect(owner).createReplicaGrid(
      gridId,
      "Fee Test Race",
      entryFee,
      3600
    );

    const encrypted = await fhevm
      .createEncryptedInput(await contract.getAddress(), user1.address)
      .add64(100n)
      .encrypt();

    // Insufficient fee
    await expect(
      contract.connect(user1).enterReplicaGrid(
        gridId,
        0,
        encrypted.handles[0],
        encrypted.inputProof,
        { value: ethers.parseEther("0.0005") }
      )
    ).to.be.revertedWith("Incorrect entry fee");

    // Correct fee should work
    await contract.connect(user1).enterReplicaGrid(
      gridId,
      0,
      encrypted.handles[0],
      encrypted.inputProof,
      { value: entryFee }
    );

    console.log("✅ Entry fee validation works");
  });

  it("should prevent entry after lock time", async function () {
    const gridId = "lock-time-test";
    const duration = 60; // 1 minute

    await contract.connect(owner).createReplicaGrid(
      gridId,
      "Lock Time Test",
      ethers.parseEther("0.001"),
      duration
    );

    // Advance time past lock time
    await ethers.provider.send("evm_increaseTime", [duration + 1]);
    await ethers.provider.send("evm_mine", []);

    const encrypted = await fhevm
      .createEncryptedInput(await contract.getAddress(), user1.address)
      .add64(100n)
      .encrypt();

    await expect(
      contract.connect(user1).enterReplicaGrid(
        gridId,
        0,
        encrypted.handles[0],
        encrypted.inputProof,
        { value: ethers.parseEther("0.001") }
      )
    ).to.be.revertedWith("Grid locked");

    console.log("✅ Lock time enforcement works");
  });

  it("should accumulate prize pool from entries", async function () {
    const gridId = "prize-pool-test";
    const entryFee = ethers.parseEther("0.001");

    await contract.connect(owner).createReplicaGrid(
      gridId,
      "Prize Pool Test",
      entryFee,
      3600
    );

    // Three users enter
    const users = [user1, user2, user3];
    for (let i = 0; i < users.length; i++) {
      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), users[i].address)
        .add64(100n)
        .encrypt();

      await contract.connect(users[i]).enterReplicaGrid(
        gridId,
        i % 3, // Different lanes
        encrypted.handles[0],
        encrypted.inputProof,
        { value: entryFee }
      );
    }

    const grid = await contract.getGrid(gridId);
    expect(grid.prizePool).to.equal(entryFee * 3n);

    console.log("✅ Prize pool accumulation works");
  });

  it("should handle multiple grids simultaneously", async function () {
    const grids = [
      { id: "multi-001", label: "Race 1", fee: ethers.parseEther("0.001"), duration: 3600 },
      { id: "multi-002", label: "Race 2", fee: ethers.parseEther("0.002"), duration: 7200 },
    ];

    for (const grid of grids) {
      await contract.connect(owner).createReplicaGrid(
        grid.id,
        grid.label,
        grid.fee,
        grid.duration
      );
    }

    // Users enter different grids
    const encrypted1 = await fhevm
      .createEncryptedInput(await contract.getAddress(), user1.address)
      .add64(100n)
      .encrypt();

    await contract.connect(user1).enterReplicaGrid(
      "multi-001",
      0,
      encrypted1.handles[0],
      encrypted1.inputProof,
      { value: ethers.parseEther("0.001") }
    );

    const encrypted2 = await fhevm
      .createEncryptedInput(await contract.getAddress(), user2.address)
      .add64(200n)
      .encrypt();

    await contract.connect(user2).enterReplicaGrid(
      "multi-002",
      1,
      encrypted2.handles[0],
      encrypted2.inputProof,
      { value: ethers.parseEther("0.002") }
    );

    const grid1 = await contract.getGrid("multi-001");
    const grid2 = await contract.getGrid("multi-002");

    expect(grid1.entrants.length).to.equal(1);
    expect(grid2.entrants.length).to.equal(1);

    console.log("✅ Multiple simultaneous grids work correctly");
  });
});
