# Nimbus Relay Grid

A decentralized, privacy-preserving relay racing prediction platform powered by Zama's Fully Homomorphic Encryption (FHE) technology. Users can privately place bets on racing lanes with encrypted confidence weights, ensuring complete privacy of individual predictions while maintaining transparent and verifiable final results.

## 🎬 Demo Video

https://github.com/user-attachments/assets/test_grid.mp4

> Watch the full demonstration of Nimbus Relay Grid's encrypted racing prediction system in action.

## 🎯 Overview

Nimbus Relay Grid is an innovative prediction grid system where participants bet on one of three racing lanes (Blaze, Anchor, Photo) using encrypted weight values. The platform leverages Zama's fhEVM to enable:

- **Private Predictions**: All user weights remain encrypted on-chain until race settlement
- **Fair Competition**: No one can see others' positions before the lock time
- **Transparent Settlement**: Final results are cryptographically verified and publicly verifiable
- **Decentralized Operation**: No centralized operator needed - anyone can trigger settlement

## 🏗️ Architecture

### Smart Contract Structure

The core contract `NimbusRelayGrid.sol` implements the following architecture:

```
NimbusRelayGrid (inherits ZamaEthereumConfig)
├── Lane Enum: Blaze (0), Anchor (1), Photo (2)
├── Entry Struct: Individual user prediction entry
│   ├── exists: bool
│   ├── lane: uint8
│   └── weight: euint64 (encrypted)
└── ReplicaGrid Struct: Race grid instance
    ├── Grid Metadata
    │   ├── gridId: string
    │   ├── trackLabel: string
    │   ├── entryFee: uint256
    │   └── lockTime: uint256
    ├── Prize & Settlement
    │   ├── prizePool: uint256
    │   ├── winningLane: uint8
    │   └── winnerCount: uint256
    ├── FHE Encrypted Data
    │   ├── laneExposure[3]: euint64[] (encrypted totals)
    │   └── revealedExposure[3]: uint64[] (decrypted totals)
    └── State Management
        ├── cancelled/settled/pushAll: bool
        ├── revealPending/exposuresReady: bool
        └── revealHandles[3]: bytes32[]
```

### Key Components

#### 1. Grid Creation & Entry
- **Grid Initialization**: Anyone can create a racing grid with custom parameters
- **Entry Fee**: Participants pay an entry fee that contributes to the prize pool
- **Lane Selection**: Users choose one of three lanes and submit encrypted weight
- **Lock Mechanism**: No new entries allowed after lock time expires

#### 2. FHE Weight Accumulation
- Each lane maintains an `euint64` encrypted total weight
- Individual weights are added using `FHE.add()` operations
- Privacy is maintained throughout the accumulation phase
- No single participant can view the current standings

#### 3. Decryption & Settlement
- After lock time, anyone can request exposure reveal
- Three-step process:
  1. **Request Reveal**: Makes encrypted totals publicly decryptable
  2. **Public Decrypt**: Off-chain relayer decrypts values using Zama SDK
  3. **Submit Proof**: Decrypted values and proof are submitted on-chain
- Contract verifies signatures and updates revealed exposures
- Settlement determines winning lane (lowest total weight)
- Winners split prize pool proportionally

## 🔐 FHE Operations Deep Dive

### Encryption Flow

```solidity
// 1. User creates encrypted input (off-chain via RelayerSDK)
const encrypted = await fhevm
  .createEncryptedInput(contractAddress, userAddress)
  .add64(weightValue)
  .encrypt();

// 2. Submit encrypted weight to contract
contract.enterReplicaGrid(
  gridId,
  lane,
  encrypted.handles[0],  // Encrypted handle
  encrypted.inputProof   // Zero-knowledge proof
);

// 3. Contract processes encrypted data
euint64 encryptedWeight = FHE.fromExternal(externalWeight, proof);
grid.laneExposure[lane] = FHE.add(grid.laneExposure[lane], encryptedWeight);
```

### Decryption Flow

```solidity
// 1. Request reveal (on-chain)
function requestReplicaExposureReveal(string calldata gridId) {
    // Make each lane's total publicly decryptable
    for (uint8 i = 0; i < 3; i++) {
        FHE.allowThis(grid.laneExposure[i]);
        bytes32 handle = FHE.toBytes32(grid.laneExposure[i]);
        grid.revealHandles[i] = handle;
    }
    // Request decryption from oracle
    FHE.requestDecryption(grid.revealHandles);
}

// 2. Oracle callback with decrypted values
function callback(bytes32[] calldata decryptedValues, bytes calldata proof) {
    // Verify signatures and update revealed values
    FHE.checkSignatures(decryptedValues, proof);
    grid.revealedExposure = decryptedValues;
    grid.exposuresReady = true;
}

// 3. Settle grid using revealed values
function settleReplicaGrid(string calldata gridId) {
    // Find lane with minimum exposure (winner)
    uint8 winningLane = findMinExposureLane(grid.revealedExposure);
    grid.winningLane = winningLane;
    grid.settled = true;
}
```

## 🛠️ Technology Stack

### Blockchain & Smart Contracts
- **Solidity**: v0.8.24
- **Hardhat**: Development environment and testing framework
- **fhEVM**: Zama's Fully Homomorphic Encryption library (@fhevm/solidity)
- **OpenZeppelin**: Security-audited contract utilities
- **Network**: Ethereum Sepolia Testnet

### Frontend
- **React**: v18.3.1 - UI framework
- **TypeScript**: v5.6.2 - Type-safe development
- **Vite**: v7.2.5 with Rolldown - Build tool and dev server
- **Wagmi**: v3.0.1 - React hooks for Ethereum
- **RainbowKit**: v2.2.9 - Wallet connection UI
- **Tailwind CSS**: v3.4.1 - Utility-first styling
- **Lucide React**: v0.469.0 - Icon library

### FHE & Encryption
- **RelayerSDK**: v0.3.0-5 - Zama's client-side FHE library
- **Encryption Type**: euint64 (64-bit encrypted unsigned integers)
- **Decryption Oracle**: Zama's testnet gateway for threshold decryption

### Development Tools
- **ESLint**: Code linting
- **TypeScript ESLint**: TypeScript-specific linting rules
- **Vite Plugin React**: Fast refresh for React development

## 📋 Core Contract Functions

### Grid Management

#### `createReplicaGrid(gridId, trackLabel, entryFee, duration)`
Creates a new racing grid with specified parameters.

**Parameters:**
- `gridId`: Unique identifier for the grid
- `trackLabel`: Descriptive name for the race
- `entryFee`: Required fee to enter (in wei)
- `duration`: Time until lock (in seconds)

**Emits:** `GridCreated(gridId, trackLabel, entryFee, lockTime)`

---

#### `enterReplicaGrid(gridId, lane, externalWeight, proof)`
Enter a grid with encrypted weight prediction.

**Parameters:**
- `gridId`: Target grid identifier
- `lane`: Lane choice (0=Blaze, 1=Anchor, 2=Photo)
- `externalWeight`: Encrypted weight handle from RelayerSDK
- `proof`: Zero-knowledge proof of encrypted input

**Requirements:**
- Must send exact entry fee value
- Grid must not be locked
- User cannot have already entered
- Valid FHE proof required

**Emits:** `EntryPlaced(gridId, entrant, lane)`

---

### Reveal & Settlement

#### `requestReplicaExposureReveal(gridId)`
Initiates the decryption process for lane totals.

**Flow:**
1. Marks each lane's encrypted total as publicly decryptable
2. Converts euint64 values to bytes32 handles
3. Requests threshold decryption from Zama oracle

**Requirements:**
- Grid must be past lock time
- Reveal not already pending

**Emits:** `ExposureRevealRequested(gridId, handles[3])`

---

#### `submitReplicaExposureReveal(gridId, abiEncodedTotals, proof)`
Submits decrypted exposure values with cryptographic proof.

**Parameters:**
- `gridId`: Target grid
- `abiEncodedTotals`: ABI-encoded array of decrypted uint64[3] values
- `proof`: Signature proof from oracle

**Process:**
1. Verifies oracle signatures using `FHE.checkSignatures()`
2. Decodes and stores revealed exposure values
3. Sets `exposuresReady` flag

**Emits:** `ExposureRevealed(gridId, revealedExposure[3])`

---

#### `settleReplicaGrid(gridId)`
Determines winner and finalizes grid settlement.

**Algorithm:**
1. Finds lane with **minimum** total exposure (winner)
2. Counts number of winners on that lane
3. Marks grid as settled

**Special Cases:**
- If grid is 48+ hours past lock without reveal → sets `pushAll` (refund mode)
- If no entries on winning lane → sets `cancelled`

**Emits:** `GridSettled(gridId, winningLane, winnerCount)`

---

### Prize Claims

#### `claimReplicaPrize(gridId)`
Winners claim their share of the prize pool.

**Calculation:**
```
winnerShare = prizePool / winnerCount
```

**Requirements:**
- Grid must be settled
- Caller must be on winning lane
- Prize not already claimed

**Emits:** `PrizeClaimed(gridId, winner, amount)`

---

#### `claimReplicaRefund(gridId)`
Claim refund for cancelled or refund-mode grids.

**Conditions for Refund:**
- Grid is cancelled (no winners)
- Grid is in `pushAll` mode (settlement timeout)

**Amount:** Original entry fee returned

**Emits:** `RefundClaimed(gridId, entrant, amount)`

---

### View Functions

#### `listGridIds() → string[]`
Returns array of all grid IDs ever created.

#### `getGrid(gridId) → ReplicaGrid`
Returns complete grid data structure including:
- Metadata (gridId, trackLabel, fees, times)
- Prize pool and settlement status
- Lane statistics (picks, exposures)
- Entrant list

#### `getEntry(gridId, entrant) → Entry`
Returns specific user's entry data:
- Lane choice
- Encrypted weight (euint64)

## 🚀 Quick Start

### Prerequisites

```bash
node >= 18.0.0
npm >= 9.0.0
```

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/NimbusRelayGrid.git
cd NimbusRelayGrid
```

2. **Install contract dependencies**
```bash
npm install
```

3. **Install frontend dependencies**
```bash
cd frontend
npm install
```

### Configuration

1. **Create `.env` file in root directory**
```env
PRIVATE_KEY=your_wallet_private_key
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
```

2. **Create `frontend/.env`**
```env
VITE_NIMBUS_RELAY_GRID_ADDRESS=deployed_contract_address
```

### Deployment

1. **Compile contracts**
```bash
npx hardhat compile
```

2. **Run tests**
```bash
npx hardhat test
```

3. **Deploy to Sepolia**
```bash
STAKE_TOKEN=0x7ABDC2FF0966359e327Ef8f749fBB659eE2ba59C \
npx hardhat run scripts/deploy.js --network sepolia
```

4. **Seed test grids** (optional)
```bash
NIMBUS_RELAY_GRID_ADDRESS=<deployed_address> \
node scripts/seed-grids.js
```

### Development

1. **Start frontend dev server**
```bash
cd frontend
npm run dev
```

2. **Access application**
```
http://localhost:5173
```

## 🧪 Testing

The project includes comprehensive unit tests covering:

### Basic Operations (`NimbusRelayGrid.basic.test.js`)
- ✅ Contract deployment
- ✅ Grid creation and validation
- ✅ Duplicate ID prevention
- ✅ User entry with encrypted weights
- ✅ Double entry prevention
- ✅ Entry fee validation
- ✅ Lock time enforcement
- ✅ Prize pool accumulation
- ✅ Multi-grid management

### FHE Operations (`NimbusRelayGrid.fhe.test.js`)
- ✅ Encrypted weight accumulation
- ✅ Exposure reveal workflow
- ✅ Oracle decryption integration
- ✅ Grid settlement logic
- ✅ Prize distribution
- ✅ Refund claims
- ✅ Edge cases (zero/max values)
- ✅ Access control

**Run all tests:**
```bash
npx hardhat test
```

**Run specific test file:**
```bash
npx hardhat test test/NimbusRelayGrid.basic.test.js
```

## 📊 Contract Events

### GridCreated
```solidity
event GridCreated(
    string indexed gridId,
    string trackLabel,
    uint256 entryFee,
    uint256 lockTime
);
```

### EntryPlaced
```solidity
event EntryPlaced(
    string indexed gridId,
    address indexed entrant,
    uint8 lane
);
```

### ExposureRevealRequested
```solidity
event ExposureRevealRequested(
    string indexed gridId,
    bytes32[3] handles
);
```

### ExposureRevealed
```solidity
event ExposureRevealed(
    string indexed gridId,
    uint64[3] revealedExposure
);
```

### GridSettled
```solidity
event GridSettled(
    string indexed gridId,
    uint8 winningLane,
    uint256 winnerCount
);
```

### PrizeClaimed
```solidity
event PrizeClaimed(
    string indexed gridId,
    address indexed winner,
    uint256 amount
);
```

### RefundClaimed
```solidity
event RefundClaimed(
    string indexed gridId,
    address indexed entrant,
    uint256 amount
);
```

## 🔒 Security Considerations

### FHE Security Guarantees
- **Computation Privacy**: All computations on encrypted data preserve confidentiality
- **Input Privacy**: Individual weights remain encrypted until explicit reveal
- **Verifiable Decryption**: Oracle-based threshold decryption with signature verification
- **Front-running Resistance**: Encrypted values prevent MEV exploitation

### Contract Security
- **Reentrancy Protection**: Uses Checks-Effects-Interactions pattern
- **Access Control**: Function-level restrictions on critical operations
- **State Validation**: Comprehensive require checks before state changes
- **Overflow Protection**: Solidity 0.8.24 built-in overflow checks

### Recommendations
- Always verify contract address before interacting
- Use established wallet providers (MetaMask, Rainbow, etc.)
- Test with small amounts on testnet first
- Verify transaction details before signing

## 📱 Frontend Integration

### Connecting Wallet
```typescript
import { ConnectButton } from '@rainbow-me/rainbowkit';

function App() {
  return <ConnectButton />;
}
```

### Encrypting Weight
```typescript
import { useEncryptedWeight } from './hooks/useEncryptedWeight';

function PlaceBet() {
  const { encryptWeight, isReady } = useEncryptedWeight();

  const handleBet = async (lane: number, weight: number) => {
    if (!isReady) return;

    const { handle, proof } = await encryptWeight(weight);

    // Submit to contract
    await contract.enterReplicaGrid(
      gridId,
      lane,
      handle,
      proof,
      { value: entryFee }
    );
  };
}
```

### Reading Grids
```typescript
import { useGrids } from './hooks/useGrids';

function GridList() {
  const { gridIds, isLoading } = useGridIds();
  const { grid } = useGrid(gridIds[0]);

  return (
    <div>
      {grid && (
        <div>
          <h2>{grid.trackLabel}</h2>
          <p>Prize Pool: {formatEther(grid.prizePool)} ETH</p>
          <p>Entrants: {grid.entrants.length}</p>
        </div>
      )}
    </div>
  );
}
```

## 🌐 Live Deployment

- **Contract Address**: `0x0Add3F4B4c95506eFfc49AdB2Fd0707f3fE48c7f`
- **Network**: Ethereum Sepolia Testnet
- **Frontend**: [https://nimbusrelaygrid-a8df1kyfe-songsus-projects.vercel.app](https://nimbusrelaygrid-a8df1kyfe-songsus-projects.vercel.app)
- **Block Explorer**: [View on Etherscan](https://sepolia.etherscan.io/address/0x0Add3F4B4c95506eFfc49AdB2Fd0707f3fE48c7f)

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Zama**: For the groundbreaking FHE technology and fhEVM library
- **Ethereum Foundation**: For the Sepolia testnet infrastructure
- **Hardhat Team**: For the excellent development framework
- **Wagmi & RainbowKit**: For seamless Web3 React integration

## 📞 Support

For questions, issues, or feature requests:

- Open an issue on [GitHub Issues](https://github.com/yourusername/NimbusRelayGrid/issues)
- Join our community on [Discord](https://discord.gg/yourdiscord)
- Follow us on [Twitter](https://twitter.com/yourhandle)

---

**Built with ❤️ using Zama's FHE technology**
