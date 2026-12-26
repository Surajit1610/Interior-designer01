"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../../components/ui/button";

export function DeleteMedia({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function remove() {
    if (!window.confirm("Delete this unreferenced Cloudinary asset?")) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/media/${id}`, { method: "DELETE" });
      if (!response.ok) setMessage((await response.json()).message);
      else router.refresh();
    } catch {
      setMessage("Deletion could not complete. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div><Button disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete"}</Button>
    {message && <p role="alert">{message}</p>}
  </div>;
}
