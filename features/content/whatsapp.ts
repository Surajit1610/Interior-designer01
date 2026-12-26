export function whatsappLink(phone: string | undefined, topic?: string) {
  if (!phone || !/^\+[1-9]\d{7,14}$/.test(phone)) return undefined;
  const message = topic ? "Hello, I’d like to enquire about " + topic + "." : "Hello, I’d like to discuss an interiors project.";
  return "https://wa.me/" + phone.slice(1) + "?" + new URLSearchParams({ text: message });
}
