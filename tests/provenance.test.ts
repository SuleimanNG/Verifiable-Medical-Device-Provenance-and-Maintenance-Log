import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

// Helper to create a dummy signature
const dummySignature = new Uint8Array(65).fill(1);

describe("Provenance Contract Tests", () => {
  
  describe("Initialization", () => {
    it("should initialize with zero events", () => {
      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-total-events",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });

  describe("Recording Events", () => {
    it("should allow device owner to record manufacture event", () => {
      // First mint a device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-001"),
          Cl.stringAscii("Model-X"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Record manufacture event
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-manufacture",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Initial manufacture")
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should allow device owner to record transfer event", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-002"),
          Cl.stringAscii("Model-Y"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Record transfer
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Transfer to hospital")
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should allow contract owner to record events", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-003"),
          Cl.stringAscii("Model-Z"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Contract owner records event
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-custody",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Custody for maintenance")
        ],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should fail when non-owner tries to record event", () => {
      // Mint device owned by wallet1
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-004"),
          Cl.stringAscii("Model-A"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // wallet2 tries to record event
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Unauthorized transfer")
        ],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(100));
    });

    it("should fail with invalid event type", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-005"),
          Cl.stringAscii("Model-B"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Try invalid event type
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-event",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.stringAscii("invalid-type"),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Invalid event")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(201));
    });

    it("should fail with invalid signature length", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-006"),
          Cl.stringAscii("Model-C"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Try with wrong signature length
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(new Uint8Array(32).fill(1)),
          Cl.stringAscii("Bad signature")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(202));
    });

    it("should fail when from-owner doesn't match current owner for transfer", () => {
      // Mint device owned by wallet1
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-007"),
          Cl.stringAscii("Model-D"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Try to record transfer with wrong from-owner
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(1),
          Cl.principal(wallet2), // Wrong owner
          Cl.principal(wallet3),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Wrong from-owner")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(101));
    });

    it("should fail when from and to are same (except manufacture)", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-PROV-008"),
          Cl.stringAscii("Model-E"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Try to transfer to same owner
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet1), // Same as from
          Cl.buffer(dummySignature),
          Cl.stringAscii("Same owner transfer")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(203));
    });

    it("should fail for non-existent device", () => {
      const { result } = simnet.callPublicFn(
        "provenance",
        "record-transfer",
        [
          Cl.uint(999),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Non-existent device")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(301));
    });

    it("should increment total events count", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-COUNT-001"),
          Cl.stringAscii("Model-G"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Record first event
      simnet.callPublicFn(
        "provenance",
        "record-manufacture",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Event 1")
        ],
        wallet1
      );

      // Record second event
      simnet.callPublicFn(
        "provenance",
        "record-custody",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Event 2")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-total-events",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });
  });

  describe("Reading Event Data", () => {
    it("should get event by ID", () => {
      // Mint and record event
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-READ-001"),
          Cl.stringAscii("Model-F"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      simnet.callPublicFn(
        "provenance",
        "record-manufacture",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Test manufacture")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-event",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeOk(
        Cl.tuple({
          "token-id": Cl.uint(1),
          "from-owner": Cl.principal(wallet1),
          "to-owner": Cl.principal(wallet1),
          "timestamp": Cl.uint(4),
          "event-type": Cl.stringAscii("manufacture"),
          "signature": Cl.buffer(dummySignature),
          "notes": Cl.stringAscii("Test manufacture")
        })
      );
    });

    it("should return error for non-existent event", () => {
      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-event",
        [Cl.uint(999)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(300));
    });

    it("should get token events summary", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-SUMMARY-001"),
          Cl.stringAscii("Model-H"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Record events
      simnet.callPublicFn(
        "provenance",
        "record-manufacture",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Event 1")
        ],
        wallet1
      );

      simnet.callPublicFn(
        "provenance",
        "record-custody",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.principal(wallet2),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Event 2")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-token-events",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeOk(
        Cl.tuple({
          "last-event-id": Cl.uint(2),
          "event-count": Cl.uint(2)
        })
      );
    });

    it("should get event count for token", () => {
      // Mint device
      simnet.callPublicFn(
        "device-nft",
        "mint-device",
        [
          Cl.stringAscii("SN-EVENTCOUNT-001"),
          Cl.stringAscii("Model-I"),
          Cl.stringAscii("MedTech Corp"),
          Cl.stringAscii("2024-01-01"),
          Cl.principal(wallet1)
        ],
        deployer
      );

      // Record event
      simnet.callPublicFn(
        "provenance",
        "record-manufacture",
        [
          Cl.uint(1),
          Cl.principal(wallet1),
          Cl.buffer(dummySignature),
          Cl.stringAscii("Event")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-event-count",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should return zero for token with no events", () => {
      const { result } = simnet.callReadOnlyFn(
        "provenance",
        "get-event-count",
        [Cl.uint(999)],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });
});
