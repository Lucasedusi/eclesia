"use client";

import { createContext } from "react";
import type { AuthContext } from "@/modules/auth/types/auth.types";

// Used to present the authenticated UI. Data reads and writes authorize on the server.
export const AdminAccessContext = createContext<Pick<AuthContext, "access" | "church" | "permissions"> | null>(null);
