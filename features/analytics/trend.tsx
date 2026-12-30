"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function EnquiryTrend({ data }: { data: { name: string; count: number }[] }) {
  return <ResponsiveContainer width="100%" height={240} minWidth={0}>
    <LineChart data={data} title="Daily enquiries in India Standard Time" margin={{ top: 12, right: 22, bottom: 4, left: 0 }}>
      <CartesianGrid stroke="#e7e5e4" vertical={false} />
      <XAxis dataKey="name" tickFormatter={(day: string) => day.slice(5)} minTickGap={20} tick={{ fontSize: 11 }} />
      <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11 }} />
      <Tooltip />
      <Line type="linear" dataKey="count" name="Enquiries" stroke="#315d52" strokeWidth={2}
        dot={data.length <= 14} isAnimationActive={false} />
    </LineChart>
  </ResponsiveContainer>;
}
