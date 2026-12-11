"use client";

import { useEffect, useState } from "react";

export default function Clock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) {
    return (
      <div className="rail-status">
        <i className="led" />
        <span>SYNC</span>
      </div>
    );
  }

  const utc = now.toISOString().slice(11, 19);
  return (
    <div className="rail-status">
      <i className="led" />
      <span className="num" style={{ fontSize: 11, letterSpacing: "0.08em" }}>
        {utc} UTC
      </span>
    </div>
  );
}
