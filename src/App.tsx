import Hero from "./components/Hero";
import BriefTool from "./components/BriefTool";

export default function App() {
  return (
    <>
      <a className="skip-link" href="#tool">Skip to workspace</a>
      <Hero />
      <BriefTool />
    </>
  );
}