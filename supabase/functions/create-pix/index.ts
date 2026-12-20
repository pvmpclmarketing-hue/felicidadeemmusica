import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withApiMonitoring } from "../_shared/api-observability.ts";
import { isVersao2MetaSource, trackMetaInitiateCheckout } from "../_shared/meta.ts";
import { trackTikTokInitiateCheckout } from "../_shared/tiktok.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
type CheckoutInput = { recipient?: string; style?: string; voiceGender?: "m" | "f"; name?: string; story?: string; lyricText?: string; buyerName?: string; buyerPhone?: string; deliveryMode?: "whatsapp" | "download"; previewId?: string; metaEventId?: string; productVariant?: "kids_birthday" | "natal" | "felicidadeemmusica_shop" | "shop_root_29"; marketingSource?: "tiktok" | "novo" | "novotiktok" | "oferta2" | "ofertanova"; metaBrowserData?: { fbp?: string; fbc?: string; eventSourceUrl?: string } };
const fail = (error: string, status = 400) => new Response(JSON.stringify({ error }), { status, headers: corsHeaders });

async function notifyWhatsEntregavel(supabase: ReturnType<typeof createClient>, eventKey: string, path: string, secretHeader: string, secret: string | undefined, payload: Record<string, unknown>) {
  const baseUrl = Deno.env.get("WHATSENTREGAVEL_URL");
  const integrationKey = Deno.env.get("WHATSENTREGAVEL_INTEGRATION_KEY");
  if (!baseUrl || !integrationKey || !secret) return;
  const fullPayload = { ...payload, integration_key: integrationKey };
  const { data: notification, error: insertError } = await supabase.from("outbound_notifications").upsert({ provider: "whatsentregavel", event_key: eventKey, path, secret_header: secretHeader, payload: fullPayload, status: "pending" }, { onConflict: "event_key", ignoreDuplicates: true }).select("id, status, attempts").maybeSingle();
  if (insertError) throw insertError;
  if (!notification || notification.status === "sent") return;
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, { method: "POST", headers: { "content-type": "application/json", [secretHeader]: secret }, body: JSON.stringify(fullPayload) });
    if (!response.ok) throw new Error(`WhatsEntregavel respondeu ${response.status}`);
    await supabase.from("outbound_notifications").update({ status: "sent", sent_at: new Date().toISOString(), attempts: notification.attempts + 1, last_error: null }).eq("id", notification.id);
  } catch (error) {
    await supabase.from("outbound_notifications").update({ status: "failed", attempts: notification.attempts + 1, last_error: error instanceof Error ? error.message : "Falha desconhecida" }).eq("id", notification.id);
  }
}

/**
 * O Asaas ocasionalmente encerra a primeira resposta do QR estático sem corpo.
 * Fazemos uma única nova tentativa somente para respostas vazias/temporárias,
 * evitando expor essa instabilidade ao checkout.
 */
async function createAsaasStaticQr(url: string, headers: Record<string, string>, body: Record<string, unknown>) {
  let lastError = "Não foi possível gerar o QR Code Pix.";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const raw = await response.text();
    let qr: { id?: string; encodedImage?: string; payload?: string; expirationDate?: string; errors?: Array<{ description?: string }> } | null = null;
    try { qr = raw ? JSON.parse(raw) : null; } catch { qr = null; }
    if (response.ok && qr?.id && qr.encodedImage && qr.payload) return qr;

    lastError = qr?.errors?.[0]?.description ?? (raw ? "O Asaas não retornou um QR Code válido." : "O Asaas respondeu sem dados ao gerar o Pix.");
    if (attempt === 0 && (!raw || response.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      continue;
    }
    throw new Error(lastError);
  }
  throw new Error(lastError);
}

Deno.serve((request) => withApiMonitoring("create-pix", request, async () => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return fail("Método não permitido.", 405);
  try {
    const input = await request.json() as CheckoutInput;
    const phone = (input.buyerPhone ?? "").replace(/\D/g, "");
    if (!input.recipient || !input.style || !["m", "f"].includes(input.voiceGender ?? "") || !input.name || !input.story || input.story.trim().split(/\s+/).filter(Boolean).length < 2 || !input.buyerName || !/^\d{10,11}$/.test(phone)) return fail("Informe nome e WhatsApp válidos para criar o Pix.");

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    // O valor nunca vem diretamente do navegador: a variante é validada aqui
    // para impedir que alguém altere o valor no DevTools.
    const requestOrigin = request.headers.get("origin") ?? "";
    const isFelicidadeEmMusicaShop = /^https:\/\/(?:www\.)?felicidadeemmusica\.shop$/i.test(requestOrigin);
    const amountCents = input.marketingSource === "ofertanova"
      ? 2900
      : input.productVariant === "natal" || input.marketingSource === "novotiktok" || input.marketingSource === "oferta2"
      ? 1990
      : input.productVariant === "kids_birthday"
      ? 2990
      : (input.productVariant === "felicidadeemmusica_shop" || input.productVariant === "shop_root_29") && isFelicidadeEmMusicaShop
        ? (input.productVariant === "shop_root_29" ? 1900 : 1200)
        : Number(Deno.env.get("MUSIC_PRICE_CENTS") ?? "1990");
    if (!Number.isInteger(amountCents) || amountCents < 100) throw new Error("Valor da música não foi configurado corretamente.");
    let lyrics = input.lyricText?.trim() || null;
    let previewAudioUrls: string[] = [];
    if (input.previewId) {
      const { data: preview } = await supabase.from("audio_previews").select("lyric_text,audio_url,audio_urls").eq("id", input.previewId).single();
      lyrics = preview?.lyric_text ?? lyrics;
      previewAudioUrls = Array.isArray(preview?.audio_urls) && preview.audio_urls.length ? preview.audio_urls.filter((url): url is string => typeof url === "string") : preview?.audio_url ? [preview.audio_url] : [];
    }
    previewAudioUrls = [...new Set(previewAudioUrls)].slice(0, 2);
    const fulfillmentMode = previewAudioUrls.length >= 2 ? "deliver_existing_preview_audio" : "generate_music_in_miniflux";
    const siteVariant = `${previewAudioUrls.length >= 2 ? "audio_preview" : "lyric_preview"}_${input.deliveryMode === "download" ? "download" : "whatsapp"}`;
    const metaBrowserData = input.metaBrowserData ?? {};
    const tracking = {
      fbp: /^fb\.1\.\d+\.\d+$/.test(metaBrowserData.fbp ?? "") ? metaBrowserData.fbp : undefined,
      fbc: /^fb\.1\.\d+\.[\w-]+$/.test(metaBrowserData.fbc ?? "") ? metaBrowserData.fbc : undefined,
      event_source_url: (() => { try { const url = new URL(metaBrowserData.eventSourceUrl ?? ""); return url.protocol === "https:" && (url.hostname.endsWith("memberproduto.shop") || /(^|\.)felicidadeemmusica\.shop$/i.test(url.hostname)) ? url.href : undefined; } catch { return undefined; } })(),
      client_user_agent: request.headers.get("user-agent")?.slice(0, 1000) || undefined,
    };
    const quiz = { recipient: input.recipient, style: input.style, music_style: input.style, voice_gender: input.voiceGender, honoree: input.name.trim(), story: input.story.trim(), preview_id: input.previewId ?? null, preview_audio_urls: previewAudioUrls, fulfillment_mode: fulfillmentMode, site_variant: input.productVariant === "kids_birthday" ? `kids_birthday_${siteVariant}` : siteVariant, marketing_source: input.marketingSource ?? null, tracking };
    if (input.deliveryMode === "download" && !lyrics) return fail("Não foi possível localizar a letra desta prévia.");
    if (input.deliveryMode === "download" && input.previewId && previewAudioUrls.length < 2) return fail("Ainda não localizamos as duas músicas da prévia. Aguarde a prévia ficar pronta antes de gerar o Pix.", 409);
    const existingVersions = input.deliveryMode === "download" && previewAudioUrls.length >= 2 ? previewAudioUrls : [];
    const { data: order, error: orderError } = await supabase.from("orders").insert({ recipient: input.recipient, style: input.style, honoree: input.name.trim(), story: input.story.trim(), lyric_text: lyrics, buyer_name: input.buyerName.trim(), buyer_phone: phone, amount_cents: amountCents, quiz_data: quiz, delivery_mode: input.deliveryMode === "download" ? "download" : "whatsapp", music_url: existingVersions[0] ?? null, music_versions: existingVersions }).select("id,buyer_phone,amount_cents").single();
    if (orderError || !order) throw new Error("Não foi possível registrar o pedido.");

    await trackMetaInitiateCheckout(isVersao2MetaSource(tracking.event_source_url) ? { ...order, quiz_data: quiz, buyer_name: input.buyerName.trim() } : order, request, /^initiate_[\w-]{20,100}$/.test(input.metaEventId ?? "") ? input.metaEventId : undefined);
    const tikTokCheckout = await trackTikTokInitiateCheckout(order, request, /^initiate_[\w-]{20,100}$/.test(input.metaEventId ?? "") ? input.metaEventId : undefined);
    if (!tikTokCheckout.delivered) console.error("TikTok Events API InitiateCheckout não entregue", { orderId: order.id, eventId: tikTokCheckout.eventId, error: tikTokCheckout.error });

    // TikTok e /novo criam a cobrança pela Efí no Minifluxo: o certificado P12
    // fica somente naquele backend e nunca chega ao navegador ou ao Supabase.
    if (input.marketingSource === "tiktok" || input.marketingSource === "novo" || input.marketingSource === "novotiktok") {
      const baseUrl = Deno.env.get("WHATSENTREGAVEL_URL");
      const integrationKey = Deno.env.get("WHATSENTREGAVEL_INTEGRATION_KEY");
      // O mesmo segredo privado é compartilhado com o Minifluxo para os dois
      // webhooks Efí. Mantemos o legado como fallback para instalações antigas.
      const secret = Deno.env.get("EFI_SITE_PAYMENT_WEBHOOK_SECRET") || Deno.env.get("WHATSENTREGAVEL_SITE_SECRET");
      if (!baseUrl || !integrationKey || !secret) throw new Error("Integração Efí/Minifluxo ainda não foi configurada.");
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/webhooks/site/efi-pix`, {
        method: "POST", headers: { "content-type": "application/json", "x-site-secret": secret },
        body: JSON.stringify({ integration_key: integrationKey, order_id: order.id, name: input.buyerName.trim(), phone: `55${phone}`, quiz, story: input.story.trim(), lyric_text: lyrics, amount_cents: amountCents }),
      });
      const efi = await response.json().catch(() => ({})) as { pixPayload?: string; qrCode?: string | null; expiresAt?: string; error?: string };
      if (!response.ok || !efi.pixPayload) throw new Error(efi.error || "Não foi possível gerar o Pix pela Efí.");
      return new Response(JSON.stringify({ orderId: order.id, qrCode: efi.qrCode ?? null, pixPayload: efi.pixPayload, expiresAt: efi.expiresAt }), { headers: corsHeaders });
    }

    // O Minifluxo é chamado somente após o webhook de pagamento aprovado.
    // Não aguardamos nenhuma integração de entrega antes de devolver o Pix.

    const asaasUrl = Deno.env.get("ASAAS_API_URL") ?? "https://api.asaas.com/v3";
    const asaasKey = Deno.env.get("ASAAS_API_KEY");
    const addressKey = Deno.env.get("ASAAS_PIX_ADDRESS_KEY");
    if (!asaasKey) throw new Error("Configure a ASAAS_API_KEY nos Secrets do Supabase.");
    if (!addressKey) throw new Error("Configure a ASAAS_PIX_ADDRESS_KEY nos Secrets do Supabase.");
    const headers = { "content-type": "application/json", access_token: asaasKey };
    // Asaas aceita no máximo 50 caracteres na descrição do QR Code estático.
    const qrDescription = `Pedido música ${order.id.slice(0, 8)}`;
    const qr = await createAsaasStaticQr(`${asaasUrl}/pix/qrCodes/static`, headers, { addressKey, description: qrDescription, value: amountCents / 100, format: "ALL", expirationSeconds: 1800, allowsMultiplePayments: false, externalReference: order.id });

    await supabase.from("orders").update({ asaas_static_qr_id: qr.id }).eq("id", order.id);
    return new Response(JSON.stringify({ orderId: order.id, qrCode: `data:image/png;base64,${qr.encodedImage}`, pixPayload: qr.payload, expiresAt: qr.expirationDate }), { headers: corsHeaders });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Falha ao gerar o Pix.", 500);
  }
}));
