import "server-only";
import { cache } from "react";
import { createClient } from "./server";

// Only share reads within one React render. Login, mutations and custom fetches
// still get their own client and cookie handling.
export const getRenderClient = cache(() => createClient());
