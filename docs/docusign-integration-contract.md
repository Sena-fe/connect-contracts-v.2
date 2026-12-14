# DocuSign eSignature integration contract

This document defines the application-side data and behavior the DocuSign adapter should consume. The prototype collects this configuration locally; it does not call DocuSign or send email.

## Product decisions captured in the prototype

- The approved contract version is immutable when the signing packet is prepared.
- One or more supplier signatories and one Buyer signatory can be selected.
- Each recipient has a name, verified email address, side, and stable recipient ID.
- The sender can order Supplier and Buyer groups. Signers within each group follow the displayed sequence.
- Signature, initials, and signed-date tabs can be assigned to a recipient and positioned on a dedicated final signature page.
- Required fields are represented explicitly. Every recipient must have a required signature tab before the request can be sent.
- Envelope actions, signer events, cancellation, and replacement packets remain demo-only until a server adapter is configured.

## Adapter input shape

`SignaturePacket` is the UI-facing aggregate. A production adapter should receive a validated server-side snapshot with at least:

```ts
type SigningRequest = {
  contractId: string;
  envelopeIdempotencyKey: string;
  document: { filename: string; mimeType: 'application/pdf'; bytes: Uint8Array; sha256: string };
  version: number;
  emailSubject: string;
  emailMessage: string;
  recipients: Array<{
    recipientId: string;
    name: string;
    email: string;
    role: 'Buyer' | 'Supplier';
    routingOrder: number;
  }>;
  tabs: Array<{
    tabId: string;
    recipientId: string;
    type: 'SignHere' | 'InitialHere' | 'DateSigned';
    page: 'signature-page';
    xPercent: number;
    yPercent: number;
    widthPercent: number;
    heightPercent: number;
    required: boolean;
  }>;
};
```

The current `SignatureFieldPlacement` stores these visual placements alongside the packet. The `signature-page` identifier is intentional: after producing the exact PDF, the adapter must resolve that page to its one-based PDF page number and convert normalized page proportions to the coordinate units expected by DocuSign. It must reject missing pages, out-of-bounds fields, unknown recipients, and duplicate idempotency keys before sending.

## DocuSign mapping

- `recipients` becomes one DocuSign envelope recipient per person, with a unique recipient ID and the configured `routingOrder`.
- `SignHere`, `InitialHere`, and `DateSigned` become the matching recipient tabs.
- The envelope is created from the approved PDF and set to sent only after all document, recipient, and tab validation succeeds.
- The API response's envelope ID is stored against the immutable packet/version.
- A verified Connect webhook updates recipient and envelope state idempotently. On completion, the application retrieves the signed PDF and completion certificate, stores both, and records their checksums.
- Cancellation and resend/reissue must be distinct operations. A replacement is a new envelope attempt and must retain the history of the voided or declined envelope.

## Remaining application work before production credentials are enough

These are application and infrastructure tasks, not DocuSign account setup:

1. Replace demo contact sources with authenticated platform users for Buyer email and managed supplier contacts. Do not use `.example.com`, `connect.example`, or browser-local contact storage for sending.
2. Produce and persist the exact final PDF bytes before envelope creation. The signing page preview must use the same renderer and page geometry as that PDF; otherwise field positions are not reliable.
3. Persist packets, recipient IDs, field placements, envelope IDs, events, and final artifacts in a server-owned data store. The current contract workflow is session/demo state.
4. Add authenticated server endpoints for envelope creation, cancellation, status refresh, completed-file retrieval, and an idempotent Connect webhook receiver. Keep OAuth secrets and private keys on the server.
5. Configure recipient identity checks, rate limits, retries, audit logging, retention/access policy, and webhook authentication before enabling the production sender.

## Environment boundary

Use a DocuSign developer account and demo endpoints for development. Keep separate demo and production settings for OAuth host, API base URI, integration key, account/user IDs, private key, Connect HMAC secret, and Connect callback URL. Production rollout also requires the Ambev production account, the appropriate private integration classification and Go-Live, re-created templates/Connect configuration, and a final verification with the account owner.

Never put private keys or access tokens in `VITE_*` variables or the browser bundle. Never enable real sending from prototype personas or mock contacts.
