"use client";

import { createContext } from "react";
import type { AdministrativeAccessSummary } from "@/modules/auth/types/auth.types";

// Used to present the authenticated UI. Data reads and writes authorize on the server.
export const AdminAccessContext = createContext<AdministrativeAccessSummary | null>(null);
