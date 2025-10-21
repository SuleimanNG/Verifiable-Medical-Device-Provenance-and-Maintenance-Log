
## Project: Verifiable Medical Device Provenance and Maintenance Log

### Overview
This project provides a tamper-proof, blockchain-based digital log for critical medical devices—covering device origin, transfer, maintenance, calibration, and software updates. Each physical device is represented by a unique NFT, and all maintenance and ownership activity is immutably logged for audit, compliance, and patient safety.

### Problem Statement
Patient safety, regulatory compliance, and liability management in healthcare demand verifiable device histories. Current paper or database solutions suffer from risk of loss, forgery, and limited interoperability.

### Goals
- Track complete lifecycle and event history for any medical device.
- Certify and verify events (ownership, maintenance, calibration, updates) with on-chain, signed transactions.
- Provide transparent, auditable provenance logs to regulators, manufacturers, hospitals, and service providers.
- Ensure data integrity by anchoring to the Bitcoin blockchain via Stacks.

---

## Contract #1: Device NFT Contract

### Purpose
Represents each medical device as a unique Non-Fungible Token (NFT). Encodes immutable metadata: serial number, model, manufacture date. Enables transfer of ownership and retrieval of device identity.

### Data Structure
```

(define-non-fungible-token medical-device-nft uint) ;; each device gets a unique token ID
(define-map device-metadata
((token-id uint))
((serial-number (string-ascii 32))
(model (string-ascii 32))
(manufacturer (string-ascii 64))
(manufacture-date (string-ascii 12)) ;; ISO date
(current-owner principal)
(status (string-ascii 16)) ;; e.g., "active", "retired"
)
)

```

### Justification
NFTs enforce uniqueness, prevent duplication/counterfeiting, and bind device provenance to the blockchain. This contract is foundational and must be deployed first.

---

## Contract #2: Provenance & Ownership Log Contract

### Purpose
Tracks all transfers, custody events, and changes of ownership for each device NFT. Each movement or handover is recorded as a verifiable transaction and signed by the involved parties.

### Data Structure
```

(define-map provenance-events
((event-id uint))
((token-id uint)
(from-owner principal)
(to-owner principal)
(timestamp uint)
(event-type (string-ascii 16)) ;; "manufacture", "transfer", "decommission"
(signature (buff 65)) ;; digital signature for non-repudiation
)
)

```

### Justification
A full chain of custody for each device, supporting regulatory compliance and tamper-evident auditing. By logging every change in ownership, the risk of using stolen or counterfeit devices is reduced.

---

## Contract #3: Maintenance Log Contract

### Purpose
Records all maintenance, inspection, calibration, and software update events associated with each device NFT. Each record is signed by a certified technician or authorized service agent.

### Data Structure
```

(define-map maintenance-logs
((log-id uint))
((token-id uint)
(performed-by principal)
(timestamp uint)
(maintenance-type (string-ascii 32)) ;; "routine", "calibration", "software-update"
(details (string-ascii 128))
(signature (buff 65)) ;; ECDSA signature
(certificate-hash (buff 32)) ;; optional: hash of uploaded certificate/report
)
)

```

### Justification
Creates an undisputed, auditable record of device maintenance. Surfaces any missed or falsified events, proving compliance and supporting liability and warranty claims.

---

## Contract #4: Technician & Service Provider Registry

### Purpose
Maintains a registry of certified technicians and service providers, ensuring only authorized parties can sign maintenance and calibration logs.

### Data Structure
```

(define-map certified-technicians
((principal principal))
((name (string-ascii 64))
(service-provider (string-ascii 64))
(certification-id (string-ascii 32))
(valid-until uint)
(status (string-ascii 16)) ;; active/revoked
)
)

```

### Justification
Restricts sensitive actions (maintenance log signing) to certified personnel. Ensures trust and regulatory compliance by preventing unauthorized edits or spoofing.

---

## Contract #5: Device Document Reference Contract

### Purpose
Stores cryptographic references (e.g., hashes, external storage pointers) for scanned certificates, manuals, calibration reports, etc., associated with each device or event.

### Data Structure
```

(define-map device-doc-refs
((token-id uint) (doc-id uint))
((document-hash (buff 32))
(external-uri (string-ascii 128))  ;; e.g., IPFS or Arweave link
(added-by principal)
(timestamp uint)
(doc-type (string-ascii 32))       ;; "manual", "maintenance-report"
)
)

```

### Justification
Enables linkable, verifiable documentation without on-chain file storage. Supports compliance audits and trusted reference to all associated documents.

---

## Modular Design Rationale

- **Domain Isolation:** Each contract covers one aspect (identity, provenance, events, attestation, documentation).
- **Composability:** Contracts can be upgraded or replaced independently as regulations/Jurisdictions evolve.
- **Security:** Follows Stacks/Clarity best practices; all privileged events are signed and authorized by relevant parties only.

---

## Deployment Order & Importance

| Order | Contract                           | Importance                  |
|-------|------------------------------------|-----------------------------|
| 1     | Device NFT Contract                | Foundation, identity core   |
| 2     | Technician & Service Provider Reg. | Security, access control    |
| 3     | Provenance & Ownership Log         | Audit, transfer compliance  |
| 4     | Maintenance Log                    | Maintenance audit trail     |
| 5     | Device Document Reference          | Compliance/supporting docs  |

---

## User Roles

- **Manufacturer**: Issues device NFT, submits initial metadata.
- **Hospital/Provider**: Registers ownership, requests/validates maintenance.
- **Service Technician**: Submits and signs event logs, is certified via registry.
- **Auditor/Regulator**: Queries entire chain for provenance and compliance checks.

---

## Non-Functional Requirements

- **Security**: Immutable logs, Bitcoin finality, restrictive role-based access.
- **Auditability**: Tamper-evident full history per device, verifiable signatures.
- **Scalability**: Designed for millions of devices/events; all logs are off-chain pointer compatible.
- **Compliance**: Adheres to healthcare device and privacy regulations; maintain explicit user approval for document links.

---

## Technology Stack

- **Smart Contracts**: Clarity on Stacks, modular structure.
- **Frontend**: Stacks JS SDK for wallet integration, transaction signing.
- **Off-Chain Storage**: IPFS/Arweave for large documents/scans.
- **Security**: Bitcoin finality via Stacks, hardware security modules for key management.
