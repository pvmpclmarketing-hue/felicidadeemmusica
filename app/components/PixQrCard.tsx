"use client";

import { useState } from "react";

export function PixQrCard({ qrCode, payload, message, copyLabel = "Copiar código Pix", messageAboveQr = false }: {
  qrCode: string; payload: string; message: string; copyLabel?: string; messageAboveQr?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  async function copyPix() {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }
  return <>
    {messageAboveQr && <p>{message}</p>}
    <img src={qrCode} alt="QR Code Pix" />
    {!messageAboveQr && <p>{message}</p>}
    <button className={`primary pix-action${copied ? " copied" : ""}`} onClick={() => void copyPix()}>{copied ? "✓ Pix copiado!" : copyLabel}</button>
    <small className="pix-waiting">A confirmação acontece automaticamente. Você pode permanecer nesta página.</small>
  </>;
}
