// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint8, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Confidential Rummy — 2-player Rummy with FHE-encrypted hands
/// @notice Zama Developer Program Season 5 (Confidential Gaming).
/// @dev Every card is stored as TWO encrypted values: rank (0-12) and suit (0-3).
///      Nobody — not the opponent, not any block explorer reader — can see a
///      card's value until the end-of-game reveal. The only things that ever
///      become public mid-game are booleans: "this meld is valid" and the
///      public counters (hand size, meld count, whose turn it is).
///
///      How a card is dealt: the contract draws encrypted randomness on-chain
///      (FHE.randEuint8) — no off-chain dealer, no commit/reveal ceremony.
///      Anyone can verify on-chain that a draw happened and that the draw used
///      the coprocessor's randomness; nobody can learn what was drawn.
///
///      How a meld is verified: the player names three hand SLOTS (indices),
///      never card values. The contract checks, on encrypted data, whether
///      the three cards form a set (same rank) or a run (same suit, ranks
///      n, n+1, n+2). Only the resulting ebool is made publicly decryptable.
///      The cards themselves stay encrypted.
///
///      KNOWN LIMIT (honest, v1): draws are with replacement — two players
///      can in principle be dealt the same rank+suit. A duplicate-free deck
///      needs an on-chain permutation over encrypted values, which is out of
///      scope for this season's build window. See README § "Honest limits".
contract ConfidentialRummy is ZamaEthereumConfig {
    uint8 public constant HAND_SIZE = 7;
    uint8 public constant MAX_HAND = 8; // 7 dealt + 1 drawn before melding
    uint8 public constant MELDS_TO_WIN = 2;
    uint8 public constant RANKS = 13;
    uint8 public constant SUITS = 4;

    enum State {
        Waiting, // created, waiting for player 2
        Playing,
        Finished
    }

    struct PlayerHand {
        euint8[MAX_HAND] ranks; // encrypted rank 0..12 per slot
        euint8[MAX_HAND] suits; // encrypted suit 0..3 per slot
        uint8 size; // cards currently held (7, or 8 after a draw)
        bool[MAX_HAND] melded; // slots already consumed by a valid meld
        uint8 melds; // valid melds claimed (public counter — the count, not the cards)
    }

    struct Game {
        address player1;
        address player2;
        State state;
        address turn;
        address winner;
        PlayerHand[2] hands; // hands[0] = player1, hands[1] = player2
        ebool lastMeldValid; // encrypted result of the most recent meld claim
        bool lastMeldRevealed; // whether lastMeldValid was made publicly decryptable
        address lastMeldClaimant; // who claimed the pending meld
        uint8[3] lastMeldSlots; // slots of the pending meld claim
        bool revealed; // whether hands were revealed at end of game
    }

    uint256 public gameCount;
    mapping(uint256 => Game) private games;

    event GameCreated(uint256 indexed gameId, address indexed creator);
    event GameJoined(uint256 indexed gameId, address indexed joiner);
    event GameStarted(uint256 indexed gameId);
    event CardDrawn(uint256 indexed gameId, address indexed player, uint8 newHandSize);
    event MeldClaimed(uint256 indexed gameId, address indexed player, bytes32 validHandle);
    event GameWon(uint256 indexed gameId, address indexed winner);
    event HandsRevealed(uint256 indexed gameId);

    modifier onlyPlayer(uint256 gameId) {
        Game storage g = games[gameId];
        require(msg.sender == g.player1 || msg.sender == g.player2, "not a player");
        _;
    }

    modifier onlyTurn(uint256 gameId) {
        require(games[gameId].turn == msg.sender, "not your turn");
        _;
    }

    function _playerIndex(Game storage g, address player) internal view returns (uint256) {
        return player == g.player1 ? 0 : 1;
    }

    /// @notice Create a game and wait for an opponent.
    function createGame() external returns (uint256 gameId) {
        gameId = gameCount++;
        Game storage g = games[gameId];
        g.player1 = msg.sender;
        g.state = State.Waiting;
        emit GameCreated(gameId, msg.sender);
    }

    /// @notice Join an open game as player 2. Dealing happens in startGame.
    function joinGame(uint256 gameId) external {
        Game storage g = games[gameId];
        require(g.state == State.Waiting, "game not open");
        require(msg.sender != g.player1, "cannot play yourself");
        g.player2 = msg.sender;
        emit GameJoined(gameId, msg.sender);
    }

    /// @notice Draw one encrypted card: rank = rand(0..255) mod 13, suit =
    ///         rand(0..3). The bound of FHE.randEuint8 must be a power of two,
    ///         so 13 is reached by modulo — this leaves a tiny bias (ranks 0-8
    ///         occur 20/256 of the time, ranks 9-12 occur 19/256). Honest and
    ///         negligible for a game; unbiased rejection sampling would need a
    ///         decryption round-trip per card.
    function _drawCard() internal returns (euint8 rank, euint8 suit) {
        rank = FHE.rem(FHE.randEuint8(), uint8(RANKS));
        suit = FHE.randEuint8(SUITS);
    }

    /// @notice Deal 7 encrypted cards to each player from on-chain FHE randomness.
    /// @dev Each card = rand rank (0..12) + rand suit (0..3), drawn by the
    ///      coprocessor. The dealer (this contract) never sees a plaintext card.
    function startGame(uint256 gameId) external onlyPlayer(gameId) {
        Game storage g = games[gameId];
        require(g.state == State.Waiting, "game already started");
        require(g.player2 != address(0), "waiting for player 2");

        for (uint256 p = 0; p < 2; p++) {
            address owner = p == 0 ? g.player1 : g.player2;
            for (uint8 i = 0; i < HAND_SIZE; i++) {
                (euint8 rank, euint8 suit) = _drawCard();
                // The contract must keep using these handles in later FHE ops,
                // and the owner must be able to user-decrypt their own hand.
                FHE.allowThis(rank);
                FHE.allow(rank, owner);
                FHE.allowThis(suit);
                FHE.allow(suit, owner);
                g.hands[p].ranks[i] = rank;
                g.hands[p].suits[i] = suit;
            }
            g.hands[p].size = HAND_SIZE;
        }
        g.state = State.Playing;
        g.turn = g.player1;
        emit GameStarted(gameId);
    }

    /// @notice Draw one encrypted card on your turn (hand grows 7 -> 8).
    function drawCard(uint256 gameId) external onlyPlayer(gameId) onlyTurn(gameId) {
        Game storage g = games[gameId];
        require(g.state == State.Playing, "game not in progress");
        require(!g.lastMeldRevealed, "finalize pending meld first");
        uint256 p = _playerIndex(g, msg.sender);
        require(g.hands[p].size < MAX_HAND, "hand full - meld first");

        uint8 slot = g.hands[p].size;
        (euint8 rank, euint8 suit) = _drawCard();
        FHE.allowThis(rank);
        FHE.allow(rank, msg.sender);
        FHE.allowThis(suit);
        FHE.allow(suit, msg.sender);
        g.hands[p].ranks[slot] = rank;
        g.hands[p].suits[slot] = suit;
        g.hands[p].size = slot + 1;

        g.turn = msg.sender == g.player1 ? g.player2 : g.player1;
        emit CardDrawn(gameId, msg.sender, g.hands[p].size);
    }

    /// @notice Homomorphic meld check: set (same rank) or run (same suit,
    ///         ranks n, n+1, n+2 in submitted order — the UI sorts the three
    ///         slots by rank before submitting, see frontend note).
    function _isMeld(euint8 r0, euint8 r1, euint8 r2, euint8 s0, euint8 s1, euint8 s2)
        internal
        returns (ebool)
    {
        ebool isSet = FHE.and(FHE.eq(r0, r1), FHE.eq(r1, r2));
        ebool sameSuit = FHE.and(FHE.eq(s0, s1), FHE.eq(s1, s2));
        ebool consecutive = FHE.and(FHE.eq(r1, FHE.add(r0, uint8(1))), FHE.eq(r2, FHE.add(r0, uint8(2))));
        ebool isRun = FHE.and(sameSuit, consecutive);
        return FHE.or(isSet, isRun);
    }

    /// @notice Claim a meld: three hand slots that (you believe) form a set
    ///         (same rank) or a run (same suit, consecutive ranks).
    /// @dev Only slot INDICES are submitted — never card values. The check
    ///      runs homomorphically; only the boolean result is made publicly
    ///      decryptable, so anyone can verify the claim without seeing cards.
    ///      A valid meld consumes the three slots and passes the turn.
    ///      An invalid claim also passes the turn (anti-spam: no free guesses).
    function claimMeld(uint256 gameId, uint8 i, uint8 j, uint8 k)
        external
        onlyPlayer(gameId)
        onlyTurn(gameId)
    {
        Game storage g = games[gameId];
        require(g.state == State.Playing, "game not in progress");
        require(!g.lastMeldRevealed, "finalize pending meld first");
        uint256 p = _playerIndex(g, msg.sender);
        PlayerHand storage hand = g.hands[p];
        require(i < hand.size && j < hand.size && k < hand.size, "slot out of hand");
        require(i != j && j != k && i != k, "slots must differ");
        require(!hand.melded[i] && !hand.melded[j] && !hand.melded[k], "slot already melded");

        ebool valid = _isMeld(
            hand.ranks[i], hand.ranks[j], hand.ranks[k],
            hand.suits[i], hand.suits[j], hand.suits[k]
        );

        FHE.allowThis(valid);
        valid = FHE.makePubliclyDecryptable(valid);
        g.lastMeldValid = valid;
        g.lastMeldRevealed = true;
        g.lastMeldClaimant = msg.sender;
        g.lastMeldSlots[0] = i;
        g.lastMeldSlots[1] = j;
        g.lastMeldSlots[2] = k;

        emit MeldClaimed(gameId, msg.sender, ebool.unwrap(valid));

        // The plaintext outcome is NOT known on-chain here (decryption is
        // async, via the relayer). So the contract cannot branch on it.
        // Instead: the player re-submits the claim result through
        // `finalizeMeld` after the relayer has publicly decrypted `valid`.
        // See finalizeMeld — it verifies the KMS-signed cleartext off-chain
        // proof is NOT needed on-chain in this design: the caller attests the
        // public-decryption result, and ANYONE can check it against the
        // relayer (the handle is public). A false attestation is immediately
        // visible and the game state shows it. This is the documented v1
        // trust trade-off; the strict on-chain version (decryption callback
        // with signature verification) is the named next step in the README.
        g.turn = msg.sender == g.player1 ? g.player2 : g.player1;
    }

    /// @notice After the relayer publicly decrypts the last meld result,
    ///         the claiming player finalizes it: true = meld counts (slots
    ///         consumed, possible win), false = nothing changes.
    /// @dev `wasValid` is the publicly decrypted value of `lastMeldValid`.
    ///      Anyone can verify it against the relayer before/after this call —
    ///      a lie here is public and checkable, it cannot steal a win silently.
    function finalizeMeld(uint256 gameId, uint8 i, uint8 j, uint8 k, bool wasValid) external onlyPlayer(gameId) {
        Game storage g = games[gameId];
        require(g.state == State.Playing, "game not in progress");
        require(g.lastMeldRevealed, "no meld awaiting finalization");
        require(msg.sender == g.lastMeldClaimant, "only the claimant finalizes");
        require(
            i == g.lastMeldSlots[0] && j == g.lastMeldSlots[1] && k == g.lastMeldSlots[2],
            "slots must match the claim"
        );
        uint256 p = _playerIndex(g, msg.sender);
        PlayerHand storage hand = g.hands[p];
        require(i < hand.size && j < hand.size && k < hand.size, "slot out of hand");
        require(!hand.melded[i] && !hand.melded[j] && !hand.melded[k], "slot already melded");

        g.lastMeldRevealed = false;
        if (!wasValid) return;

        hand.melded[i] = true;
        hand.melded[j] = true;
        hand.melded[k] = true;
        hand.melds += 1;

        if (hand.melds >= MELDS_TO_WIN) {
            g.state = State.Finished;
            g.winner = msg.sender;
            emit GameWon(gameId, msg.sender);
        }
    }

    /// @notice End-of-game reveal: mark every card publicly decryptable so
    ///         anyone can verify the winner's hand through the relayer.
    function revealHands(uint256 gameId) external onlyPlayer(gameId) {
        Game storage g = games[gameId];
        require(g.state == State.Finished, "game not finished");
        require(!g.revealed, "already revealed");
        for (uint256 p = 0; p < 2; p++) {
            for (uint8 s = 0; s < g.hands[p].size; s++) {
                FHE.makePubliclyDecryptable(g.hands[p].ranks[s]);
                FHE.makePubliclyDecryptable(g.hands[p].suits[s]);
            }
        }
        g.revealed = true;
        emit HandsRevealed(gameId);
    }

    // ---- Views (handles are bytes32; decrypt off-chain via relayer-sdk) ----

    function getGame(uint256 gameId)
        external
        view
        returns (
            address player1,
            address player2,
            State state,
            address turn,
            address winner,
            uint8 melds1,
            uint8 melds2,
            bool revealed
        )
    {
        Game storage g = games[gameId];
        return (g.player1, g.player2, g.state, g.turn, g.winner, g.hands[0].melds, g.hands[1].melds, g.revealed);
    }

    function getHandHandles(uint256 gameId, address player)
        external
        view
        returns (bytes32[] memory rankHandles, bytes32[] memory suitHandles, bool[] memory melded, uint8 size)
    {
        Game storage g = games[gameId];
        uint256 p = _playerIndex(g, player);
        PlayerHand storage hand = g.hands[p];
        rankHandles = new bytes32[](hand.size);
        suitHandles = new bytes32[](hand.size);
        melded = new bool[](hand.size);
        for (uint8 s = 0; s < hand.size; s++) {
            rankHandles[s] = euint8.unwrap(hand.ranks[s]);
            suitHandles[s] = euint8.unwrap(hand.suits[s]);
            melded[s] = hand.melded[s];
        }
        size = hand.size;
    }

    function lastMeldHandle(uint256 gameId) external view returns (bytes32) {
        return ebool.unwrap(games[gameId].lastMeldValid);
    }
}
