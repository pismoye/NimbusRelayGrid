// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

/**
 * @title Nimbus Relay Grid
 * @notice Encrypted relay racing prediction grid where users privately bet on lanes with encrypted weights.
 *         Each grid has 3 lanes (Blaze, Anchor, Photo). Users enter with encrypted confidence weights.
 *         After lock time, exposures are revealed and the lane with highest total weight wins.
 */
contract NimbusRelayGrid is ZamaEthereumConfig {
    enum Lane {
        Blaze,    // Lane 0
        Anchor,   // Lane 1
        Photo     // Lane 2
    }

    struct Entry {
        bool exists;
        uint8 lane;
        euint64 weight;
    }

    struct ReplicaGrid {
        bool exists;
        string gridId;
        string trackLabel;
        uint256 entryFee;
        uint256 lockTime;
        uint256 prizePool;
        bool cancelled;
        bool settled;
        bool pushAll;
        bool revealPending;
        bool exposuresReady;
        uint8 winningLane;
        uint256 winnerCount;
        euint64[3] laneExposure;
        uint64[3] revealedExposure;
        uint256[3] picks;
        bytes32[3] revealHandles;
        address[] entrants;
    }

    mapping(string => ReplicaGrid) private grids;
    mapping(string => mapping(address => Entry)) private entries;
    string[] private gridIds;

    uint256 public constant MIN_DURATION = 5 minutes;
    uint256 public constant MAX_DURATION = 30 days;

    event GridCreated(string indexed gridId, string trackLabel, uint256 entryFee, uint256 lockTime);
    event EntrySubmitted(string indexed gridId, address indexed user, uint8 lane);
    event ExposureRevealRequested(string indexed gridId, bytes32[] handles);
    event ExposureRevealed(string indexed gridId, uint64 blaze, uint64 anchor, uint64 photo);
    event GridSettled(string indexed gridId, uint8 winningLane, uint256 winnerCount, bool pushAll);
    event GridCancelled(string indexed gridId);
    event PrizeClaimed(string indexed gridId, address indexed user, uint256 amount);
    event RefundClaimed(string indexed gridId, address indexed user, uint256 amount);

    error GridExists();
    error GridMissing();
    error InvalidDuration();
    error InvalidLane();
    error AlreadyEntered();
    error EntryMissing();
    error Locked();
    error NotLocked();
    error RevealInProgress();
    error RevealNotPending();
    error ExposureNotReady();
    error NotSettled();
    error AlreadySettled();
    error AlreadyClaimed();
    error NotWinner();
    error NotParticipant();
    error InvalidEntryFee();

    /** ---------------- Grid Management ---------------- */

    function createReplicaGrid(
        string calldata gridId,
        string calldata trackLabel,
        uint256 entryFee,
        uint256 duration
    ) external {
        if (grids[gridId].exists) revert GridExists();
        if (duration < MIN_DURATION || duration > MAX_DURATION) revert InvalidDuration();
        if (entryFee == 0) revert InvalidEntryFee();

        ReplicaGrid storage grid = grids[gridId];
        grid.exists = true;
        grid.gridId = gridId;
        grid.trackLabel = trackLabel;
        grid.entryFee = entryFee;
        grid.lockTime = block.timestamp + duration;

        for (uint8 i = 0; i < 3; i++) {
            grid.laneExposure[i] = FHE.asEuint64(0);
            FHE.allowThis(grid.laneExposure[i]);
        }

        gridIds.push(gridId);
        emit GridCreated(gridId, trackLabel, entryFee, grid.lockTime);
    }

    /** ---------------- Entry Management ---------------- */

    function enterReplicaGrid(
        string calldata gridId,
        uint8 lane,
        externalEuint64 encryptedWeight,
        bytes calldata proof
    ) external payable {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (block.timestamp >= grid.lockTime) revert Locked();
        if (lane > uint8(Lane.Photo)) revert InvalidLane();
        if (msg.value != grid.entryFee) revert InvalidEntryFee();

        Entry storage entry = entries[gridId][msg.sender];
        if (entry.exists) revert AlreadyEntered();

        euint64 weight = FHE.fromExternal(encryptedWeight, proof);
        _applyLane(grid, weight, lane, true);

        entry.exists = true;
        entry.lane = lane;
        entry.weight = weight;
        grid.entrants.push(msg.sender);
        grid.prizePool += msg.value;

        emit EntrySubmitted(gridId, msg.sender, lane);
    }

    /** ---------------- Exposure Reveal ---------------- */

    function requestReplicaExposureReveal(string calldata gridId) external {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (block.timestamp < grid.lockTime) revert NotLocked();
        if (grid.revealPending || grid.exposuresReady) revert RevealInProgress();

        bytes32[] memory handles = new bytes32[](3);
        for (uint8 i = 0; i < 3; i++) {
            euint64 decryptable = FHE.makePubliclyDecryptable(grid.laneExposure[i]);
            grid.laneExposure[i] = decryptable;
            bytes32 handle = FHE.toBytes32(decryptable);
            grid.revealHandles[i] = handle;
            handles[i] = handle;
        }

        grid.revealPending = true;
        grid.exposuresReady = false;

        emit ExposureRevealRequested(gridId, handles);
    }

    function submitReplicaExposureReveal(
        string calldata gridId,
        bytes calldata abiEncodedTotals,
        bytes calldata decryptionProof
    ) external {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (!grid.revealPending) revert RevealNotPending();

        bytes32[] memory handles = new bytes32[](3);
        for (uint8 i = 0; i < 3; i++) {
            handles[i] = grid.revealHandles[i];
        }

        FHE.checkSignatures(handles, abiEncodedTotals, decryptionProof);
        uint64[] memory totals = abi.decode(abiEncodedTotals, (uint64[]));
        require(totals.length == 3, "exposure length mismatch");

        grid.revealedExposure[uint8(Lane.Blaze)] = totals[0];
        grid.revealedExposure[uint8(Lane.Anchor)] = totals[1];
        grid.revealedExposure[uint8(Lane.Photo)] = totals[2];

        grid.revealPending = false;
        grid.exposuresReady = true;
        for (uint8 i = 0; i < 3; i++) {
            grid.revealHandles[i] = bytes32(0);
        }

        emit ExposureRevealed(gridId, totals[0], totals[1], totals[2]);
    }

    /** ---------------- Settlement ---------------- */

    function settleReplicaGrid(string calldata gridId) external {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (!grid.exposuresReady) revert ExposureNotReady();
        if (grid.settled) revert AlreadySettled();

        uint64 maxExposure = 0;
        uint8 winningLane = 0;
        uint256 tieCount = 0;

        // Find max exposure
        for (uint8 i = 0; i < 3; i++) {
            if (grid.revealedExposure[i] > maxExposure) {
                maxExposure = grid.revealedExposure[i];
                winningLane = i;
                tieCount = 1;
            } else if (grid.revealedExposure[i] == maxExposure) {
                tieCount++;
            }
        }

        // Check for tie (push) or no entries
        if (tieCount > 1 || maxExposure == 0) {
            grid.pushAll = true;
            grid.winnerCount = grid.entrants.length;
        } else {
            grid.winningLane = winningLane;
            grid.winnerCount = grid.picks[winningLane];
        }

        grid.settled = true;

        emit GridSettled(gridId, winningLane, grid.winnerCount, grid.pushAll);
    }

    /** ---------------- Claims ---------------- */

    function claimReplicaPrize(string calldata gridId) external {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (!grid.settled) revert NotSettled();
        if (grid.pushAll || grid.cancelled) revert NotWinner();

        Entry storage entry = entries[gridId][msg.sender];
        if (!entry.exists) revert NotParticipant();
        if (entry.lane != grid.winningLane) revert NotWinner();

        uint256 share = grid.prizePool / grid.winnerCount;

        // Mark as claimed by deleting entry
        delete entries[gridId][msg.sender];

        payable(msg.sender).transfer(share);

        emit PrizeClaimed(gridId, msg.sender, share);
    }

    function claimReplicaRefund(string calldata gridId) external {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();
        if (!grid.settled) revert NotSettled();
        if (!grid.pushAll && !grid.cancelled) revert NotParticipant();

        Entry storage entry = entries[gridId][msg.sender];
        if (!entry.exists) revert NotParticipant();

        uint256 refund = grid.entryFee;

        // Mark as claimed by deleting entry
        delete entries[gridId][msg.sender];

        payable(msg.sender).transfer(refund);

        emit RefundClaimed(gridId, msg.sender, refund);
    }

    /** ---------------- Views ---------------- */

    function listGridIds() external view returns (string[] memory) {
        return gridIds;
    }

    function getGrid(string calldata gridId)
        external
        view
        returns (
            bool exists,
            string memory _gridId,
            string memory trackLabel,
            address creator,
            uint256 entryFee,
            uint256 lockTime,
            uint256 prizePool,
            bool cancelled,
            bool settled,
            bool pushAll,
            bool revealPending,
            bool exposuresReady,
            uint8 winningLane,
            uint256 winnerCount,
            uint64[3] memory revealedExposure,
            uint256[3] memory picks,
            address[] memory entrants,
            bytes32[3] memory revealHandles
        )
    {
        ReplicaGrid storage grid = grids[gridId];
        if (!grid.exists) revert GridMissing();

        return (
            grid.exists,
            grid.gridId,
            grid.trackLabel,
            address(0), // creator not stored
            grid.entryFee,
            grid.lockTime,
            grid.prizePool,
            grid.cancelled,
            grid.settled,
            grid.pushAll,
            grid.revealPending,
            grid.exposuresReady,
            grid.winningLane,
            grid.winnerCount,
            grid.revealedExposure,
            grid.picks,
            grid.entrants,
            grid.revealHandles
        );
    }

    function getEntry(string calldata gridId, address user)
        external
        view
        returns (bool exists, uint8 lane)
    {
        Entry storage entry = entries[gridId][user];
        return (entry.exists, entry.lane);
    }

    /** ---------------- Internal ---------------- */

    function _applyLane(
        ReplicaGrid storage grid,
        euint64 weight,
        uint8 lane,
        bool add
    ) internal {
        if (lane > uint8(Lane.Photo)) revert InvalidLane();

        euint64 current = grid.laneExposure[lane];
        grid.laneExposure[lane] = add ? FHE.add(current, weight) : FHE.sub(current, weight);
        FHE.allowThis(grid.laneExposure[lane]);
        if (add) {
            grid.picks[lane] += 1;
        } else {
            grid.picks[lane] -= 1;
        }
    }
}
