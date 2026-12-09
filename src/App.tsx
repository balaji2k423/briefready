import { useEffect, useState } from "react";
import Hero from "./components/Hero";
import ScrollStory from "./components/ScrollStory";
import BriefTool from "./components/BriefTool";
import ClientReply from "./components/ClientReply";

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  if (hash.startsWith("#reply=")) return <ClientReply />;
  return (
    <>
      <a className="skip-link" href="#tool">Skip to workspace</a>
      <Hero />
      <ScrollStory />
      <BriefTool />
    </>
  );
}