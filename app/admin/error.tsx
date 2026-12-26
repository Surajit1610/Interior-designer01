"use client";

import { Button } from "../../components/ui/button";

export default function AdminError({ reset }: { reset: () => void }) {
  return <main className="admin-access">
    <div><h1>Admin is temporarily unavailable</h1><Button onClick={reset}>Try again</Button></div>
  </main>;
}
