import { useEffect, useState } from "react";
import Hero from "./components/Hero";

import BriefTool from "./components/BriefTool";
import ClientReply from "./components/ClientReply";
import SharedProject from "./components/SharedProject";

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  if (hash.startsWith("#reply=")) return <ClientReply />;
  const sharedId = new URLSearchParams(window.location.search).get("share");
  if (sharedId && hash.startsWith("#token=")) return <SharedProject id={sharedId} token={hash.slice(7)} />;
  return (
    <>
      <a className="skip-link" href="#tool">Skip to workspace</a>
      <Hero />
      
      <BriefTool />
    </>
  );
}
