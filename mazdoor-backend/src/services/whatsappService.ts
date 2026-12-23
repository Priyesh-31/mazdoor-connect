export async function sendWhatsAppNotification(
  phone: string,
  message: string,
): Promise<void> {
  const providerUrl = process.env.WHATSAPP_PROVIDER_URL
  if (!providerUrl) return

  const response = await fetch(providerUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: phone, message }),
  })

  if (!response.ok) {
    throw new Error(`WhatsApp provider returned ${response.status}`)
  }
}
