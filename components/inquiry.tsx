import { randomUUID } from "node:crypto";
import { PublicOfficeForm } from "../features/office/forms";
import { enquiryChoices, publicOfficeEnabled } from "../features/office/public";

export async function Inquiry() {
  return <PublicOfficeForm mode="enquiry" choices={await enquiryChoices()} submissionKey={randomUUID()} enabled={publicOfficeEnabled()} />;
}
