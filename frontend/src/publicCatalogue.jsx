import React from "react";
import { createRoot } from "react-dom/client";
import Site from "./components/Information";
import PublicSite from "./components/PublicSite";

createRoot(document.getElementById("root")).render(
  <Site><PublicSite clear={() => {}} /></Site>
);
