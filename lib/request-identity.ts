import { isIP } from "node:net";

export function requestIdentity(headers: Headers) {
  const header = process.env.FORMA_AUTH_IP_HEADER;
  const address = header ? headers.get(header) : null;
  return address && isIP(address) ? address : "shared";
}
