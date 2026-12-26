"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import type { MediaChoice } from "../content/admin-data";
import type { ImageReference } from "../content/model";

async function receiveUpload(file: File, report: (percent: number) => void): Promise<MediaChoice> {
  const reservation = await fetch("/api/admin/media/sign", { method: "POST" });
  const ticket = await reservation.json();
  if (!reservation.ok) throw new Error(ticket.message || "Could not start upload.");

  return new Promise((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open("POST", "/api/admin/media/complete");
    upload.setRequestHeader("x-upload-id", ticket.id);
    upload.setRequestHeader("Content-Type", "application/octet-stream");
    upload.responseType = "json";
    upload.timeout = 60_000;
    upload.upload.onprogress = (event) => {
      if (event.lengthComputable) report(Math.min(95, Math.round(95 * event.loaded / event.total)));
    };
    upload.onload = () => upload.status === 201 ? resolve(upload.response) : reject(new Error(upload.response?.message || "Upload failed."));
    upload.onerror = upload.ontimeout = () => reject(new Error("Upload could not finish."));
    upload.send(file);
  });
}

export function MediaPicker({ name, label, limit, initial, choices, canUpload, onBusy }: {
  name: string; label: string; limit: number; initial: ImageReference[];
  choices: MediaChoice[]; canUpload: boolean; onBusy: (name: string, busy: boolean) => void;
}) {
  const [items, setItems] = useState(initial);
  const [media, setMedia] = useState(choices);
  const [selected, setSelected] = useState("");
  const [progress, setProgress] = useState<number>();
  const [message, setMessage] = useState("");
  const fileField = useRef<HTMLInputElement>(null);
  const remaining = limit === 1 ? 1 : limit - items.length;

  function add(item: ImageReference) {
    setItems((previous) => limit === 1 ? [item] : [...previous, item].slice(0, limit));
  }

  async function upload(files: FileList | null) {
    const batch = Array.from(files ?? []).slice(0, remaining);
    if (!batch.length) return;
    onBusy(name, true);
    setMessage("");
    setProgress(0);
    const failures: string[] = [];
    for (const [index, file] of batch.entries()) {
      try {
        if (file.size > 4_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Choose JPEG, PNG, or WebP files under 4 MB.");
        }
        const item = await receiveUpload(file, (percent) => setProgress(Math.round((index * 100 + percent) / batch.length)));
        setMedia((previous) => [...previous, item]);
        add({ key: item.key, alt: "" });
      } catch (error) {
        failures.push(error instanceof Error ? error.message : "Upload failed.");
      }
    }
    setMessage(failures.join(" "));
    setProgress(undefined);
    onBusy(name, false);
    if (fileField.current) fileField.current.value = "";
  }

  function move(index: number, direction: number) {
    setItems((previous) => {
      const next = [...previous];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  return <fieldset className="cms-media-picker" disabled={progress !== undefined}>
    <legend>{label}</legend>
    <input type="hidden" name={name} value={JSON.stringify(items)} />
    {items.map((item, index) => {
      const choice = media.find((candidate) => candidate.key === item.key);
      return <div className="cms-media-row" key={`${item.key}-${index}`}>
        {choice && <Image src={choice.src} alt="" width={72} height={54} className="cms-thumb" unoptimized />}
        <label>Alternative text<input required maxLength={250} value={item.alt} onChange={(event) => {
          const alt = event.target.value;
          setItems((previous) => previous.map((entry, position) => position === index ? { ...entry, alt } : entry));
        }} /></label>
        <div className="cms-controls">
          {limit > 1 && <><Button disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move image ${index + 1} up`}>↑</Button>
            <Button disabled={index === items.length - 1} onClick={() => move(index, 1)} aria-label={`Move image ${index + 1} down`}>↓</Button></>}
          <Button onClick={() => setItems((previous) => previous.filter((_, position) => position !== index))}>Remove</Button>
        </div>
      </div>;
    })}
    {remaining > 0 && <div className="cms-controls">
      <select aria-label={`Choose existing image for ${label}`} value={selected} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Choose existing image</option>
        {media.map((choice) => <option key={choice.key} value={choice.key}>{choice.label}</option>)}
      </select>
      <Button disabled={!selected} onClick={() => { add({ key: selected, alt: "" }); setSelected(""); }}>
        {limit === 1 && items.length > 0 ? "Replace" : "Add image"}
      </Button>
      {canUpload && <label>Upload {limit > 1 ? "images" : "image"}<input ref={fileField} type="file" multiple={limit > 1}
        accept="image/jpeg,image/png,image/webp" onChange={(event) => void upload(event.target.files)} /></label>}
    </div>}
    {progress !== undefined && <progress max={100} value={progress} aria-label={`${label} upload progress`} />}
    {message && <p role="alert">{message}</p>}
  </fieldset>;
}
