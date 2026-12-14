import type { SignatureFieldPlacement, SignatureSigner } from "@/data/contracts";

type Recipient = Pick<SignatureSigner, "id" | "side" | "name" | "email">;

export function defaultSignatureFields(signers: Recipient[]): SignatureFieldPlacement[] {
  const rowCount = Math.ceil(signers.length / 2);
  const rowGap = 16;
  const lastRowY = 80;
  const firstRowY = lastRowY - Math.max(0, rowCount - 1) * rowGap;
  return signers.map((signer, index) => ({
    id: `field-${signer.id ?? signer.side}`,
    recipientId: signer.id ?? signer.side,
    recipientName: signer.name,
    type: "SignHere",
    page: "signature-page",
    x: index % 2 === 0 ? 9 : 54,
    y: firstRowY + Math.floor(index / 2) * rowGap,
    width: 37,
    height: 6,
    required: true,
  }));
}
