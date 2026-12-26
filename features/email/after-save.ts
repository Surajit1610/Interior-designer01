import "server-only";
import { after } from "next/server";
import { ObjectId, type Db } from "mongodb";
import { collection } from "../../lib/db/collections";
import { deliverPending } from "./delivery";
import { resendTransport } from "./resend";

export function scheduleDelivery(db: Db, record: { type: "leads" | "consultations"; reference?: string; id?: string }) {
  try {
    after(async () => {
      try {
        const send = resendTransport();
        if (!send) return;
        const id = record.id ? new ObjectId(record.id) : (await collection(db, record.type).findOne(
          { reference: record.reference }, { projection: { _id: 1 } },
        ))?._id;
        if (id) await deliverPending(db, send, { recordId: id, limit: 3 });
      } catch {
        console.error("A queued transactional email could not be processed.");
      }
    });
  } catch {
    console.error("A queued transactional email could not be scheduled.");
  }
}
