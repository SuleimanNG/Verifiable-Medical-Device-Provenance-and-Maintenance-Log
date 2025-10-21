;; Title: Provenance & Ownership Log Contract
;; Version: 1.0.0
;; Description: Tracks all transfers, custody events, and changes of ownership for each device NFT.
;;              Each movement or handover is recorded as a verifiable transaction.
;; Author: Medical Device Provenance System
;; License: MIT

;; ===== CONSTANTS =====
;; Contract owner - set at deployment
(define-constant contract-owner tx-sender)

;; Error codes (100-199: Authorization errors)
(define-constant err-not-authorized (err u100))
(define-constant err-not-device-owner (err u101))

;; Error codes (200-299: Validation errors)
(define-constant err-invalid-token-id (err u200))
(define-constant err-invalid-event-type (err u201))
(define-constant err-invalid-signature (err u202))
(define-constant err-same-owner (err u203))

;; Error codes (300-399: Business logic errors)
(define-constant err-event-not-found (err u300))
(define-constant err-device-not-found (err u301))

;; Valid event types
(define-constant event-type-manufacture "manufacture")
(define-constant event-type-transfer "transfer")
(define-constant event-type-decommission "decommission")
(define-constant event-type-custody "custody")



;; ===== DATA VARS =====
;; Total number of provenance events
(define-data-var total-events uint u0)

;; ===== DATA MAPS =====
;; Provenance events log
;; Maps event-id to event details
(define-map provenance-events
  { event-id: uint }
  {
    token-id: uint,
    from-owner: principal,
    to-owner: principal,
    timestamp: uint,
    event-type: (string-ascii 16),
    signature: (buff 65),
    notes: (string-ascii 256)
  }
)

;; Token to events mapping
;; Maps token-id to list of event IDs (stored as last event ID for simplicity)
(define-map token-events
  { token-id: uint }
  { last-event-id: uint, event-count: uint }
)

;; Event ID to token ID reverse lookup
(define-map event-to-token
  { event-id: uint }
  { token-id: uint }
)

;; ===== PRIVATE FUNCTIONS =====

;; Validates that an event type string is one of the allowed values
;; @param event-type: The event type string to validate
;; @returns: bool - true if valid, false otherwise
(define-private (is-valid-event-type (event-type (string-ascii 16)))
  (or
    (is-eq event-type event-type-manufacture)
    (or
      (is-eq event-type event-type-transfer)
      (or
        (is-eq event-type event-type-decommission)
        (is-eq event-type event-type-custody)
      )
    )
  )
)

;; Validates signature length
;; @param signature: The signature buffer to validate
;; @returns: bool - true if valid length
(define-private (is-valid-signature (signature (buff 65)))
  (is-eq (len signature) u65)
)

;; ===== READ-ONLY FUNCTIONS =====

;; Get total number of provenance events
;; @returns: (response uint uint) - Total count or error
(define-read-only (get-total-events)
  (ok (var-get total-events))
)

;; Get provenance event by ID
;; @param event-id: ID of the event
;; @returns: (response {...} uint) - Event data or error
(define-read-only (get-event (event-id uint))
  (match (map-get? provenance-events { event-id: event-id })
    event-data (ok event-data)
    err-event-not-found
  )
)

;; Get token event summary
;; @param token-id: ID of the device token
;; @returns: (response {...} uint) - Event summary or error
(define-read-only (get-token-events (token-id uint))
  (match (map-get? token-events { token-id: token-id })
    events-data (ok events-data)
    err-device-not-found
  )
)

;; Get token ID for an event
;; @param event-id: ID of the event
;; @returns: (response uint uint) - Token ID or error
(define-read-only (get-token-for-event (event-id uint))
  (match (map-get? event-to-token { event-id: event-id })
    token-data (ok (get token-id token-data))
    err-event-not-found
  )
)

;; Get event count for a token
;; @param token-id: ID of the device token
;; @returns: (response uint uint) - Event count or error
(define-read-only (get-event-count (token-id uint))
  (match (map-get? token-events { token-id: token-id })
    events-data (ok (get event-count events-data))
    (ok u0)
  )
)

;; ===== PUBLIC FUNCTIONS =====

;; Record a provenance event
;; Can be called by device owner or contract owner
;; @param token-id: ID of the device token
;; @param from-owner: Previous owner principal
;; @param to-owner: New owner principal
;; @param event-type: Type of event
;; @param signature: Digital signature for non-repudiation
;; @param notes: Additional notes about the event
;; @returns: (response uint uint) - Event ID or error
(define-public (record-event
  (token-id uint)
  (from-owner principal)
  (to-owner principal)
  (event-type (string-ascii 16))
  (signature (buff 65))
  (notes (string-ascii 256)))
  (let
    (
      (new-event-id (+ (var-get total-events) u1))
      (owner-response (unwrap! (contract-call? .device-nft get-owner token-id) err-device-not-found))
      (current-owner (unwrap! owner-response err-device-not-found))
      (current-events (default-to { last-event-id: u0, event-count: u0 }
                                   (map-get? token-events { token-id: token-id })))
    )
    ;; CHECKS: Validate authorization and inputs
    (asserts! (or
                (is-eq contract-caller contract-owner)
                (is-eq contract-caller current-owner)
              )
              err-not-authorized)
    (asserts! (is-valid-event-type event-type) err-invalid-event-type)
    (asserts! (is-valid-signature signature) err-invalid-signature)
    
    ;; For transfers, validate from-owner matches current owner
    (asserts! (or
                (not (is-eq event-type event-type-transfer))
                (is-eq from-owner current-owner)
              )
              err-not-device-owner)
    
    ;; Validate from and to are different (except for manufacture)
    (asserts! (or
                (is-eq event-type event-type-manufacture)
                (not (is-eq from-owner to-owner))
              )
              err-same-owner)
    
    ;; EFFECTS: Record the event
    (map-set provenance-events
      { event-id: new-event-id }
      {
        token-id: token-id,
        from-owner: from-owner,
        to-owner: to-owner,
        timestamp: stacks-block-height,
        event-type: event-type,
        signature: signature,
        notes: notes
      }
    )
    
    ;; Update token events mapping
    (map-set token-events
      { token-id: token-id }
      {
        last-event-id: new-event-id,
        event-count: (+ (get event-count current-events) u1)
      }
    )
    
    ;; Update event to token reverse lookup
    (map-set event-to-token
      { event-id: new-event-id }
      { token-id: token-id }
    )
    
    ;; Update total count
    (var-set total-events new-event-id)
    
    ;; INTERACTIONS: Log event
    (print {
      event: "record-provenance-event",
      event-id: new-event-id,
      token-id: token-id,
      from-owner: from-owner,
      to-owner: to-owner,
      event-type: event-type,
      recorded-by: contract-caller,
      block-height: stacks-block-height
    })
    
    (ok new-event-id)
  )
)

;; Record a manufacture event
;; Convenience function for recording initial manufacture
;; @param token-id: ID of the device token
;; @param manufacturer: Manufacturer principal
;; @param signature: Digital signature
;; @param notes: Manufacturing notes
;; @returns: (response uint uint) - Event ID or error
(define-public (record-manufacture
  (token-id uint)
  (manufacturer principal)
  (signature (buff 65))
  (notes (string-ascii 256)))
  (record-event 
    token-id 
    manufacturer 
    manufacturer 
    event-type-manufacture 
    signature 
    notes
  )
)

;; Record a transfer event
;; Convenience function for recording ownership transfers
;; @param token-id: ID of the device token
;; @param from-owner: Previous owner
;; @param to-owner: New owner
;; @param signature: Digital signature
;; @param notes: Transfer notes
;; @returns: (response uint uint) - Event ID or error
(define-public (record-transfer
  (token-id uint)
  (from-owner principal)
  (to-owner principal)
  (signature (buff 65))
  (notes (string-ascii 256)))
  (record-event 
    token-id 
    from-owner 
    to-owner 
    event-type-transfer 
    signature 
    notes
  )
)

;; Record a custody event
;; For temporary custody changes (e.g., service, transport)
;; @param token-id: ID of the device token
;; @param from-custodian: Previous custodian
;; @param to-custodian: New custodian
;; @param signature: Digital signature
;; @param notes: Custody notes
;; @returns: (response uint uint) - Event ID or error
(define-public (record-custody
  (token-id uint)
  (from-custodian principal)
  (to-custodian principal)
  (signature (buff 65))
  (notes (string-ascii 256)))
  (record-event 
    token-id 
    from-custodian 
    to-custodian 
    event-type-custody 
    signature 
    notes
  )
)

;; Record a decommission event
;; Marks the end of device lifecycle
;; @param token-id: ID of the device token
;; @param owner: Current owner
;; @param signature: Digital signature
;; @param notes: Decommission notes
;; @returns: (response uint uint) - Event ID or error
(define-public (record-decommission
  (token-id uint)
  (owner principal)
  (signature (buff 65))
  (notes (string-ascii 256)))
  (record-event 
    token-id 
    owner 
    owner 
    event-type-decommission 
    signature 
    notes
  )
)
