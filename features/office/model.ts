export const budgetBands = [
  ["under-46-lakh", "Under ₹46 lakh"],
  ["46-lakh-to-139-crore", "₹46 lakh to under ₹1.39 crore"],
  ["139-to-278-crore", "₹1.39 crore to under ₹2.78 crore"],
  ["278-crore-and-above", "₹2.78 crore and above"],
  ["discuss", "To be discussed"],
] as const;
export const propertyTypes = ["Apartment", "Independent house", "Commercial", "Hospitality", "Other"] as const;
export const leadStatuses = ["New", "Contacted", "Qualified", "Consultation Scheduled", "Proposal Sent", "Converted", "Lost"] as const;
export const consultationStatuses = ["Pending", "Confirmed", "Rescheduled", "Completed", "Cancelled"] as const;
export const attributionKeys = ["source", "medium", "campaign", "term", "content"] as const;
export const defaultConsultationTypes = [
  { key: "online", label: "Online consultation", durationMinutes: 30, active: true },
  { key: "studio-visit", label: "Studio visit", durationMinutes: 60, active: true },
  { key: "site-visit", label: "Site visit", durationMinutes: 60, active: true },
];
export type Choice = { key: string; label: string };
export type SubmissionState = { error?: string; reference?: string };
