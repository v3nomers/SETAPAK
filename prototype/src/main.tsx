import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import SetapakPrototype from "../app/page";
import "../app/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Elemen aplikasi SETAPAK tidak ditemukan.");
}

createRoot(root).render(
  <StrictMode>
    <SetapakPrototype />
  </StrictMode>,
);
